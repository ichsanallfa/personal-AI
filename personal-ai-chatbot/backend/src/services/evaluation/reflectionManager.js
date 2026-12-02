import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { NotFoundError, ValidationError } from "../../utils/appError.js";
import { validateOwnedEvidenceIds } from "../cognitive/goalManager.js";
import { ensureEvaluationSchema, redactTracePayload } from "./evaluationSchema.js";

// ReflectionManager NEVER mutates coreMemory, system policies, or append-only R4.4 history.
export class ReflectionManager {
  constructor({ database = db } = {}) {
    this.db = database;
    ensureEvaluationSchema(this.db);
  }

  getReflection(reflectionId, ownerId) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const row = this.db
      .prepare("SELECT * FROM cognitive_reflections WHERE reflection_id=? AND owner_id=?")
      .get(reflectionId, ownerId);
    return row ? this.formatReflection(row) : null;
  }

  listReflections(ownerId) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    return this.db
      .prepare("SELECT * FROM cognitive_reflections WHERE owner_id=? ORDER BY created_at DESC")
      .all(ownerId)
      .map((row) => this.formatReflection(row));
  }

  createReflection({
    ownerId,
    traceId,
    decisionId = null,
    outcomeId = null,
    evidenceIds = [],
    findingSummary,
    consistencyStatus = null,
    isSelfThemedChat = false,
    now = Date.now(),
  }) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    if (isSelfThemedChat) {
      throw new ValidationError("Self-themed conversational text without verified trace evidence cannot form a reflection");
    }
    if (!traceId || typeof traceId !== "string") {
      throw new ValidationError("Verified traceId is required for evidence-backed reflection");
    }
    if (typeof findingSummary !== "string" || !findingSummary.trim()) {
      throw new ValidationError("findingSummary is required");
    }

    const trace = this.db
      .prepare("SELECT * FROM cognitive_traces WHERE trace_id=? AND owner_id=?")
      .get(traceId, ownerId);
    if (!trace) {
      throw new NotFoundError(`Verified trace [${traceId}] not found for owner`);
    }

    const resolvedDecisionId = decisionId || trace.decision_id || null;
    const resolvedOutcomeId = outcomeId || trace.outcome_id || null;

    if (resolvedDecisionId) {
      const dec = this.db
        .prepare("SELECT 1 FROM cognitive_decisions WHERE decision_id=? AND owner_id=?")
        .get(resolvedDecisionId, ownerId);
      if (!dec) throw new NotFoundError(`Decision [${resolvedDecisionId}] not found for owner`);
    }
    if (resolvedOutcomeId) {
      const out = this.db
        .prepare("SELECT 1 FROM cognitive_outcomes WHERE outcome_id=? AND owner_id=?")
        .get(resolvedOutcomeId, ownerId);
      if (!out) throw new NotFoundError(`Outcome [${resolvedOutcomeId}] not found for owner`);
    }

    const traceEvidence = JSON.parse(trace.evidence_ids_json || "[]");
    const validatedEvidence = validateOwnedEvidenceIds(this.db, ownerId, evidenceIds, {
      allowedFallbackIds: traceEvidence,
    });

    const resolvedConsistency = consistencyStatus || (trace.regression_passed ? "consistent" : "regression_detected");
    const sanitizedSummary = redactTracePayload({ findingSummary: findingSummary.trim() }).findingSummary;
    const reflectionId = `ref_${randomUUID()}`;

    this.db.prepare(`
      INSERT INTO cognitive_reflections (
        reflection_id, owner_id, trace_id, decision_id, outcome_id,
        evidence_ids_json, finding_summary, consistency_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reflectionId,
      ownerId,
      traceId,
      resolvedDecisionId,
      resolvedOutcomeId,
      JSON.stringify(validatedEvidence),
      sanitizedSummary,
      resolvedConsistency,
      now
    );

    return this.getReflection(reflectionId, ownerId);
  }

  formatReflection(row) {
    return {
      ...row,
      evidenceIds: JSON.parse(row.evidence_ids_json || "[]"),
    };
  }
}

export const reflectionManager = new ReflectionManager();
