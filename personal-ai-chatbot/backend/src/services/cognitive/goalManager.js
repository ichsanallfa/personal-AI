import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../utils/appError.js";
import { ensureCognitiveSchema } from "./cognitiveSchema.js";
import { isTopicFuzzyMatch } from "../memory/memoryRepository.js";

export const VALID_GOAL_TRANSITIONS = Object.freeze({
  active: new Set(["paused", "completed", "abandoned", "failed"]),
  paused: new Set(["active", "abandoned", "failed"]),
  completed: new Set([]),
  abandoned: new Set([]),
  failed: new Set([]),
});

export const validateOwnedEvidenceIds = (database, ownerId, evidenceIds = [], { allowedFallbackIds = null } = {}) => {
  if (!Array.isArray(evidenceIds)) {
    throw new ValidationError("evidenceIds must be an array");
  }
  const hasMemoryRecords = Boolean(
    database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_records'").get()
  );
  const hasMemoryEvidence = Boolean(
    database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_evidence'").get()
  );
  const fallbackSet = allowedFallbackIds ? new Set(allowedFallbackIds) : null;

  const validated = [];
  for (const rawId of evidenceIds) {
    if (typeof rawId !== "string" || !rawId.trim()) {
      throw new ValidationError("Each evidenceId must be a non-empty string");
    }
    const evidenceId = rawId.trim();

    if (hasMemoryRecords) {
      const ownRecord = database
        .prepare("SELECT status FROM memory_records WHERE owner_id=? AND memory_id=?")
        .get(ownerId, evidenceId);
      if (ownRecord) {
        if (ownRecord.status === "deleted") {
          throw new ValidationError(`Deleted memory [${evidenceId}] cannot be referenced as evidence`);
        }
        validated.push(evidenceId);
        continue;
      }

      const foreignRecord = database
        .prepare("SELECT owner_id FROM memory_records WHERE memory_id=? LIMIT 1")
        .get(evidenceId);
      if (foreignRecord && foreignRecord.owner_id !== ownerId) {
        throw new ForbiddenError(`Evidence [${evidenceId}] does not belong to owner [${ownerId}]`);
      }

      if (hasMemoryEvidence) {
        const ownEvidence = database
          .prepare(`
            SELECT r.status
            FROM memory_evidence e
            JOIN memory_records r ON r.owner_id=e.owner_id AND r.memory_id=e.memory_id
            WHERE e.owner_id=? AND e.evidence_id=?
          `)
          .get(ownerId, evidenceId);
        if (ownEvidence) {
          if (ownEvidence.status === "deleted") {
            throw new ValidationError(`Deleted evidence [${evidenceId}] cannot be referenced`);
          }
          validated.push(evidenceId);
          continue;
        }
        const foreignEvidence = database
          .prepare("SELECT owner_id FROM memory_evidence WHERE evidence_id=? LIMIT 1")
          .get(evidenceId);
        if (foreignEvidence && foreignEvidence.owner_id !== ownerId) {
          throw new ForbiddenError(`Evidence [${evidenceId}] does not belong to owner [${ownerId}]`);
        }
      }
    }

    if (fallbackSet && fallbackSet.has(evidenceId)) {
      validated.push(evidenceId);
      continue;
    }

    throw new ValidationError(`Evidence [${evidenceId}] is not an active record for owner [${ownerId}]`);
  }
  return [...new Set(validated)];
};

export class GoalManager {
  constructor({ database = db } = {}) {
    this.db = database;
    ensureCognitiveSchema(this.db);
  }

  getGoal(goalId, ownerId) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const row = this.db
      .prepare("SELECT * FROM cognitive_goals WHERE goal_id=? AND owner_id=?")
      .get(goalId, ownerId);
    return row ? this.formatGoal(row) : null;
  }

  listGoals(ownerId, { status = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const muted = this.db.prepare("SELECT topic FROM muted_topics WHERE owner_id=?").all(ownerId).map(({ topic }) => topic.toLocaleLowerCase());
    const rows = status
      ? this.db.prepare("SELECT * FROM cognitive_goals WHERE owner_id=? AND status=? ORDER BY created_at DESC").all(ownerId, status)
      : this.db.prepare("SELECT * FROM cognitive_goals WHERE owner_id=? ORDER BY created_at DESC").all(ownerId);
    return rows.filter((row) => !muted.some((topic) => isTopicFuzzyMatch(`${row.title} ${row.description}`, topic))).map((row) => this.formatGoal(row));
  }

  createGoal({ ownerId, title, description = "", evidenceIds = [], progress = 0, allowedFallbackIds = null, now = Date.now() }) {
    if (!ownerId || typeof ownerId !== "string") throw new ValidationError("ownerId is required");
    if (typeof title !== "string" || !title.trim()) throw new ValidationError("title is required");
    const numericProgress = Number(progress);
    if (!Number.isInteger(numericProgress) || numericProgress < 0 || numericProgress > 100) {
      throw new ValidationError("progress must be an integer between 0 and 100");
    }

    const validatedEvidence = validateOwnedEvidenceIds(this.db, ownerId, evidenceIds, { allowedFallbackIds });
    const goalId = `goal_${randomUUID()}`;

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        INSERT INTO cognitive_goals (
          goal_id, owner_id, title, description, status, progress, evidence_ids_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?)
      `).run(goalId, ownerId, title.trim(), String(description || ""), numericProgress, JSON.stringify(validatedEvidence), now, now);
    });
    tx();

    return this.getGoal(goalId, ownerId);
  }

  updateGoalProgress({ goalId, ownerId, progress, now = Date.now() }) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const existing = this.getGoal(goalId, ownerId);
    if (!existing) throw new NotFoundError(`Goal [${goalId}] not found`);
    if (existing.status !== "active") {
      throw new ValidationError(`Cannot update progress when goal status is [${existing.status}]`);
    }
    const numericProgress = Number(progress);
    if (!Number.isInteger(numericProgress) || numericProgress < 0 || numericProgress > 100) {
      throw new ValidationError("progress must be an integer between 0 and 100");
    }

    this.db.prepare(`
      UPDATE cognitive_goals SET progress=?, updated_at=?
      WHERE goal_id=? AND owner_id=? AND status='active'
    `).run(numericProgress, now, goalId, ownerId);

    return this.getGoal(goalId, ownerId);
  }

  transitionGoal({ goalId, ownerId, nextStatus, progress = null, now = Date.now() }) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const existing = this.getGoal(goalId, ownerId);
    if (!existing) throw new NotFoundError(`Goal [${goalId}] not found`);

    const allowed = VALID_GOAL_TRANSITIONS[existing.status];
    if (!allowed || !allowed.has(nextStatus)) {
      throw new ValidationError(`Illegal goal transition: [${existing.status}] -> [${nextStatus}]`);
    }

    const finalProgress = progress !== null && progress !== undefined
      ? Number(progress)
      : nextStatus === "completed"
        ? 100
        : existing.progress;
    if (!Number.isInteger(finalProgress) || finalProgress < 0 || finalProgress > 100) {
      throw new ValidationError("progress must be an integer between 0 and 100");
    }

    const res = this.db.prepare(`
      UPDATE cognitive_goals SET status=?, progress=?, updated_at=?
      WHERE goal_id=? AND owner_id=? AND status=?
    `).run(nextStatus, finalProgress, now, goalId, ownerId, existing.status);

    if (res.changes !== 1) {
      throw new ValidationError("Goal transition conflict");
    }
    return this.getGoal(goalId, ownerId);
  }

  formatGoal(row) {
    return {
      ...row,
      evidenceIds: JSON.parse(row.evidence_ids_json || "[]"),
    };
  }
}

export const goalManager = new GoalManager();
