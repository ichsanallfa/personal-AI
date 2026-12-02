import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { ROLES } from "../../config/constants.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../utils/appError.js";
import { ensureRuntimeSchema } from "./runtimeSchema.js";

export const DEFAULT_APPROVAL_TTL_MS = 900_000; // 15 minutes
export const LOW_RISK_ACTIONS = new Set(["read_only", "vtube_expression"]);
export const EXECUTION_ROLES = new Set([ROLES.OWNER, ROLES.ALLOWED]);

export class ApprovalManager {
  constructor({ database = db, defaultTtlMs = DEFAULT_APPROVAL_TTL_MS } = {}) {
    this.db = database;
    this.defaultTtlMs = defaultTtlMs;
    ensureRuntimeSchema(this.db);
  }

  classifyRisk(actionType) {
    if (typeof actionType !== "string" || !actionType.trim()) {
      throw new ValidationError("actionType must be a non-empty string");
    }
    const normalized = actionType.trim();
    if (LOW_RISK_ACTIONS.has(normalized)) {
      return { riskLevel: "low", requiresApproval: false };
    }
    return { riskLevel: "high", requiresApproval: true };
  }

  getApproval(approvalId, ownerId = null) {
    const row = ownerId
      ? this.db.prepare("SELECT * FROM runtime_approvals WHERE approval_id=? AND owner_id=?").get(approvalId, ownerId)
      : this.db.prepare("SELECT * FROM runtime_approvals WHERE approval_id=?").get(approvalId);
    return row || null;
  }

  listApprovals(ownerId, { status = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    if (status) {
      return this.db
        .prepare("SELECT * FROM runtime_approvals WHERE owner_id=? AND status=? ORDER BY created_at DESC")
        .all(ownerId, status);
    }
    return this.db
      .prepare("SELECT * FROM runtime_approvals WHERE owner_id=? ORDER BY created_at DESC")
      .all(ownerId);
  }

  createApprovalRequest({
    operationId,
    ownerId,
    actorRole,
    actionType,
    proposalHash,
    resourceKey,
    requestedScope = null,
    ttlMs = this.defaultTtlMs,
    now = Date.now(),
  }) {
    if (!operationId || !ownerId || !proposalHash || !resourceKey) {
      throw new ValidationError("operationId, ownerId, proposalHash, and resourceKey are required");
    }
    if (!EXECUTION_ROLES.has(actorRole)) {
      throw new ForbiddenError(`Role [${actorRole || "none"}] is not authorized to initiate runtime actions`);
    }

    const { riskLevel, requiresApproval } = this.classifyRisk(actionType);
    const approvalId = `apr_${randomUUID()}`;
    const status = requiresApproval ? "pending" : "not_required";
    const expiresAt = requiresApproval ? now + Math.max(1, Number(ttlMs) || this.defaultTtlMs) : null;

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        INSERT INTO runtime_approvals (
          approval_id, operation_id, owner_id, action_type, risk_level, status,
          proposal_hash, resource_key, requested_scope, expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        approvalId,
        operationId,
        ownerId,
        actionType,
        riskLevel,
        status,
        proposalHash,
        resourceKey,
        requestedScope,
        expiresAt,
        now,
        now
      );

      if (status === "pending") {
        const updated = this.db.prepare(`
          UPDATE runtime_operations
          SET status='awaiting_approval', updated_at=?
          WHERE operation_id=? AND owner_id=? AND status IN ('created','queued')
        `).run(now, operationId, ownerId);
        if (updated.changes !== 1) {
          throw new ValidationError("Operation cannot enter awaiting_approval from current state");
        }
      }
    });
    tx();

    return this.getApproval(approvalId, ownerId);
  }

  approve({ approvalId, ownerId, actorRole, decidedBy = ownerId, now = Date.now() }) {
    if (!approvalId || !ownerId) throw new ValidationError("approvalId and ownerId are required");
    if (actorRole !== ROLES.OWNER) {
      throw new ForbiddenError("Only authenticated owner may approve pending runtime actions");
    }
    if (decidedBy && decidedBy !== ownerId) {
      throw new ForbiddenError("Approval decision must match authenticated owner");
    }

    const existing = this.db.prepare("SELECT * FROM runtime_approvals WHERE approval_id=?").get(approvalId);
    if (!existing || existing.owner_id !== ownerId) {
      throw new NotFoundError(`Approval [${approvalId}] not found`);
    }
    if (existing.status !== "pending") {
      return { approved: false, approval: existing, reason: `approval_not_pending:${existing.status}` };
    }
    if (existing.expires_at !== null && now >= existing.expires_at) {
      this.expirePending({ approvalId, now });
      const expired = this.getApproval(approvalId, ownerId);
      return { approved: false, approval: expired, reason: "approval_expired" };
    }

    const tx = this.db.transaction(() => {
      const changed = this.db.prepare(`
        UPDATE runtime_approvals
        SET status='approved', decided_by=?, decided_at=?, decision_reason='owner_approved', updated_at=?
        WHERE approval_id=? AND owner_id=? AND status='pending' AND expires_at > ?
      `).run(decidedBy || ownerId, now, now, approvalId, ownerId, now);
      if (changed.changes !== 1) return false;
      this.db.prepare(`
        UPDATE runtime_operations
        SET status='queued', reason='approval_granted', updated_at=?
        WHERE operation_id=? AND owner_id=? AND status='awaiting_approval'
      `).run(now, existing.operation_id, ownerId);
      return true;
    });

    const ok = tx();
    const updated = this.getApproval(approvalId, ownerId);
    if (!ok) {
      return { approved: false, approval: updated, reason: updated?.status === "expired" ? "approval_expired" : "approval_cas_failed" };
    }
    return { approved: true, approval: updated, reason: null };
  }

  reject({ approvalId, ownerId, actorRole = ROLES.OWNER, decidedBy = ownerId, reason = "approval_rejected", now = Date.now() }) {
    if (!approvalId || !ownerId) throw new ValidationError("approvalId and ownerId are required");
    if (actorRole !== ROLES.OWNER) {
      throw new ForbiddenError("Only authenticated owner may reject pending runtime actions");
    }
    if (decidedBy && decidedBy !== ownerId) {
      throw new ForbiddenError("Rejection decision must match authenticated owner");
    }

    const existing = this.db.prepare("SELECT * FROM runtime_approvals WHERE approval_id=?").get(approvalId);
    if (!existing || existing.owner_id !== ownerId) {
      throw new NotFoundError(`Approval [${approvalId}] not found`);
    }
    if (existing.status !== "pending") {
      return { rejected: false, approval: existing, reason: `approval_not_pending:${existing.status}` };
    }

    const tx = this.db.transaction(() => {
      const changed = this.db.prepare(`
        UPDATE runtime_approvals
        SET status='rejected', decided_by=?, decided_at=?, decision_reason=?, updated_at=?
        WHERE approval_id=? AND owner_id=? AND status='pending'
      `).run(decidedBy || ownerId, now, reason, now, approvalId, ownerId);
      if (changed.changes !== 1) return false;
      this.db.prepare(`
        UPDATE runtime_operations
        SET status='cancelled', reason='approval_rejected', updated_at=?
        WHERE operation_id=? AND owner_id=? AND status IN ('awaiting_approval','queued','created')
      `).run(now, existing.operation_id, ownerId);
      this.db.prepare(`
        UPDATE runtime_actions
        SET status='cancelled', updated_at=?
        WHERE operation_id=? AND owner_id=? AND status IN ('prepared','authorized')
      `).run(now, existing.operation_id, ownerId);
      return true;
    });

    const ok = tx();
    return { rejected: ok, approval: this.getApproval(approvalId, ownerId), reason: ok ? "approval_rejected" : "approval_cas_failed" };
  }

  expirePending({ approvalId = null, now = Date.now() } = {}) {
    const tx = this.db.transaction(() => {
      const targets = approvalId
        ? this.db.prepare("SELECT * FROM runtime_approvals WHERE approval_id=? AND status='pending' AND expires_at<=?").all(approvalId, now)
        : this.db.prepare("SELECT * FROM runtime_approvals WHERE status='pending' AND expires_at<=?").all(now);
      let count = 0;
      for (const row of targets) {
        const res = this.db.prepare(`
          UPDATE runtime_approvals
          SET status='expired', decision_reason='approval_expired', updated_at=?
          WHERE approval_id=? AND status='pending' AND expires_at<=?
        `).run(now, row.approval_id, now);
        if (res.changes === 1) {
          count += 1;
          this.db.prepare(`
            UPDATE runtime_operations
            SET status='expired', reason='approval_expired', updated_at=?
            WHERE operation_id=? AND owner_id=? AND status='awaiting_approval'
          `).run(now, row.operation_id, row.owner_id);
          this.db.prepare(`
            UPDATE runtime_actions
            SET status='cancelled', updated_at=?
            WHERE operation_id=? AND owner_id=? AND status IN ('prepared','authorized')
          `).run(now, row.operation_id, row.owner_id);
        }
      }
      return count;
    });
    return tx();
  }

  cancelForOperation({ operationId, ownerId, reason = "operation_cancelled", now = Date.now() }) {
    const tx = this.db.transaction(() => {
      return this.db.prepare(`
        UPDATE runtime_approvals
        SET status='cancelled', decision_reason=?, updated_at=?
        WHERE operation_id=? AND owner_id=? AND status='pending'
      `).run(reason, now, operationId, ownerId).changes;
    });
    return tx();
  }

  validateForResume({
    approvalId,
    operationId,
    ownerId,
    actorRole,
    proposalHash,
    resourceKey,
    actionType,
    now = Date.now(),
  }) {
    if (!approvalId || !operationId || !ownerId) {
      return { valid: false, reason: "missing_approval_context" };
    }
    if (!EXECUTION_ROLES.has(actorRole)) {
      return { valid: false, reason: "insufficient_role" };
    }

    const approval = this.getApproval(approvalId, ownerId);
    if (!approval || approval.operation_id !== operationId) {
      return { valid: false, reason: "approval_not_found" };
    }

    if (approval.status === "pending") {
      if (approval.expires_at !== null && now >= approval.expires_at) {
        this.expirePending({ approvalId, now });
        return { valid: false, reason: "approval_expired" };
      }
      return { valid: false, reason: "approval_pending" };
    }

    if (approval.status === "approved") {
      if (approval.expires_at !== null && now >= approval.expires_at) {
        const tx = this.db.transaction(() => {
          this.db.prepare(`
            UPDATE runtime_approvals
            SET status='expired', decision_reason='approval_expired', updated_at=?
            WHERE approval_id=? AND status='approved'
          `).run(now, approvalId);
          this.db.prepare(`
            UPDATE runtime_operations
            SET status='expired', reason='approval_expired', updated_at=?
            WHERE operation_id=? AND owner_id=? AND status IN ('queued','awaiting_approval')
          `).run(now, operationId, ownerId);
        });
        tx();
        return { valid: false, reason: "approval_expired" };
      }
    } else if (approval.status === "not_required") {
      if (!LOW_RISK_ACTIONS.has(actionType)) {
        return { valid: false, reason: "approval_required_for_risk_level" };
      }
    } else {
      return { valid: false, reason: `approval_invalid_status:${approval.status}` };
    }

    if (approval.proposal_hash !== proposalHash) {
      return { valid: false, reason: "proposal_hash_mismatch" };
    }
    if (approval.resource_key !== resourceKey) {
      return { valid: false, reason: "resource_state_mismatch" };
    }
    if (approval.action_type !== actionType) {
      return { valid: false, reason: "action_type_mismatch" };
    }

    return { valid: true, approval };
  }
}

export const approvalManager = new ApprovalManager();
