import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { NotFoundError, ValidationError } from "../../utils/appError.js";
import { ensureCognitiveSchema, stripPrivateCoT } from "./cognitiveSchema.js";

const deepEqualSubset = (expected, observed) => {
  if (expected === null || typeof expected !== "object") {
    return expected === observed;
  }
  if (!observed || typeof observed !== "object") return false;
  for (const [key, expVal] of Object.entries(expected)) {
    if (!(key in observed)) return false;
    if (!deepEqualSubset(expVal, observed[key])) return false;
  }
  return true;
};

export class OutcomeEvaluator {
  constructor({ database = db } = {}) {
    this.db = database;
    ensureCognitiveSchema(this.db);
  }

  getOutcome(outcomeId, ownerId) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const row = this.db
      .prepare("SELECT * FROM cognitive_outcomes WHERE outcome_id=? AND owner_id=?")
      .get(outcomeId, ownerId);
    return row ? this.formatOutcome(row) : null;
  }

  listOutcomes(ownerId, { decisionId = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const rows = decisionId
      ? this.db.prepare("SELECT * FROM cognitive_outcomes WHERE owner_id=? AND decision_id=? ORDER BY created_at DESC").all(ownerId, decisionId)
      : this.db.prepare("SELECT * FROM cognitive_outcomes WHERE owner_id=? ORDER BY created_at DESC").all(ownerId);
    return rows.map((row) => this.formatOutcome(row));
  }

  evaluateOutcome({
    ownerId,
    decisionId,
    operationId = null,
    attemptId = null,
    actionResult = null,
    observedOutcome = {},
    now = Date.now(),
  }) {
    if (!ownerId || !decisionId) throw new ValidationError("ownerId and decisionId are required");
    const decision = this.db
      .prepare("SELECT * FROM cognitive_decisions WHERE decision_id=? AND owner_id=?")
      .get(decisionId, ownerId);
    if (!decision) throw new NotFoundError(`Decision [${decisionId}] not found for owner`);

    const expected = JSON.parse(decision.expected_outcome_json || "{}");
    const sanitizedObserved = stripPrivateCoT(observedOutcome ?? {});

    // D-09 Fail-Closed: unknown action outcome or operational hold must stay evaluation_status='unknown'
    let evaluationStatus;
    if (
      actionResult?.status === "unknown" ||
      actionResult?.operationalHold === true ||
      sanitizedObserved?.status === "unknown"
    ) {
      evaluationStatus = "unknown";
    } else if (actionResult && ["failed", "cancelled", "expired"].includes(actionResult.status)) {
      evaluationStatus = "mismatched";
    } else if (deepEqualSubset(expected, sanitizedObserved)) {
      evaluationStatus = "matched";
    } else {
      evaluationStatus = "mismatched";
    }

    const outcomeId = `out_${randomUUID()}`;
    this.db.prepare(`
      INSERT INTO cognitive_outcomes (
        outcome_id, owner_id, decision_id, operation_id, attempt_id,
        expected_outcome_json, observed_outcome_json, evaluation_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      outcomeId,
      ownerId,
      decisionId,
      operationId || null,
      attemptId || null,
      JSON.stringify(expected),
      JSON.stringify(sanitizedObserved),
      evaluationStatus,
      now
    );

    return this.getOutcome(outcomeId, ownerId);
  }

  formatOutcome(row) {
    return {
      ...row,
      expectedOutcome: JSON.parse(row.expected_outcome_json || "{}"),
      observedOutcome: JSON.parse(row.observed_outcome_json || "{}"),
    };
  }
}

export const outcomeEvaluator = new OutcomeEvaluator();
