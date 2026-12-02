import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { config } from "../../config/env.js";
import { OutboundDeliveryAdapter } from "../ai/outboundDeliveryAdapter.js";
import { ValidationError } from "../../utils/appError.js";
import { LOW_RISK_ACTIONS } from "./approvalManager.js";
import { canonicalHash, ensureRuntimeSchema } from "./runtimeSchema.js";

export class ActionExecutor {
  constructor({
    database = db,
    deliveryAdapter = null,
    handlers = {},
    isKillSwitchActive = () => config.runtimeKillSwitch,
  } = {}) {
    this.db = database;
    this.handlers = { ...handlers };
    this.isKillSwitchActive = isKillSwitchActive;
    ensureRuntimeSchema(this.db);
    this.deliveryAdapter = deliveryAdapter || new OutboundDeliveryAdapter(this.db, {});
  }

  registerHandler(actionType, handler) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    this.handlers[actionType] = handler;
  }

  isExternalAction(actionType) {
    return !LOW_RISK_ACTIONS.has(actionType);
  }

  getAction(actionId, ownerId = null) {
    const row = ownerId
      ? this.db.prepare("SELECT * FROM runtime_actions WHERE action_id=? AND owner_id=?").get(actionId, ownerId)
      : this.db.prepare("SELECT * FROM runtime_actions WHERE action_id=?").get(actionId);
    return row || null;
  }

  getActionByOperation(operationId, ownerId = null) {
    const row = ownerId
      ? this.db.prepare("SELECT * FROM runtime_actions WHERE operation_id=? AND owner_id=?").get(operationId, ownerId)
      : this.db.prepare("SELECT * FROM runtime_actions WHERE operation_id=?").get(operationId);
    return row || null;
  }

  listAttempts(actionId, ownerId = null) {
    return ownerId
      ? this.db.prepare("SELECT * FROM runtime_action_attempts WHERE action_id=? AND owner_id=? ORDER BY attempt_number ASC").all(actionId, ownerId)
      : this.db.prepare("SELECT * FROM runtime_action_attempts WHERE action_id=? ORDER BY attempt_number ASC").all(actionId);
  }

  prepareAction({
    operationId,
    approvalId,
    ownerId,
    actionType,
    targetScope,
    resourceKey,
    idempotencyKey = null,
    isIdempotent = false,
    payload = {},
    now = Date.now(),
  }) {
    if (!operationId || !ownerId || !actionType || !targetScope || !resourceKey) {
      throw new ValidationError("operationId, ownerId, actionType, targetScope, and resourceKey are required");
    }
    const actionId = `act_${randomUUID()}`;
    const payloadJson = JSON.stringify(payload ?? {});
    const payloadHash = canonicalHash(payload ?? {});

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        INSERT INTO runtime_actions (
          action_id, operation_id, approval_id, owner_id, action_type, target_scope,
          resource_key, idempotency_key, is_idempotent, payload_hash, payload_json,
          status, operational_hold, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'prepared', 0, ?, ?)
      `).run(
        actionId,
        operationId,
        approvalId || null,
        ownerId,
        actionType,
        String(targetScope),
        resourceKey,
        idempotencyKey ? String(idempotencyKey) : null,
        isIdempotent ? 1 : 0,
        payloadHash,
        payloadJson,
        now,
        now
      );
    });
    tx();

    return this.getAction(actionId, ownerId);
  }

  async executeAction({
    actionId,
    ownerId,
    actorRole,
    approvalManager,
    proposalHash,
    fencingToken,
    now = Date.now(),
  }) {
    if (this.isKillSwitchActive()) {
      return { status: "cancelled", executed: false, reason: "kill_switch_active" };
    }

    const action = this.getAction(actionId, ownerId);
    if (!action) {
      return { status: "failed", executed: false, reason: "action_not_found" };
    }
    const operation = this.db
      .prepare("SELECT * FROM runtime_operations WHERE operation_id=? AND owner_id=?")
      .get(action.operation_id, ownerId);
    if (!operation) {
      return { status: "failed", executed: false, reason: "operation_not_found" };
    }
    if (operation.fencing_token !== fencingToken) {
      return { status: "failed", executed: false, reason: "fencing_token_mismatch" };
    }
    if (action.operational_hold === 1 || operation.operational_hold === 1) {
      return { status: "unknown", executed: false, reason: "operational_hold_active" };
    }
    if (!["prepared", "authorized"].includes(action.status)) {
      return { status: action.status, executed: false, reason: `action_not_executable:${action.status}` };
    }

    // D-09 Fail-Closed: non-idempotent action with prior unknown attempt cannot auto-retry
    const priorUnknown = this.db.prepare(
      "SELECT 1 FROM runtime_action_attempts WHERE action_id=? AND status='unknown' LIMIT 1"
    ).get(actionId);
    if (priorUnknown && !action.is_idempotent) {
      return { status: "unknown", executed: false, reason: "non_idempotent_unknown_hold" };
    }

    if (!action.target_scope || !String(action.target_scope).trim()) {
      return { status: "failed", executed: false, reason: "invalid_target_scope" };
    }

    const validation = approvalManager.validateForResume({
      approvalId: action.approval_id,
      operationId: action.operation_id,
      ownerId,
      actorRole,
      proposalHash,
      resourceKey: action.resource_key,
      actionType: action.action_type,
      now,
    });
    if (!validation.valid) {
      return { status: validation.reason === "approval_expired" ? "cancelled" : "failed", executed: false, reason: validation.reason };
    }

    const isExternal = this.isExternalAction(action.action_type);
    const attemptId = `att_${randomUUID()}`;
    let adapterAttempt = null;
    let attemptNumber = 1;

    const startTx = this.db.transaction(() => {
      const opCheck = this.db.prepare(
        "SELECT status, fencing_token, operational_hold FROM runtime_operations WHERE operation_id=? AND owner_id=?"
      ).get(action.operation_id, ownerId);
      if (!opCheck || opCheck.fencing_token !== fencingToken || opCheck.operational_hold === 1 || !["queued", "running"].includes(opCheck.status)) {
        return false;
      }

      const authRes = this.db.prepare(`
        UPDATE runtime_actions
        SET status='authorized', updated_at=?
        WHERE action_id=? AND owner_id=? AND status IN ('prepared','authorized') AND operational_hold=0
      `).run(now, actionId, ownerId);
      if (authRes.changes !== 1) return false;

      const maxRow = this.db.prepare(
        "SELECT COALESCE(MAX(attempt_number), 0) AS max_num FROM runtime_action_attempts WHERE action_id=?"
      ).get(actionId);
      attemptNumber = (maxRow?.max_num || 0) + 1;

      if (isExternal) {
        adapterAttempt = this.deliveryAdapter.armAndStart({
          occurrenceId: actionId,
          generation: fencingToken,
          payload: action.payload_json,
        });
      }

      this.db.prepare(`
        UPDATE runtime_actions
        SET status='running', updated_at=?
        WHERE action_id=? AND owner_id=? AND status='authorized'
      `).run(now, actionId, ownerId);

      this.db.prepare(`
        INSERT INTO runtime_action_attempts (
          attempt_id, action_id, operation_id, owner_id, attempt_number,
          fencing_token, adapter_attempt_id, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'running', ?, ?)
      `).run(
        attemptId,
        actionId,
        action.operation_id,
        ownerId,
        attemptNumber,
        fencingToken,
        adapterAttempt?.attemptId || null,
        now,
        now
      );
      return true;
    });

    if (!startTx()) {
      return { status: "failed", executed: false, reason: "action_start_cas_failed" };
    }

    // Re-check kill switch outside transaction before side effect
    if (this.isKillSwitchActive()) {
      const cancelTx = this.db.transaction(() => {
        if (adapterAttempt) {
          this.deliveryAdapter.recoverExpired(adapterAttempt.attemptId, fencingToken + 1);
        }
        this.db.prepare(`
          UPDATE runtime_action_attempts
          SET status='cancelled', error_code='kill_switch_active', updated_at=?
          WHERE attempt_id=? AND status='running'
        `).run(Date.now(), attemptId);
        this.db.prepare(`
          UPDATE runtime_actions
          SET status='cancelled', updated_at=?
          WHERE action_id=? AND status='running'
        `).run(Date.now(), actionId);
      });
      cancelTx();
      return { status: "cancelled", attemptId, executed: false, reason: "kill_switch_active" };
    }

    const payload = JSON.parse(action.payload_json);

    // Execute strictly outside SQLite transaction
    try {
      let result;
      if (isExternal) {
        const channelKey = action.action_type;
        if (typeof this.deliveryAdapter.transports[channelKey] !== "function" && typeof this.handlers[channelKey] === "function") {
          this.deliveryAdapter.transports[channelKey] = this.handlers[channelKey];
        }
        result = await this.deliveryAdapter.handoff(adapterAttempt, channelKey, {
          actionId,
          attemptId,
          operationId: action.operation_id,
          ownerId,
          targetScope: action.target_scope,
          idempotencyKey: action.idempotency_key,
          payload,
        });
        if (result && typeof result === "object" && result.accepted === false) {
          throw Object.assign(new Error("external_action_unconfirmed"), { handedOff: true });
        }
        this.deliveryAdapter.finish(adapterAttempt.attemptId, "completed");
      } else {
        const handler = this.handlers[action.action_type];
        result = typeof handler === "function"
          ? await handler({ actionId, attemptId, operationId: action.operation_id, ownerId, targetScope: action.target_scope, payload })
          : { ok: true, actionType: action.action_type };
      }

      const doneAt = Date.now();
      const finishTx = this.db.transaction(() => {
        // Attempt is immutable once terminal: only update from 'running'
        this.db.prepare(`
          UPDATE runtime_action_attempts
          SET status='succeeded', result_json=?, updated_at=?
          WHERE attempt_id=? AND status='running'
        `).run(JSON.stringify(result ?? { ok: true }), doneAt, attemptId);
        this.db.prepare(`
          UPDATE runtime_actions
          SET status='succeeded', updated_at=?
          WHERE action_id=? AND status='running'
        `).run(doneAt, actionId);
      });
      finishTx();

      return { status: "succeeded", attemptId, adapterAttemptId: adapterAttempt?.attemptId || null, executed: true, result };
    } catch (error) {
      const doneAt = Date.now();
      const preHandoff = error?.handedOff === false;
      const attemptStatus = preHandoff ? "failed" : "unknown";
      const holdRequired = attemptStatus === "unknown" && !action.is_idempotent ? 1 : 0;
      const errorCode = String(error?.code || error?.message || "action_execution_error").slice(0, 120);

      const failTx = this.db.transaction(() => {
        if (adapterAttempt) {
          this.deliveryAdapter.finish(adapterAttempt.attemptId, preHandoff ? "failed" : "unknown");
        }
        this.db.prepare(`
          UPDATE runtime_action_attempts
          SET status=?, error_code=?, updated_at=?
          WHERE attempt_id=? AND status='running'
        `).run(attemptStatus, errorCode, doneAt, attemptId);
        this.db.prepare(`
          UPDATE runtime_actions
          SET status=?, operational_hold=?, updated_at=?
          WHERE action_id=? AND status='running'
        `).run(attemptStatus, holdRequired, doneAt, actionId);
        if (holdRequired) {
          this.db.prepare(`
            UPDATE runtime_operations
            SET operational_hold=1, reason='ambiguous_non_idempotent_action', updated_at=?
            WHERE operation_id=? AND owner_id=?
          `).run(doneAt, action.operation_id, ownerId);
        }
      });
      failTx();

      return {
        status: attemptStatus,
        attemptId,
        adapterAttemptId: adapterAttempt?.attemptId || null,
        executed: !preHandoff,
        operationalHold: Boolean(holdRequired),
        reason: errorCode,
      };
    }
  }
}
