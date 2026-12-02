import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { ROLES } from "../../config/constants.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../utils/appError.js";
import { ensureCognitiveSchema, stripPrivateCoT } from "./cognitiveSchema.js";
import { validateOwnedEvidenceIds } from "./goalManager.js";

const FORBIDDEN_MUTATION_KEYS = new Set(["coreMemory", "writeDocument", "directMutation", "executeAction", "mutatePolicy"]);

const hasForbiddenMutationKey = (value) => {
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([k, v]) => FORBIDDEN_MUTATION_KEYS.has(k) || hasForbiddenMutationKey(v));
};

// LearningManager NEVER mutates coreMemory, system policies, or append-only R4.4 history automatically.
export class LearningManager {
  constructor({ database = db } = {}) {
    this.db = database;
    ensureCognitiveSchema(this.db);
  }

  getCandidate(candidateId, ownerId) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const row = this.db
      .prepare("SELECT * FROM cognitive_learning_candidates WHERE candidate_id=? AND owner_id=?")
      .get(candidateId, ownerId);
    return row ? this.formatCandidate(row) : null;
  }

  listCandidates(ownerId, { status = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const rows = status
      ? this.db.prepare("SELECT * FROM cognitive_learning_candidates WHERE owner_id=? AND status=? ORDER BY created_at DESC").all(ownerId, status)
      : this.db.prepare("SELECT * FROM cognitive_learning_candidates WHERE owner_id=? ORDER BY created_at DESC").all(ownerId);
    return rows.map((row) => this.formatCandidate(row));
  }

  createCandidate({ ownerId, outcomeId, evidenceIds = [], proposedUpdate = {}, allowedFallbackIds = null, now = Date.now() }) {
    if (!ownerId || !outcomeId) throw new ValidationError("ownerId and outcomeId are required");
    if (!proposedUpdate || typeof proposedUpdate !== "object" || Array.isArray(proposedUpdate)) {
      throw new ValidationError("proposedUpdate must be an object");
    }
    if (hasForbiddenMutationKey(proposedUpdate)) {
      throw new ValidationError("proposedUpdate contains forbidden direct-mutation keys");
    }

    const outcome = this.db
      .prepare("SELECT * FROM cognitive_outcomes WHERE outcome_id=? AND owner_id=?")
      .get(outcomeId, ownerId);
    if (!outcome) throw new NotFoundError(`Outcome [${outcomeId}] not found for owner`);

    const validatedEvidence = validateOwnedEvidenceIds(this.db, ownerId, evidenceIds, { allowedFallbackIds });
    const sanitizedUpdate = stripPrivateCoT(proposedUpdate);
    const candidateId = `cand_${randomUUID()}`;

    this.db.prepare(`
      INSERT INTO cognitive_learning_candidates (
        candidate_id, owner_id, outcome_id, evidence_ids_json, proposed_update_json, status, created_at
      ) VALUES (?, ?, ?, ?, ?, 'pending_review', ?)
    `).run(candidateId, ownerId, outcomeId, JSON.stringify(validatedEvidence), JSON.stringify(sanitizedUpdate), now);

    return this.getCandidate(candidateId, ownerId);
  }

  reviewCandidate({ candidateId, ownerId, actorRole = ROLES.OWNER, decision }) {
    if (!ownerId || !candidateId) throw new ValidationError("candidateId and ownerId are required");
    if (actorRole !== ROLES.OWNER) {
      throw new ForbiddenError("Only authenticated owner may review learning candidates");
    }
    if (!["approved", "rejected"].includes(decision)) {
      throw new ValidationError("decision must be 'approved' or 'rejected'");
    }

    const existing = this.getCandidate(candidateId, ownerId);
    if (!existing) throw new NotFoundError(`Learning candidate [${candidateId}] not found`);
    if (existing.status !== "pending_review") {
      return { updated: false, candidate: existing, reason: `candidate_already_${existing.status}` };
    }

    const res = this.db.prepare(`
      UPDATE cognitive_learning_candidates SET status=?
      WHERE candidate_id=? AND owner_id=? AND status='pending_review'
    `).run(decision, candidateId, ownerId);

    return {
      updated: res.changes === 1,
      candidate: this.getCandidate(candidateId, ownerId),
      reason: null,
    };
  }

  formatCandidate(row) {
    return {
      ...row,
      evidenceIds: JSON.parse(row.evidence_ids_json || "[]"),
      proposedUpdate: JSON.parse(row.proposed_update_json || "{}"),
    };
  }
}

export const learningManager = new LearningManager();
