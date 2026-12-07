import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { ROLES } from "../../config/constants.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../utils/appError.js";
import { ApprovalManager } from "../runtime/approvalManager.js";
import { ensureRuntimeSchema, canonicalHash } from "../runtime/runtimeSchema.js";
import { ensureEvaluationSchema, redactTracePayload } from "./evaluationSchema.js";
import { EvaluationService } from "./evaluationService.js";

export const ALLOWED_TARGET_SCOPES = new Set([
  "curiosity_threshold",
  "curiosity_cooldown_ms",
  "reflection_cadence",
  "response_style_weights",
]);

export const DEFAULT_BEHAVIOR_CONFIG = Object.freeze({
  curiosity_threshold: 0.6,
  curiosity_cooldown_ms: 60_000,
  reflection_cadence: 10,
  response_style_weights: { concise: 0.8, playful: 0.6 },
});

const validateScopeParams = (targetScope, proposedParams) => {
  if (!ALLOWED_TARGET_SCOPES.has(targetScope)) {
    throw new ValidationError(`Target scope [${targetScope}] is not permitted; only non-code behavioral config scopes are allowed`);
  }
  if (!proposedParams || typeof proposedParams !== "object" || Array.isArray(proposedParams)) {
    throw new ValidationError("proposedParams must be a plain object");
  }
  const serialized = JSON.stringify(proposedParams);
  if (/(?:eval\(|Function\(|require\(|import\(|coreMemory|rules|bypassApproval)/i.test(serialized)) {
    throw new ForbiddenError("proposedParams contains forbidden code or policy-bypass directives");
  }

  if (targetScope === "curiosity_threshold") {
    const val = Number(proposedParams.value);
    if (!Number.isFinite(val) || val < 0.5 || val > 0.95) {
      throw new ValidationError("curiosity_threshold.value must be between 0.5 and 0.95");
    }
    return { value: val };
  }
  if (targetScope === "curiosity_cooldown_ms") {
    const val = Number(proposedParams.value);
    if (!Number.isFinite(val) || val < 10_000 || val > 3_600_000) {
      throw new ValidationError("curiosity_cooldown_ms.value must be between 10000 and 3600000");
    }
    return { value: Math.floor(val) };
  }
  if (targetScope === "reflection_cadence") {
    const val = Number(proposedParams.value);
    if (!Number.isInteger(val) || val < 1 || val > 100) {
      throw new ValidationError("reflection_cadence.value must be an integer between 1 and 100");
    }
    return { value: val };
  }
  if (targetScope === "response_style_weights") {
    const weights = proposedParams.weights;
    if (!weights || typeof weights !== "object" || Array.isArray(weights)) {
      throw new ValidationError("response_style_weights.weights must be an object");
    }
    const clean = {};
    for (const [k, v] of Object.entries(weights)) {
      const num = Number(v);
      if (!Number.isFinite(num) || num < 0 || num > 1) {
        throw new ValidationError(`Weight [${k}] must be between 0 and 1`);
      }
      clean[k] = num;
    }
    return { weights: clean };
  }
  return redactTracePayload(proposedParams);
};

export class SelfImprovementManager {
  constructor({
    database = db,
    evaluationService = null,
    approvalManager = null,
    initialConfig = null,
  } = {}) {
    this.db = database;
    ensureRuntimeSchema(this.db);
    ensureEvaluationSchema(this.db);
    this.evaluationService = evaluationService || new EvaluationService({ database: this.db });
    this.approvalManager = approvalManager || new ApprovalManager({ database: this.db });
    const savedConfig = this.db.prepare("SELECT config_json FROM active_behavior_config WHERE config_key='active'").get();
    this.activeConfig = structuredClone(savedConfig ? JSON.parse(savedConfig.config_json) : initialConfig || DEFAULT_BEHAVIOR_CONFIG);
  }

  persistActiveConfig(now = Date.now()) {
    this.db.prepare(`INSERT INTO active_behavior_config (config_key, config_json, updated_at) VALUES ('active', ?, ?)
      ON CONFLICT(config_key) DO UPDATE SET config_json=excluded.config_json, updated_at=excluded.updated_at`)
      .run(JSON.stringify(this.activeConfig), now);
  }

  getActiveConfig() {
    return structuredClone(this.activeConfig);
  }

  getProposal(proposalId, ownerId) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const row = this.db
      .prepare("SELECT * FROM self_improvement_proposals WHERE proposal_id=? AND owner_id=?")
      .get(proposalId, ownerId);
    return row ? this.formatProposal(row) : null;
  }

  listProposals(ownerId, { status = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const rows = status
      ? this.db.prepare("SELECT * FROM self_improvement_proposals WHERE owner_id=? AND status=? ORDER BY created_at DESC").all(ownerId, status)
      : this.db.prepare("SELECT * FROM self_improvement_proposals WHERE owner_id=? ORDER BY created_at DESC").all(ownerId);
    return rows.map((row) => this.formatProposal(row));
  }

  createProposal({ ownerId, reflectionId, targetScope, proposedParams, now = Date.now() }) {
    if (!ownerId || !reflectionId) throw new ValidationError("ownerId and reflectionId are required");
    const reflection = this.db
      .prepare("SELECT 1 FROM cognitive_reflections WHERE reflection_id=? AND owner_id=?")
      .get(reflectionId, ownerId);
    if (!reflection) throw new NotFoundError(`Reflection [${reflectionId}] not found for owner`);

    const cleanParams = validateScopeParams(targetScope, proposedParams);
    const proposalId = `imp_${randomUUID()}`;

    this.db.prepare(`
      INSERT INTO self_improvement_proposals (
        proposal_id, owner_id, reflection_id, target_scope, proposed_params_json,
        status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'draft', ?, ?)
    `).run(proposalId, ownerId, reflectionId, targetScope, JSON.stringify(cleanParams), now, now);

    return this.getProposal(proposalId, ownerId);
  }

  evaluateInSandbox({ proposalId, ownerId, benchmarkCases = null, llmSelfEval = null, now = Date.now() }) {
    const proposal = this.getProposal(proposalId, ownerId);
    if (!proposal) throw new NotFoundError(`Proposal [${proposalId}] not found`);
    if (!["draft", "sandbox_tested"].includes(proposal.status)) {
      throw new ValidationError(`Proposal [${proposalId}] cannot run sandbox from status [${proposal.status}]`);
    }

    const report = this.evaluationService.runRegressionSandbox({
      targetScope: proposal.target_scope,
      proposedParams: proposal.proposedParams,
      benchmarkCases,
      llmSelfEval,
    });

    const nextStatus = report.passed ? "sandbox_tested" : "draft";
    this.db.prepare(`
      UPDATE self_improvement_proposals
      SET sandbox_report_json=?, status=?, updated_at=?
      WHERE proposal_id=? AND owner_id=?
    `).run(JSON.stringify(report), nextStatus, now, proposalId, ownerId);

    return {
      passed: report.passed,
      report,
      proposal: this.getProposal(proposalId, ownerId),
    };
  }

  requestApproval({ proposalId, ownerId, actorRole = ROLES.OWNER, ttlMs, now = Date.now() }) {
    if (actorRole !== ROLES.OWNER && actorRole !== ROLES.ALLOWED) {
      throw new ForbiddenError("Insufficient role to request production approval");
    }
    const proposal = this.getProposal(proposalId, ownerId);
    if (!proposal) throw new NotFoundError(`Proposal [${proposalId}] not found`);
    if (proposal.status !== "sandbox_tested" || proposal.sandboxReport?.passed !== true) {
      throw new ValidationError("Proposal must pass sandbox regression (score >= 0.80) before requesting approval");
    }

    const operationId = `op_${randomUUID()}`;
    const resourceKey = `behavior_config:${proposal.target_scope}`;
    const proposalHash = canonicalHash({
      ownerId,
      proposalId,
      targetScope: proposal.target_scope,
      proposedParams: proposal.proposedParams,
    });

    let approval;
    const tx = this.db.transaction(() => {
      this.db.prepare(`
        INSERT INTO runtime_operations (
          operation_id, owner_id, resource_key, status, proposal_id, proposal_hash,
          proposal_authority, proposal_json, fencing_token, operational_hold, created_at, updated_at
        ) VALUES (?, ?, ?, 'queued', ?, ?, 'non-authoritative', ?, 0, 0, ?, ?)
      `).run(operationId, ownerId, resourceKey, proposalId, proposalHash, proposal.proposed_params_json, now, now);

      approval = this.approvalManager.createApprovalRequest({
        operationId,
        ownerId,
        actorRole,
        actionType: "self_improvement_apply",
        proposalHash,
        resourceKey,
        requestedScope: resourceKey,
        ttlMs,
        now,
      });

      this.db.prepare(`
        UPDATE self_improvement_proposals
        SET approval_id=?, status='awaiting_approval', updated_at=?
        WHERE proposal_id=? AND owner_id=? AND status='sandbox_tested'
      `).run(approval.approval_id, now, proposalId, ownerId);
    });
    tx();

    return {
      approval,
      proposal: this.getProposal(proposalId, ownerId),
    };
  }

  approveProposal({ proposalId, ownerId, actorRole = ROLES.OWNER, decidedBy = ownerId, now = Date.now() }) {
    const proposal = this.getProposal(proposalId, ownerId);
    if (!proposal) throw new NotFoundError(`Proposal [${proposalId}] not found`);
    if (proposal.status !== "awaiting_approval" || !proposal.approval_id) {
      throw new ValidationError("Proposal is not awaiting approval");
    }

    const result = this.approvalManager.approve({
      approvalId: proposal.approval_id,
      ownerId,
      actorRole,
      decidedBy,
      now,
    });
    if (!result.approved) {
      if (result.approval?.status === "expired" || result.approval?.status === "rejected") {
        this.db.prepare(`
          UPDATE self_improvement_proposals SET status='rejected', updated_at=?
          WHERE proposal_id=? AND owner_id=?
        `).run(now, proposalId, ownerId);
      }
      return { approved: false, reason: result.reason, proposal: this.getProposal(proposalId, ownerId) };
    }

    this.db.prepare(`
      UPDATE self_improvement_proposals SET status='approved', updated_at=?
      WHERE proposal_id=? AND owner_id=? AND status='awaiting_approval'
    `).run(now, proposalId, ownerId);

    return { approved: true, approval: result.approval, proposal: this.getProposal(proposalId, ownerId) };
  }

  applyProposal({ proposalId, ownerId, actorRole = ROLES.OWNER, now = Date.now() }) {
    if (actorRole !== ROLES.OWNER) {
      throw new ForbiddenError("Only authenticated owner may apply approved self-improvement proposals");
    }
    const proposal = this.getProposal(proposalId, ownerId);
    if (!proposal) throw new NotFoundError(`Proposal [${proposalId}] not found`);
    if (proposal.status !== "approved" || !proposal.approval_id) {
      throw new ValidationError("Proposal must have human owner approval before applying");
    }

    const approval = this.approvalManager.getApproval(proposal.approval_id, ownerId);
    if (!approval || approval.status !== "approved") {
      throw new ValidationError("Underlying approval record is not approved");
    }

    const expectedHash = canonicalHash({
      ownerId,
      proposalId,
      targetScope: proposal.target_scope,
      proposedParams: proposal.proposedParams,
    });
    const validation = this.approvalManager.validateForResume({
      approvalId: proposal.approval_id,
      operationId: approval.operation_id,
      ownerId,
      actorRole,
      proposalHash: expectedHash,
      resourceKey: `behavior_config:${proposal.target_scope}`,
      actionType: "self_improvement_apply",
      now,
    });
    if (!validation.valid) {
      throw new ValidationError(`Approval validation failed: ${validation.reason}`);
    }

    const baselineSnapshot = structuredClone(this.activeConfig);
    const nextValue = proposal.target_scope === "response_style_weights"
      ? structuredClone(proposal.proposedParams.weights)
      : proposal.proposedParams.value;

    this.db.prepare(`
      UPDATE self_improvement_proposals
      SET baseline_snapshot_json=?, status='applied', updated_at=?
      WHERE proposal_id=? AND owner_id=? AND status='approved'
    `).run(JSON.stringify(baselineSnapshot), now, proposalId, ownerId);

    this.activeConfig[proposal.target_scope] = nextValue;
    this.persistActiveConfig(now);

    return {
      applied: true,
      activeConfig: this.getActiveConfig(),
      proposal: this.getProposal(proposalId, ownerId),
    };
  }

  rollbackProposal({ proposalId, ownerId, actorRole = ROLES.OWNER, now = Date.now() }) {
    if (actorRole !== ROLES.OWNER) {
      throw new ForbiddenError("Only authenticated owner may roll back self-improvement proposals");
    }
    const proposal = this.getProposal(proposalId, ownerId);
    if (!proposal) throw new NotFoundError(`Proposal [${proposalId}] not found`);
    if (proposal.status !== "applied" || !proposal.baselineSnapshot) {
      throw new ValidationError("Only applied proposals with a baseline snapshot can be rolled back");
    }

    this.db.prepare(`
      UPDATE self_improvement_proposals
      SET status='rolled_back', updated_at=?
      WHERE proposal_id=? AND owner_id=? AND status='applied'
    `).run(now, proposalId, ownerId);

    this.activeConfig = structuredClone(proposal.baselineSnapshot);
    this.persistActiveConfig(now);

    return {
      rolledBack: true,
      activeConfig: this.getActiveConfig(),
      proposal: this.getProposal(proposalId, ownerId),
    };
  }

  formatProposal(row) {
    return {
      ...row,
      proposedParams: JSON.parse(row.proposed_params_json || "{}"),
      baselineSnapshot: row.baseline_snapshot_json ? JSON.parse(row.baseline_snapshot_json) : null,
      sandboxReport: row.sandbox_report_json ? JSON.parse(row.sandbox_report_json) : null,
    };
  }
}

export const selfImprovementManager = new SelfImprovementManager();
