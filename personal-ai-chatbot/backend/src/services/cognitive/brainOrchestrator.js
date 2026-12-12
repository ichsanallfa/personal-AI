import { randomUUID } from "crypto";
import { db } from "../../storage/sqliteStorage.js";
import { detectEmotion } from "../ai/emotionDetector.js";
import { GoalManager } from "./goalManager.js";
import { CuriosityEngine } from "./curiosityEngine.js";
import { DecisionEngine, isDailyCheckInMessage, selectSafeStance } from "./decisionEngine.js";
import { LearningManager } from "./learningManager.js";
import { OutcomeEvaluator } from "./outcomeEvaluator.js";
import { ReflectionManager } from "../evaluation/reflectionManager.js";
import { ensureCognitiveSchema } from "./cognitiveSchema.js";
import { EvaluationService } from "../evaluation/evaluationService.js";
import { MemoryRepository } from "../memory/memoryRepository.js";

const PING = /^(?:p+|oi+|woi+)[.!?]*$/i;
const NO_TOPIC = /^(?:yo|p+|oi+|woi+|hai|halo|hey|hi|jawab saja sesukamu|terserah|tidak menanyakan|tidak ada|bukan itu)[.!?\s]*$/i;
const TOPIC_MUTE = /(?:cukup\s+(?:bahas|dengan)|jangan\s+bahas|stop\s+(?:bahas|talk(?:ing)?\s+about)|done\s+(?:with|discussing)|finished\s+(?:with|discussing)|sudah\s+selesai|udah\s+(?:kelar|selesai)|sudah\s+bosan|udah\s+bosan|(?:i(?:'m| am)\s+)?bored\s+(?:of|with)|pun\s+cukup\s+bahas)/i;
const COMPLETION = /(?:sudah\s+selesai|udah\s+(?:kelar|selesai)|sudah\s+bosan|udah\s+bosan|done|finished)/i;
const BOT_SELF_QUERY = /(?:\bkamu\b.*\b(?:penasaran|lagi|menurutmu|kenapa)\b|\b(?:kalau|menurut)\s+kamu\b|\baku bertanya ke kamu\b)/i;
const USER_HAS_NO_CURIOSITY = /(?:tidak|nggak|enggak|gak)\s+(?:punya|ada|lagi)?\s*penasaran|tidak penasaran tentang apapun|nggak penasaran tentang apa(?:pun)?|gak penasaran tentang apa(?:pun)?/i;
const normalizeTopic = (value) => String(value || "").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export class BrainOrchestrator {
  constructor({ database = db, now = () => Date.now() } = {}) {
    this.db = database;
    this.memoryRepository = new MemoryRepository(database);
    this.now = now;
    ensureCognitiveSchema(database);
    database.exec(`CREATE TABLE IF NOT EXISTS cognitive_brain_state (
      owner_id TEXT PRIMARY KEY, mood TEXT NOT NULL DEFAULT 'neutral', patience_level INTEGER NOT NULL DEFAULT 100,
      recent_pings_json TEXT NOT NULL DEFAULT '[]', updated_at INTEGER NOT NULL
    )`);
    this.goals = new GoalManager({ database });
    this.curiosity = new CuriosityEngine({ database });
    this.decisions = new DecisionEngine({ database });
    this.learning = new LearningManager({ database });
    this.outcomes = new OutcomeEvaluator({ database });
    this.reflections = new ReflectionManager({ database });
    this.evaluation = new EvaluationService({ database });
  }

  prepareCognitiveTurn({ userId, message, channel = "chat", history = [], memories = [], traceId = randomUUID(), now = this.now(), simpleChat = false }) {
    if (typeof userId !== "string" || !userId.trim()) throw new TypeError("userId is required");
    const text = String(message || "").trim();
    const botSelfQuery = BOT_SELF_QUERY.test(text);
    const userHasNoCuriosity = USER_HAS_NO_CURIOSITY.test(text);
    const muteMatch = text.match(TOPIC_MUTE);
    const muted = [];
    if (muteMatch) {
      const prefix = text.slice(0, muteMatch.index).trim();
      const prefixTopic = prefix.match(/([\p{L}\p{N}][\p{L}\p{N}+#.-]{2,})\s+pun$/iu)?.[1]
        || prefix.match(/([\p{L}\p{N}][\p{L}\p{N}+#.-]{2,})\s*$/iu)?.[1];
      const suffix = text.slice(muteMatch.index + muteMatch[0].length).trim();
      const suffixTopic = suffix.match(/^(?:topik\s+)?([\p{L}\p{N}][\p{L}\p{N}+#.-]{2,})\b/iu)?.[1];
      const candidate = /\bpun\s+cukup\s+bahas/i.test(text) ? text.match(/^([\p{L}\p{N}][\p{L}\p{N}+#.-]{2,})\s+pun/iu)?.[1]
        : prefixTopic && !/^(?:cukup|bahas|jangan|stop|sudah|udah|bosan|selesai)$/i.test(prefixTopic) ? prefixTopic : suffixTopic;
      if (candidate && !/^(?:saya|aku|udah|sudah|bosan|selesai|dengarnya|mendengarnya)$/i.test(candidate)) muted.push(candidate);
      if (/\b(?:itu|tadi|kedua hal tersebut|hal tersebut)\b/i.test(text) || (!candidate && COMPLETION.test(text))) {
        muted.push(...this.memoryRepository.listMutedTopics(userId));
        for (const entry of history.slice(-3).reverse()) {
          if (entry?.role !== "user" || typeof entry.content !== "string") continue;
          const prior = entry.content.match(TOPIC_MUTE);
          if (prior) {
            const before = entry.content.slice(0, prior.index).trim();
            const after = entry.content.slice(prior.index + prior[0].length).trim();
            const priorTopic = before.match(/([\p{L}\p{N}][\p{L}\p{N}+#.-]{2,})\s+(?:pun\s+)?$/iu)?.[1]
              || after.match(/^(?:topik\s+)?([\p{L}\p{N}][\p{L}\p{N}+#.-]{2,})\b/iu)?.[1];
            if (priorTopic && !muted.some((value) => normalizeTopic(value) === normalizeTopic(priorTopic))) muted.push(priorTopic);
          }
          if (muted.length) break;
        }
      }
      for (const topic of new Set(muted.map((value) => value.trim()).filter(Boolean))) this.memoryRepository.muteTopic(userId, topic, now);
    }
    const row = this.db.prepare("SELECT * FROM cognitive_brain_state WHERE owner_id=?").get(userId);
    const pings = row ? JSON.parse(row.recent_pings_json) : [];
    const isPing = PING.test(String(message || "").trim());
    const recentPings = isPing ? [...pings.filter((time) => now - time < 20_000), now] : [];
    const frustration = recentPings.length >= 4;
    const userEmotion = detectEmotion(String(message || ""));
    const mood = frustration ? (recentPings.length >= 7 ? "grumpy" : "annoyed")
      : userEmotion.emotion === "senang" || userEmotion.emotion === "lucu" ? "playful"
        : userEmotion.emotion === "kesal" ? "calm_supportive" : "neutral";
    const patienceLevel = Math.max(10, 100 - Math.max(0, recentPings.length - 1) * 15);
    if (!simpleChat) this.db.prepare(`INSERT INTO cognitive_brain_state(owner_id,mood,patience_level,recent_pings_json,updated_at)
      VALUES(?,?,?,?,?) ON CONFLICT(owner_id) DO UPDATE SET mood=excluded.mood, patience_level=excluded.patience_level,
      recent_pings_json=excluded.recent_pings_json, updated_at=excluded.updated_at`)
      .run(userId, mood, patienceLevel, JSON.stringify(recentPings), now);

    const recentTopic = history.slice(-6).some((entry) => entry?.role === "user" && typeof entry.content === "string"
      && entry.content.trim().length > 12 && !NO_TOPIC.test(entry.content.trim()));
    const isDailyCheckIn = !botSelfQuery && !isPing && muted.length === 0 && isDailyCheckInMessage(text);
    const messageType = isDailyCheckIn ? "daily_checkin" : simpleChat ? "simple_chat" : "conversation";
    const noTopic = NO_TOPIC.test(String(message || "").trim()) || !recentTopic;
    const activeGoal = (simpleChat || noTopic || isDailyCheckIn) ? null : this.goals.listGoals(userId, { status: "active" })[0] || null;
    const learnedRules = simpleChat ? [] : this.learning.listCandidates(userId, { status: "approved" })
      .map((candidate) => candidate.proposedUpdate).slice(0, 10);
    const simplePing = isPing && String(message).trim().length <= 3;
    const hasInformationGap = !simplePing && /\b(lebih suka|preferensi|biasanya|rencana|pilih)\b/i.test(String(message))
      && memories.length > 0;
    let curiosityPrompt = null;
    if (!botSelfQuery && !userHasNoCuriosity && !simpleChat && !noTopic && !isDailyCheckIn && hasInformationGap && !["annoyed", "grumpy"].includes(mood)) {
      const assembledContext = {
        memories: memories.filter((item) => item.ownerId === undefined || item.ownerId === userId),
        metadata: { ownerId: userId, traceId, isSimpleChat: false, availableEvidenceIds: memories.flatMap((item) => item.id ? [item.id] : []) },
      };
      const curiosity = this.curiosity.proposeQuestion({ assembledContext, question: "Preferensi mana yang ingin kamu tetapkan?", knowledgeGap: "Preferensi belum spesifik", relevanceScore: 0.8, evidenceIds: [] , now });
      if (curiosity.accepted) curiosityPrompt = curiosity.proposal.question;
    }
    const mutedTopics = this.memoryRepository.listMutedTopics(userId);
    const closedTopicGuidance = muted.length ? `User baru menutup topik ${muted.join(", ")}. Iyakan santai tanpa mengulang topik. Jangan meminta penjelasan.` : null;
    const dailyCheckInGuidance = isDailyCheckIn
      ? "Tanggapi kabar atau aktivitas user sekarang secara langsung (misalnya baru sampai rumah, baru pulang, telat balas, atau sedang capek) dengan santai dan sesuai karakter Lucy. Jangan melompat ke topik proyek, risiko, atau pertanyaan acak."
      : null;
    const stance = botSelfQuery ? "bot_self_query" : selectSafeStance({ message: text, mood, isDailyCheckIn });
    const botSelfGuidance = botSelfQuery
      ? "Pertanyaan ini ditujukan kepada Lucy. Jawab tentang pikiran atau pendapat Lucy secara langsung dari sudut pandang diri Lucy, bukan mewawancarai balik user dan bukan mengulang pertanyaan yang sama. " +
        (userHasNoCuriosity ? "User sudah menyatakan tidak punya rasa penasaran atau topik. Hormati itu dan jangan menanyakan rasa penasaran itu lagi." : "Berikan jawaban singkat yang tulus dan natural.")
      : null;
    return {
      mood, patienceLevel, stance, messageType, isDailyCheckIn,
      shouldAskFollowUp: isDailyCheckIn ? false : Boolean(curiosityPrompt), activeGoal, curiosityPrompt, learnedRules, simpleChat,
      privateGuidance: botSelfGuidance || closedTopicGuidance || dailyCheckInGuidance || (mood === "grumpy" ? "Jawab tenang, tegas, dan seperlunya." : mood === "playful" ? "Jawab hangat dan sedikit jenaka bila cocok." : "Jawab hangat, alami, dan langsung ke inti."),
      mutedTopics,
      passiveTopicNote: !isDailyCheckIn && curiosityPrompt ? `Jika relevan dengan topik user saat ini, kamu boleh menyinggung: ${curiosityPrompt}` : null,
      userEmotion: userEmotion.emotion, channel, traceId, historyLength: history.length, decisionId: null,
    };
  }


  recordTurnOutcome({ userId, userMessage, assistantReply, brainState, assembledContext = null, decision = null, now = this.now() }) {
    if (brainState?.simpleChat) return null;
    try {
      const traceId = brainState?.traceId || randomUUID();
      const recordedDecision = decision || this.decisions.createDecision({ ownerId: userId, traceId, selectedOption: brainState?.stance || "respond_naturally",
        alternatives: ["respond_naturally", "ask_clarification"], expectedOutcome: { responseGenerated: true },
        messageType: brainState?.messageType || (isDailyCheckInMessage(userMessage) ? "daily_checkin" : "conversation") });
      const outcome = this.outcomes.evaluateOutcome({ ownerId: userId, decisionId: recordedDecision.decision_id,
        observedOutcome: { responseGenerated: typeof assistantReply === "string" && assistantReply.length > 0 }, now });
      const trace = this.evaluation.recordTrace({ ownerId: userId, operationType: "cognitive_chat", assembledContext,
        decision: recordedDecision, outcome, responseText: assistantReply, tracePayload: { contextTraceId: traceId }, now });
      const reflection = this.reflections.createReflection({ ownerId: userId, traceId: trace.trace_id,
        decisionId: recordedDecision.decision_id, outcomeId: outcome.outcome_id, findingSummary: `Turn evaluated as ${outcome.evaluation_status}.`,
        evidenceIds: [], now });
      const learningCandidate = this.learning.createCandidate({ ownerId: userId, outcomeId: outcome.outcome_id,
        proposedUpdate: { interactionOutcome: outcome.evaluation_status, stance: brainState?.stance || "respond_naturally" }, now });
      return { decision: recordedDecision, outcome, trace, reflection, learningCandidate };
    } catch {
      return null;
    }
  }
}

export const brainOrchestrator = new BrainOrchestrator();