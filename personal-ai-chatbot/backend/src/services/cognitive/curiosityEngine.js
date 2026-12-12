import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { ValidationError } from "../../utils/appError.js";
import { ensureCognitiveSchema, stripPrivateCoT } from "./cognitiveSchema.js";
import { validateOwnedEvidenceIds } from "./goalManager.js";
import { selfImprovementManager } from "../evaluation/selfImprovementManager.js";
import { isTopicFuzzyMatch } from "../memory/memoryRepository.js";

export const CURIOSITY_RELEVANCE_THRESHOLD = 0.6;
export const DEFAULT_CURIOSITY_COOLDOWN_MS = 60_000;
export const DEFAULT_CURIOSITY_WINDOW_MS = 15 * 60_000;
export const DEFAULT_MAX_CURIOSITY_PER_WINDOW = 3;

export class CuriosityEngine {
  constructor({
    database = db,
    relevanceThreshold = CURIOSITY_RELEVANCE_THRESHOLD,
    cooldownMs = DEFAULT_CURIOSITY_COOLDOWN_MS,
    windowMs = DEFAULT_CURIOSITY_WINDOW_MS,
    maxPerWindow = DEFAULT_MAX_CURIOSITY_PER_WINDOW,
  } = {}) {
    this.db = database;
    this.relevanceThreshold = relevanceThreshold;
    this.cooldownMs = cooldownMs;
    this.windowMs = windowMs;
    this.maxPerWindow = maxPerWindow;
    ensureCognitiveSchema(this.db);
    this.dynamicThreshold = database === db;
  }

  listProposals(ownerId, { status = null } = {}) {
    if (!ownerId) throw new ValidationError("ownerId is required");
    return status
      ? this.db.prepare("SELECT * FROM cognitive_curiosity_proposals WHERE owner_id=? AND status=? ORDER BY created_at DESC").all(ownerId, status)
      : this.db.prepare("SELECT * FROM cognitive_curiosity_proposals WHERE owner_id=? ORDER BY created_at DESC").all(ownerId);
  }

  proposeQuestion({
    assembledContext,
    reasoningProposal = null,
    question = null,
    knowledgeGap = null,
    relevanceScore = null,
    evidenceIds = null,
    now = Date.now(),
  }) {
    const ownerId = assembledContext?.metadata?.ownerId;
    const traceId = assembledContext?.metadata?.traceId;
    if (!ownerId || !traceId) {
      throw new ValidationError("assembledContext with metadata.ownerId and metadata.traceId is required");
    }

    // D-06: Skip curiosity on simple chat
    if (assembledContext.metadata?.isSimpleChat) {
      return { accepted: false, status: "suppressed", reason: "simple_chat_bypass", proposal: null };
    }

    // Privacy check: context memories must belong solely to ownerId and never be deleted
    const contextMemories = Array.isArray(assembledContext.memories) ? assembledContext.memories : [];
    for (const item of contextMemories) {
      if ((item.ownerId !== undefined && item.ownerId !== ownerId) || item.status === "deleted") {
        return { accepted: false, status: "suppressed", reason: "privacy_boundary_violation", proposal: null };
      }
    }

    const sanitizedReasoning = reasoningProposal ? stripPrivateCoT(reasoningProposal) : null;
    if (evidenceIds && evidenceIds.length > 0) {
      try {
        validateOwnedEvidenceIds(this.db, ownerId, evidenceIds, {
          allowedFallbackIds: assembledContext.metadata?.availableEvidenceIds || [],
        });
      } catch {
        return { accepted: false, status: "suppressed", reason: "invalid_or_foreign_evidence", proposal: null };
      }
    }

    const resolvedQuestion = String(question || sanitizedReasoning?.suggestedQuestion || "").trim();
    const resolvedGap = String(
      knowledgeGap || sanitizedReasoning?.missingEvidenceNote || sanitizedReasoning?.uncertainty?.reason || "Clarification needed"
    ).trim();

    const mutedTopics = this.db.prepare("SELECT topic FROM muted_topics WHERE owner_id=?").all(ownerId).map(({ topic }) => topic.toLocaleLowerCase());
    const completedGoals = this.db.prepare("SELECT title FROM cognitive_goals WHERE owner_id=? AND status IN ('completed','abandoned','failed')").all(ownerId).map(({ title }) => title);
    const blockedTopics = [...mutedTopics, ...completedGoals];
    const candidateText = `${resolvedQuestion} ${resolvedGap} ${contextMemories.map((item) => item.content).join(" ")}`;
    if (blockedTopics.some((topic) => isTopicFuzzyMatch(candidateText, topic))) {
      return { accepted: false, status: "suppressed", reason: "muted_topic", proposal: null };
    }

    if (!resolvedQuestion) {
      return { accepted: false, status: "suppressed", reason: "empty_question", proposal: null };
    }

    const score = (relevanceScore !== null && relevanceScore !== undefined && relevanceScore !== "" && Number.isFinite(Number(relevanceScore)))
      ? Math.max(0, Math.min(1, Number(relevanceScore)))
      : sanitizedReasoning?.missingEvidence
        ? 0.8
        : 0.5;

    const curiosityId = `cur_${randomUUID()}`;
    let status = "proposed";
    let suppressionReason = null;

    if (score < (this.dynamicThreshold ? selfImprovementManager.getActiveConfig().curiosity_threshold : this.relevanceThreshold)) {
      status = "suppressed";
      suppressionReason = "below_relevance_threshold";
    } else {
      // Check proactive collision (D-08 separation)
      const hasProactiveTable = Boolean(
        this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='proactive_dispatches'").get()
      );
      if (hasProactiveTable) {
        const activeProactive = this.db
          .prepare("SELECT 1 FROM proactive_dispatches WHERE owner_key=? AND status IN ('pending','sending') LIMIT 1")
          .get(ownerId);
        if (activeProactive) {
          status = "suppressed";
          suppressionReason = "proactive_dispatch_active";
        }
      }

      // Check per-owner cooldown & window cap
      if (status === "proposed") {
        const latest = this.db.prepare(`
          SELECT created_at FROM cognitive_curiosity_proposals
          WHERE owner_id=? AND status IN ('proposed','accepted','asked')
          ORDER BY created_at DESC LIMIT 1
        `).get(ownerId);
        if (latest && (now - latest.created_at) < this.cooldownMs) {
          status = "suppressed";
          suppressionReason = "curiosity_cooldown_active";
        } else {
          const windowCount = this.db.prepare(`
            SELECT COUNT(*) AS count FROM cognitive_curiosity_proposals
            WHERE owner_id=? AND status IN ('proposed','accepted','asked') AND created_at > ?
          `).get(ownerId, now - this.windowMs).count;
          if (windowCount >= this.maxPerWindow) {
            status = "suppressed";
            suppressionReason = "curiosity_window_limit_reached";
          }
        }
      }
    }

    this.db.prepare(`
      INSERT INTO cognitive_curiosity_proposals (
        curiosity_id, owner_id, trace_id, question, knowledge_gap, relevance_score, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(curiosityId, ownerId, traceId, resolvedQuestion, resolvedGap, score, status, now);

    const record = this.db
      .prepare("SELECT * FROM cognitive_curiosity_proposals WHERE curiosity_id=? AND owner_id=?")
      .get(curiosityId, ownerId);

    return {
      accepted: status === "proposed",
      status,
      reason: suppressionReason,
      proposal: record,
    };
  }

  markStatus({ curiosityId, ownerId, nextStatus }) {
    if (!["accepted", "suppressed", "asked"].includes(nextStatus)) {
      throw new ValidationError(`Invalid curiosity status: ${nextStatus}`);
    }
    const res = this.db.prepare(`
      UPDATE cognitive_curiosity_proposals SET status=?
      WHERE curiosity_id=? AND owner_id=?
    `).run(nextStatus, curiosityId, ownerId);
    return res.changes === 1
      ? this.db.prepare("SELECT * FROM cognitive_curiosity_proposals WHERE curiosity_id=?").get(curiosityId)
      : null;
  }
}

export const curiosityEngine = new CuriosityEngine();
