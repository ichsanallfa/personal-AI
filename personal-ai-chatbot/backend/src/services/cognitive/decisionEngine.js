import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { ROLES } from "../../config/constants.js";
import { ApprovalManager } from "../runtime/approvalManager.js";
import { NotFoundError, ValidationError } from "../../utils/appError.js";
import { ensureCognitiveSchema, stripPrivateCoT } from "./cognitiveSchema.js";
import { validateOwnedEvidenceIds } from "./goalManager.js";

const DAILY_CHECKIN_PATTERN = /\b(?:baru\s+(?:sampai|sampe|nyampe|nyampai)(?:\s+(?:rumah|rmh|kost|kos|kantor))?|baru\s+pulang|(?:maaf|sori|sorry|sory)\s+(?:baru|telat)\s+balas|lagi\s+di\s+jalan|masih\s+di\s+jalan|baru\s+bangun|lagi\s+makan|baru\s+makan|capek|kelelahan|ngantuk)\b/i;
const DISALLOWED_CHECKIN_STANCES = new Set(["challenge", "skeptical", "risk_check"]);

export function isDailyCheckInMessage(message) {
  return typeof message === "string" && DAILY_CHECKIN_PATTERN.test(message.trim());
}

export function selectSafeStance({ message = "", mood = "neutral", isDailyCheckIn = isDailyCheckInMessage(message) } = {}) {
  if (isDailyCheckIn) return "hangat_natural";
  if (mood === "grumpy") return "tegas_ringkas";
  if (mood === "annoyed") return "singkat_playful";
  return "hangat_natural";
}

// D-04 Hard Separation: DecisionEngine NEVER executes actions or calls external adapters.
export class DecisionEngine {
  constructor({ database = db, approvalManager = null } = {}) {
    this.db = database;
    this.approvalManager = approvalManager || new ApprovalManager({ database: this.db });
    ensureCognitiveSchema(this.db);
  }

  getDecision(decisionId, ownerId) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const row = this.db
      .prepare("SELECT * FROM cognitive_decisions WHERE decision_id=? AND owner_id=?")
      .get(decisionId, ownerId);
    return row ? this.formatDecision(row) : null;
  }

  listDecisions(ownerId, { goalId = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    const rows = goalId
      ? this.db.prepare("SELECT * FROM cognitive_decisions WHERE owner_id=? AND goal_id=? ORDER BY created_at DESC").all(ownerId, goalId)
      : this.db.prepare("SELECT * FROM cognitive_decisions WHERE owner_id=? ORDER BY created_at DESC").all(ownerId);
    return rows.map((row) => this.formatDecision(row));
  }

  createDecision({
    ownerId,
    traceId,
    goalId = null,
    selectedOption,
    alternatives = [],
    evidenceIds = [],
    allowedFallbackIds = null,
    actionType = "read_only",
    expectedOutcome = {},
    messageType = null,
    now = Date.now(),
  }) {
    if (!ownerId || !traceId) throw new ValidationError("ownerId and traceId are required");
    if (typeof selectedOption !== "string" || !selectedOption.trim()) {
      throw new ValidationError("selectedOption is required");
    }
    if (!Array.isArray(alternatives) || alternatives.length === 0) {
      throw new ValidationError("alternatives must be a non-empty array");
    }
    if (!expectedOutcome || typeof expectedOutcome !== "object" || Array.isArray(expectedOutcome)) {
      throw new ValidationError("expectedOutcome must be an object");
    }

    if (goalId) {
      const goal = this.db
        .prepare("SELECT status FROM cognitive_goals WHERE goal_id=? AND owner_id=?")
        .get(goalId, ownerId);
      if (!goal) throw new NotFoundError(`Goal [${goalId}] not found for owner`);
      if (!["active", "paused"].includes(goal.status)) {
        throw new ValidationError(`Goal [${goalId}] is [${goal.status}] and cannot accept new decisions`);
      }
    }

    const validatedEvidence = validateOwnedEvidenceIds(this.db, ownerId, evidenceIds, { allowedFallbackIds });
    // Backend authoritatively classifies risk per D-07; ignores any caller/LLM risk hint
    const { riskLevel } = this.approvalManager.classifyRisk(actionType);
    const checkInContext = messageType === "daily_checkin" || expectedOutcome?.messageType === "daily_checkin" || isDailyCheckInMessage(expectedOutcome?.userMessage);
    const trimmedOption = selectedOption.trim();
    const resolvedOption = checkInContext && DISALLOWED_CHECKIN_STANCES.has(trimmedOption.toLowerCase())
      ? "respond_naturally"
      : trimmedOption;
    const sanitizedAlternatives = stripPrivateCoT(alternatives);
    const sanitizedExpected = stripPrivateCoT(expectedOutcome);
    const decisionId = `dec_${randomUUID()}`;

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        INSERT INTO cognitive_decisions (
          decision_id, owner_id, trace_id, goal_id, selected_option, alternatives_json,
          evidence_ids_json, risk_level, expected_outcome_json, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'validated', ?)
      `).run(
        decisionId,
        ownerId,
        traceId,
        goalId || null,
        resolvedOption,
        JSON.stringify(sanitizedAlternatives),
        JSON.stringify(validatedEvidence),
        riskLevel,
        JSON.stringify(sanitizedExpected),
        now
      );
    });
    tx();

    return this.getDecision(decisionId, ownerId);
  }

  handOffToRuntime({
    decisionId,
    ownerId,
    actorRole = ROLES.OWNER,
    runtimeManager,
    actionType,
    resourceKey,
    targetScope = null,
    payload = {},
    idempotencyKey = null,
    isIdempotent = false,
    now = Date.now(),
  }) {
    if (!runtimeManager || typeof runtimeManager.submitProposal !== "function") {
      throw new ValidationError("runtimeManager is required to hand off decision execution");
    }
    const decision = this.getDecision(decisionId, ownerId);
    if (!decision) throw new NotFoundError(`Decision [${decisionId}] not found`);

    const submission = runtimeManager.submitProposal({
      ownerId,
      actorRole,
      actionType,
      targetScope: targetScope || resourceKey,
      resourceKey,
      payload,
      idempotencyKey,
      isIdempotent,
      proposal: {
        hypothesis: decision.selected_option,
        evidenceIds: decision.evidenceIds,
        correlationHint: decisionId,
      },
      now,
    });

    this.db.prepare(`
      UPDATE cognitive_decisions SET status='handed_off'
      WHERE decision_id=? AND owner_id=? AND status='validated'
    `).run(decisionId, ownerId);

    return {
      decision: this.getDecision(decisionId, ownerId),
      runtime: submission,
    };
  }

  formatDecision(row) {
    return {
      ...row,
      alternatives: JSON.parse(row.alternatives_json || "[]"),
      evidenceIds: JSON.parse(row.evidence_ids_json || "[]"),
      expectedOutcome: JSON.parse(row.expected_outcome_json || "{}"),
    };
  }
}

export const decisionEngine = new DecisionEngine();
