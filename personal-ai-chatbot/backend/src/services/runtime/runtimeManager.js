import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { config } from "../../config/env.js";
import { ROLES } from "../../config/constants.js";
import { proposalValidator } from "../ai/proposalValidator.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../utils/appError.js";
import { ApprovalManager, DEFAULT_APPROVAL_TTL_MS, EXECUTION_ROLES } from "./approvalManager.js";
import { ActionExecutor } from "./actionExecutor.js";
import { canonicalHash, ensureRuntimeSchema } from "./runtimeSchema.js";

export const MAX_CONCURRENT_OPERATIONS = 3;
const DEFAULT_LEASE_MS = 60_000;
const FORBIDDEN_PROPOSAL_KEYS = new Set([
  "executeAction",
  "toolCall",
  "directMutation",
  "writeDocument",
  "save",
  "db",
  "database",
]);

function hasForbiddenKeys(value) {
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([k, v]) => FORBIDDEN_PROPOSAL_KEYS.has(k) || hasForbiddenKeys(v));
}

export class RuntimeManager {
  constructor({
    database = db,
    approvalManager = null,
    actionExecutor = null,
    maxConcurrentOperations = MAX_CONCURRENT_OPERATIONS,
    killSwitch = undefined,
    leaseMs = DEFAULT_LEASE_MS,
  } = {}) {
    this.db = database;
    ensureRuntimeSchema(this.db);
    this.maxConcurrentOperations = maxConcurrentOperations;
    this.killSwitchOverride = typeof killSwitch === "boolean" ? killSwitch : null;
    this.leaseMs = leaseMs;
    this.workerId = `runtime_${randomUUID()}`;
    this.approvalManager = approvalManager || new ApprovalManager({ database: this.db });
    this.actionExecutor = actionExecutor || new ActionExecutor({
      database: this.db,
      isKillSwitchActive: () => this.isKillSwitchActive(),
    });
    this.actionExecutor.isKillSwitchActive = () => this.isKillSwitchActive();
    this.activeOperations = new Map();
    this.activeResources = new Set();
    this.activeSlots = 0;
    this.waitQueue = [];
    this.isDraining = false;
  }

  isKillSwitchActive() {
    return this.killSwitchOverride !== null
      ? this.killSwitchOverride
      : Boolean(config.runtimeKillSwitch);
  }

  setKillSwitch(enabled) {
    this.killSwitchOverride = typeof enabled === "boolean" ? enabled : !this.isKillSwitchActive();
    return this.killSwitchOverride;
  }

  getOperation(operationId, ownerId = null) {
    const row = ownerId
      ? this.db.prepare("SELECT * FROM runtime_operations WHERE operation_id=? AND owner_id=?").get(operationId, ownerId)
      : this.db.prepare("SELECT * FROM runtime_operations WHERE operation_id=?").get(operationId);
    return row || null;
  }

  listOperations(ownerId, { status = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const ops = status
      ? this.db.prepare("SELECT * FROM runtime_operations WHERE owner_id=? AND status=? ORDER BY created_at DESC").all(ownerId, status)
      : this.db.prepare("SELECT * FROM runtime_operations WHERE owner_id=? ORDER BY created_at DESC").all(ownerId);
    return ops.map((op) => ({
      ...op,
      approval: this.db.prepare("SELECT * FROM runtime_approvals WHERE operation_id=?").get(op.operation_id) || null,
      action: this.db.prepare("SELECT * FROM runtime_actions WHERE operation_id=?").get(op.operation_id) || null,
    }));
  }

  inspectOperation(operationId, ownerId) {
    const operation = this.getOperation(operationId, ownerId);
    if (!operation) throw new NotFoundError(`Operation [${operationId}] not found`);
    const approval = this.db.prepare("SELECT * FROM runtime_approvals WHERE operation_id=? AND owner_id=?").get(operationId, ownerId) || null;
    const action = this.db.prepare("SELECT * FROM runtime_actions WHERE operation_id=? AND owner_id=?").get(operationId, ownerId) || null;
    const attempts = action ? this.actionExecutor.listAttempts(action.action_id, ownerId) : [];
    return { operation, approval, action, attempts };
  }

  submitProposal({
    ownerId,
    actorRole = ROLES.OWNER,
    actionType,
    targetScope = null,
    resourceKey,
    payload = {},
    idempotencyKey = null,
    isIdempotent = false,
    proposal = null,
    assembledContext = null,
    ttlMs = DEFAULT_APPROVAL_TTL_MS,
    now = Date.now(),
    autoExecute = true,
  }) {
    if (!ownerId || typeof ownerId !== "string") throw new ValidationError("ownerId is required");
    if (!EXECUTION_ROLES.has(actorRole)) {
      throw new ForbiddenError(`Role [${actorRole || "none"}] is not allowed to submit runtime operations`);
    }
    if (!actionType || typeof actionType !== "string") throw new ValidationError("actionType is required");
    if (!resourceKey || typeof resourceKey !== "string") throw new ValidationError("resourceKey is required");
    if (hasForbiddenKeys(proposal) || hasForbiddenKeys(payload)) {
      throw new ValidationError("Proposal or payload contains forbidden direct-execution keys");
    }

    let validatedProposalId = null;
    if (assembledContext && proposal) {
      const checked = proposalValidator.validate(proposal, assembledContext);
      if (!checked.valid) {
        throw new ValidationError("Proposal validation failed", { errors: checked.errors });
      }
      validatedProposalId = checked.proposal.proposalId;
    }

    // Strip any untrusted LLM-supplied backend IDs / authority markers
    const sanitizedProposal = proposal && typeof proposal === "object"
      ? {
          hypothesis: proposal.hypothesis || null,
          evidenceIds: Array.isArray(proposal.evidenceIds) ? proposal.evidenceIds : [],
          uncertainty: proposal.uncertainty || null,
          correlationHint: proposal.correlationHint || null,
        }
      : { actionType, resourceKey };

    const operationId = `op_${randomUUID()}`;
    const proposalId = validatedProposalId || `prop_${randomUUID()}`;
    const resolvedTargetScope = targetScope || resourceKey;
    const proposalHash = canonicalHash({
      ownerId,
      actionType,
      targetScope: resolvedTargetScope,
      resourceKey,
      payload: payload ?? {},
    });

    let approval;
    let action;

    const createTx = this.db.transaction(() => {
      this.db.prepare(`
        INSERT INTO runtime_operations (
          operation_id, owner_id, resource_key, status, proposal_id, proposal_hash,
          proposal_authority, proposal_json, fencing_token, operational_hold, created_at, updated_at
        ) VALUES (?, ?, ?, 'created', ?, ?, 'non-authoritative', ?, 0, 0, ?, ?)
      `).run(
        operationId,
        ownerId,
        resourceKey,
        proposalId,
        proposalHash,
        JSON.stringify(sanitizedProposal),
        now,
        now
      );

      this.db.prepare(`
        UPDATE runtime_operations SET status='queued', updated_at=?
        WHERE operation_id=? AND status='created'
      `).run(now, operationId);

      approval = this.approvalManager.createApprovalRequest({
        operationId,
        ownerId,
        actorRole,
        actionType,
        proposalHash,
        resourceKey,
        requestedScope: resolvedTargetScope,
        ttlMs,
        now,
      });

      action = this.actionExecutor.prepareAction({
        operationId,
        approvalId: approval.approval_id,
        ownerId,
        actionType,
        targetScope: resolvedTargetScope,
        resourceKey,
        idempotencyKey,
        isIdempotent,
        payload,
        now,
      });
    });
    createTx();

    const operation = this.getOperation(operationId, ownerId);
    if (approval.status === "pending") {
      return { operation, approval, action, executionPromise: null };
    }

    if (!autoExecute || this.isKillSwitchActive() || this.isDraining) {
      return {
        operation,
        approval,
        action,
        executionPromise: null,
        blockedReason: this.isKillSwitchActive() ? "kill_switch_active" : this.isDraining ? "runtime_draining" : null,
      };
    }

    const executionPromise = this.scheduleOperationExecution({ operationId, ownerId, actorRole, now });
    return { operation: this.getOperation(operationId, ownerId), approval, action, executionPromise };
  }

  async approveAndResume({ approvalId, ownerId, actorRole = ROLES.OWNER, decidedBy = ownerId, now = Date.now(), autoExecute = true }) {
    const approvalResult = this.approvalManager.approve({ approvalId, ownerId, actorRole, decidedBy, now });
    if (!approvalResult.approved) {
      return {
        accepted: false,
        status: approvalResult.approval?.status || "failed",
        reason: approvalResult.reason,
        approval: approvalResult.approval,
        operation: approvalResult.approval ? this.getOperation(approvalResult.approval.operation_id, ownerId) : null,
      };
    }
    const operationId = approvalResult.approval.operation_id;
    if (!autoExecute) {
      return {
        accepted: true,
        status: "queued",
        approval: approvalResult.approval,
        operation: this.getOperation(operationId, ownerId),
      };
    }
    const execution = await this.resumeOperation({ operationId, ownerId, actorRole, now });
    return {
      accepted: execution.status !== "cancelled" && execution.reason !== "kill_switch_active",
      ...execution,
      approval: this.approvalManager.getApproval(approvalId, ownerId),
    };
  }

  rejectApproval({ approvalId, ownerId, actorRole = ROLES.OWNER, decidedBy = ownerId, reason = "approval_rejected", now = Date.now() }) {
    const result = this.approvalManager.reject({ approvalId, ownerId, actorRole, decidedBy, reason, now });
    return {
      ...result,
      operation: result.approval ? this.getOperation(result.approval.operation_id, ownerId) : null,
    };
  }

  async resumeOperation({ operationId, ownerId, actorRole = ROLES.OWNER, now = Date.now() }) {
    if (this.isKillSwitchActive()) {
      return { status: "queued", executed: false, reason: "kill_switch_active", operation: this.getOperation(operationId, ownerId) };
    }
    if (this.isDraining) {
      return { status: "queued", executed: false, reason: "runtime_draining", operation: this.getOperation(operationId, ownerId) };
    }

    const operation = this.getOperation(operationId, ownerId);
    if (!operation) throw new NotFoundError(`Operation [${operationId}] not found`);
    if (operation.operational_hold === 1) {
      return { status: operation.status, executed: false, reason: "operational_hold_active", operation };
    }
    const action = this.actionExecutor.getActionByOperation(operationId, ownerId);
    if (!action) {
      return { status: "failed", executed: false, reason: "action_not_found", operation };
    }

    const validation = this.approvalManager.validateForResume({
      approvalId: action.approval_id,
      operationId,
      ownerId,
      actorRole,
      proposalHash: operation.proposal_hash,
      resourceKey: operation.resource_key,
      actionType: action.action_type,
      now,
    });
    if (!validation.valid) {
      return {
        status: validation.reason === "approval_expired" ? "expired" : operation.status,
        executed: false,
        reason: validation.reason,
        operation: this.getOperation(operationId, ownerId),
      };
    }

    return this.scheduleOperationExecution({ operationId, ownerId, actorRole, now });
  }

  scheduleOperationExecution({ operationId, ownerId, actorRole, now = Date.now() }) {
    const existing = this.activeOperations.get(operationId);
    if (existing) return existing.promise;

    const op = this.getOperation(operationId, ownerId);
    if (!op) throw new NotFoundError(`Operation [${operationId}] not found`);

    const promise = this.acquireExecutionSlot(op.resource_key).then(async () => {
      try {
        return await this.runClaimedOperation({ operationId, ownerId, actorRole, now });
      } finally {
        this.releaseExecutionSlot(operationId, op.resource_key);
      }
    });

    this.activeOperations.set(operationId, { promise, resourceKey: op.resource_key });
    return promise;
  }

  acquireExecutionSlot(resourceKey) {
    if (!this.activeResources.has(resourceKey) && this.activeSlots < this.maxConcurrentOperations) {
      this.activeSlots += 1;
      this.activeResources.add(resourceKey);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.waitQueue.push({ resourceKey, resolve });
      this.pumpQueue();
    });
  }

  pumpQueue() {
    for (let i = 0; i < this.waitQueue.length; i += 1) {
      const waiter = this.waitQueue[i];
      if (this.activeSlots < this.maxConcurrentOperations && !this.activeResources.has(waiter.resourceKey)) {
        this.waitQueue.splice(i, 1);
        this.activeSlots += 1;
        this.activeResources.add(waiter.resourceKey);
        waiter.resolve();
        i -= 1;
      }
    }
  }

  releaseExecutionSlot(operationId, resourceKey) {
    this.activeOperations.delete(operationId);
    this.activeResources.delete(resourceKey);
    this.activeSlots = Math.max(0, this.activeSlots - 1);
    this.pumpQueue();
  }

  async runClaimedOperation({ operationId, ownerId, actorRole, now = Date.now() }) {
    if (this.isKillSwitchActive()) {
      return { status: "queued", executed: false, reason: "kill_switch_active", operation: this.getOperation(operationId, ownerId) };
    }

    let fencingToken = 0;
    let proposalHash = null;
    let actionId = null;

    const claimTx = this.db.transaction(() => {
      const op = this.db.prepare("SELECT * FROM runtime_operations WHERE operation_id=? AND owner_id=?").get(operationId, ownerId);
      if (!op || op.operational_hold === 1 || op.status !== "queued") return false;
      const nextToken = op.fencing_token + 1;
      const claimed = this.db.prepare(`
        UPDATE runtime_operations
        SET status='running', lease_owner=?, lease_expires_at=?, fencing_token=?, updated_at=?
        WHERE operation_id=? AND owner_id=? AND status='queued' AND fencing_token=? AND operational_hold=0
      `).run(this.workerId, now + this.leaseMs, nextToken, now, operationId, ownerId, op.fencing_token);
      if (claimed.changes !== 1) return false;
      fencingToken = nextToken;
      proposalHash = op.proposal_hash;
      const act = this.db.prepare("SELECT action_id FROM runtime_actions WHERE operation_id=? AND owner_id=?").get(operationId, ownerId);
      actionId = act?.action_id || null;
      return Boolean(actionId);
    });

    if (!claimTx()) {
      return { status: this.getOperation(operationId, ownerId)?.status || "failed", executed: false, reason: "operation_claim_failed" };
    }

    const activeEntry = this.activeOperations.get(operationId);
    if (activeEntry) activeEntry.running = true;

    const execResult = await this.actionExecutor.executeAction({
      actionId,
      ownerId,
      actorRole,
      approvalManager: this.approvalManager,
      proposalHash,
      fencingToken,
      now,
    });

    const doneAt = Date.now();
    const finalStatus = execResult.status === "succeeded"
      ? "completed"
      : execResult.status === "cancelled"
        ? "cancelled"
        : "failed";

    const finalizeTx = this.db.transaction(() => {
      this.db.prepare(`
        UPDATE runtime_operations
        SET status=?, reason=?, lease_owner=NULL, lease_expires_at=NULL, updated_at=?
        WHERE operation_id=? AND owner_id=? AND status='running' AND fencing_token=?
      `).run(finalStatus, execResult.reason || null, doneAt, operationId, ownerId, fencingToken);
    });
    finalizeTx();

    return {
      ...execResult,
      status: finalStatus,
      operation: this.getOperation(operationId, ownerId),
      action: this.actionExecutor.getAction(actionId, ownerId),
    };
  }

  cancelOperation({ operationId, ownerId, reason = "operation_cancelled", now = Date.now() }) {
    const op = this.getOperation(operationId, ownerId);
    if (!op) throw new NotFoundError(`Operation [${operationId}] not found`);

    const tx = this.db.transaction(() => {
      const updated = this.db.prepare(`
        UPDATE runtime_operations
        SET status='cancelled', reason=?, lease_owner=NULL, lease_expires_at=NULL, fencing_token=fencing_token+1, updated_at=?
        WHERE operation_id=? AND owner_id=? AND status IN ('created','queued','awaiting_approval')
      `).run(reason, now, operationId, ownerId);
      if (updated.changes !== 1) return false;
      this.approvalManager.cancelForOperation({ operationId, ownerId, reason, now });
      this.db.prepare(`
        UPDATE runtime_actions
        SET status='cancelled', updated_at=?
        WHERE operation_id=? AND owner_id=? AND status IN ('prepared','authorized')
      `).run(now, operationId, ownerId);
      return true;
    });

    return { cancelled: tx(), operation: this.getOperation(operationId, ownerId) };
  }

  recoverOnStartup(now = Date.now()) {
    const expiredApprovals = this.approvalManager.expirePending({ now });
    const recovered = [];

    const tx = this.db.transaction(() => {
      const staleOps = this.db.prepare(`
        SELECT * FROM runtime_operations
        WHERE status='running' OR (lease_expires_at IS NOT NULL AND lease_expires_at <= ? AND status NOT IN ('completed','failed','cancelled','expired'))
      `).all(now);

      for (const op of staleOps) {
        const nextToken = op.fencing_token + 1;
        const action = this.db.prepare("SELECT * FROM runtime_actions WHERE operation_id=? AND owner_id=?").get(op.operation_id, op.owner_id);
        const runningAttempt = action
          ? this.db.prepare("SELECT * FROM runtime_action_attempts WHERE action_id=? AND status='running' ORDER BY attempt_number DESC LIMIT 1").get(action.action_id)
          : null;

        let ambiguous = false;
        if (runningAttempt) {
          let latchOutcome = null;
          if (runningAttempt.adapter_attempt_id) {
            latchOutcome = this.actionExecutor.deliveryAdapter.recoverExpired(runningAttempt.adapter_attempt_id, nextToken);
          }
          // If latch was invoked or action had no latch while running, treat as ambiguous (never assume failure)
          ambiguous = latchOutcome === "unknown" || !runningAttempt.adapter_attempt_id;
          const nextAttemptStatus = ambiguous ? "unknown" : "failed";
          this.db.prepare(`
            UPDATE runtime_action_attempts
            SET status=?, error_code='lease_recovered', updated_at=?
            WHERE attempt_id=? AND status='running'
          `).run(nextAttemptStatus, now, runningAttempt.attempt_id);

          if (ambiguous) {
            const hold = action.is_idempotent ? 0 : 1;
            this.db.prepare(`
              UPDATE runtime_actions
              SET status='unknown', operational_hold=?, updated_at=?
              WHERE action_id=? AND status='running'
            `).run(hold, now, action.action_id);
            this.db.prepare(`
              UPDATE runtime_operations
              SET status='failed', operational_hold=?, reason='ambiguous_attempt_recovered', lease_owner=NULL, lease_expires_at=NULL, fencing_token=?, updated_at=?
              WHERE operation_id=?
            `).run(hold, nextToken, now, op.operation_id);
            recovered.push({ operationId: op.operation_id, outcome: "unknown_hold", fencingToken: nextToken });
            continue;
          }

          this.db.prepare(`
            UPDATE runtime_actions
            SET status='prepared', updated_at=?
            WHERE action_id=? AND status='running'
          `).run(now, action.action_id);
        }

        this.db.prepare(`
          UPDATE runtime_operations
          SET status='queued', reason='lease_fenced_for_recovery', lease_owner=NULL, lease_expires_at=NULL, fencing_token=?, updated_at=?
          WHERE operation_id=?
        `).run(nextToken, now, op.operation_id);
        recovered.push({ operationId: op.operation_id, outcome: "fenced_requeued", fencingToken: nextToken });
      }
    });
    tx();

    return { expiredApprovals, recovered };
  }

  async drain() {
    this.isDraining = true;
    const inflight = [...this.activeOperations.values()].map((entry) => entry.promise);
    if (inflight.length > 0) {
      await Promise.allSettled(inflight);
    }
    this.isDraining = false;
  }
}

export const runtimeManager = new RuntimeManager();
