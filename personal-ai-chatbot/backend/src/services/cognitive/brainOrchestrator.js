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
import { MemoryRepository, isTopicFuzzyMatch } from "../memory/memoryRepository.js";

const PING = /^(?:p+|oi+|woi+)[.!?]*$/i;
const NO_TOPIC = /^(?:yo|p+|oi+|woi+|hai|halo|hey|hi|jawab saja sesukamu|terserah|tidak menanyakan|tidak ada|bukan itu)[.!?\s]*$/i;
const TOPIC_MUTE = /(?:cukup\s+(?:bahas|dengan)|jangan\s+bahas|stop\s+(?:bahas|talk(?:ing)?\s+about)|done\s+(?:with|discussing)|finished\s+(?:with|discussing)|sudah\s+selesai|udah\s+(?:kelar|selesai)|sudah\s+bosan|udah\s+bosan|(?:i(?:'m| am)\s+)?bored\s+(?:of|with)|pun\s+cukup\s+bahas)/i;
const COMPLETION = /(?:sudah\s+selesai|udah\s+(?:kelar|selesai)|sudah\s+bosan|udah\s+bosan|done|finished)/i;
const BOT_SELF_QUERY = /(?:\bkamu\b.*\b(?:penasaran|lagi|menurutmu|kenapa)\b|\b(?:kalau|menurut)\s+kamu\b|\bmenurutmu\b|\baku bertanya ke kamu\b)/i;
const USER_HAS_NO_CURIOSITY = /(?:tidak|nggak|enggak|gak)\s+(?:punya|ada|lagi)?\s*penasaran|tidak penasaran tentang apapun|nggak penasaran tentang apa(?:pun)?|gak penasaran tentang apa(?:pun)?/i;
const MEMORY_CHECK_INTENT = /(?:coba\s+(?:kamu\s+)?cek|cek\s+memori|cek\s+catatan|ingat\s+lagi)/i;
const BRAINSTORMING_INTENT = /(?:ada\s+ide|ide\s+project|ide\s+proyek|enaknya\s+bikin\s+apa|portofolio|portfolio|rekomendasi\s+proyek|saran\s+proyek|kasih\s+ide)/i;
const TECHNICAL_INTENT = /(?:\b(?:code|coding|debug|implement|architecture|javascript|typescript|python|node(?:\.?js)?|api|database|sql|bug|algoritma|teknis|kode|error)\b|```)/i;
const FRICTION_SIGNAL = /(?:bukan\s+itu|sudah\s+selesai|udah\s+selesai|tidak\s+sesuai|nggak\s+sesuai|kenapa\s+bahas\s+itu\s+lagi|salah\s+paham)/i;
const DIRECT_QUESTION_PATTERN = /(?:\?|\b(?:dimana|dmn|di\s*mana|gimana|bagaimana|apa|kenapa|maksudnya|maksud\s+ku|maksudku|berarti|jadi)\b)/i;
const GREETING_PATTERN = /^(?:hi|hello|hey|halo|hai|pagi|siang|sore|malam|assalamualaikum|yo|p+|oi+|woi+)[.!?\s]*$/i;
const SQL_PURGE_PATTERN = /(?:hapus|lupakan|bersihkan|delete|buang)\s+(?:semua\s+)?(?:memori|ingatan|data|catatan|topik|tentang|soal)?\s*([^\n.!?]{2,})/i;
const SQL_INSPECT_PATTERN = /(?:(?:cek|lihat|tampilkan|cari|query)\s+.*(?:sql|database|db|tabel)|^\s*(?:SELECT|WITH)\b)/i;
const normalizeTopic = (value) => String(value || "").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export class BrainOrchestrator {
  constructor({ database = db, now = () => Date.now() } = {}) {
    this.db = database;
    this.memoryRepository = new MemoryRepository(database);
    this.now = now;
    ensureCognitiveSchema(database);
    database.exec(`CREATE TABLE IF NOT EXISTS cognitive_brain_state (
      owner_id TEXT PRIMARY KEY, mood TEXT NOT NULL DEFAULT 'neutral', patience_level INTEGER NOT NULL DEFAULT 100,
      recent_pings_json TEXT NOT NULL DEFAULT '[]', conversation_phase TEXT NOT NULL DEFAULT 'sapaan_ringan',
      communicative_need TEXT NOT NULL DEFAULT 'needs_banter', updated_at INTEGER NOT NULL
    )`);
    const cols = new Set(database.prepare("PRAGMA table_info(cognitive_brain_state)").all().map((c) => c.name));
    if (!cols.has("conversation_phase")) database.exec("ALTER TABLE cognitive_brain_state ADD COLUMN conversation_phase TEXT NOT NULL DEFAULT 'sapaan_ringan'");
    if (!cols.has("communicative_need")) database.exec("ALTER TABLE cognitive_brain_state ADD COLUMN communicative_need TEXT NOT NULL DEFAULT 'needs_banter'");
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
    const isBrainstorming = BRAINSTORMING_INTENT.test(text);
    const isTechnical = TECHNICAL_INTENT.test(text);
    const isTopicClosure = muted.length > 0 || TOPIC_MUTE.test(text) || COMPLETION.test(text);
    const isDirectQuestion = !botSelfQuery && !isBrainstorming && !isTopicClosure && DIRECT_QUESTION_PATTERN.test(text);
    const conversationPhase = isTopicClosure ? "penutupan_topik"
      : isBrainstorming ? "brainstorming_ide"
        : isTechnical ? "diskusi_teknis"
          : (isPing || NO_TOPIC.test(text)) ? "sapaan_ringan"
            : "curhat_santai";
    const communicativeNeed = conversationPhase === "brainstorming_ide" ? "needs_concrete_ideas"
      : (conversationPhase === "penutupan_topik" || userHasNoCuriosity) ? "needs_space"
        : isDirectQuestion ? "needs_direct_answer"
          : conversationPhase === "curhat_santai" ? "needs_listening"
            : "needs_banter";
    const reactionSignal = FRICTION_SIGNAL.test(text) ? "friction"
      : (history.length > 0 && !isPing && text.length > 15) ? "positive" : "neutral";
    if (!simpleChat) this.db.prepare(`INSERT INTO cognitive_brain_state(owner_id,mood,patience_level,recent_pings_json,conversation_phase,communicative_need,updated_at)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner_id) DO UPDATE SET mood=excluded.mood, patience_level=excluded.patience_level,
      recent_pings_json=excluded.recent_pings_json, conversation_phase=excluded.conversation_phase,
      communicative_need=excluded.communicative_need, updated_at=excluded.updated_at`)
      .run(userId, mood, patienceLevel, JSON.stringify(recentPings), conversationPhase, communicativeNeed, now);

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
    if (!isDirectQuestion && !isBrainstorming && !botSelfQuery && !userHasNoCuriosity && !simpleChat && !noTopic && !isDailyCheckIn && hasInformationGap && !["annoyed", "grumpy"].includes(mood)) {
      const assembledContext = {
        memories: memories.filter((item) => item.ownerId === undefined || item.ownerId === userId),
        metadata: { ownerId: userId, traceId, isSimpleChat: false, availableEvidenceIds: memories.flatMap((item) => item.id ? [item.id] : []) },
      };
      const curiosity = this.curiosity.proposeQuestion({ assembledContext, question: "Preferensi mana yang ingin kamu tetapkan?", knowledgeGap: "Preferensi belum spesifik", relevanceScore: 0.8, evidenceIds: [] , now });
      if (curiosity.accepted) curiosityPrompt = curiosity.proposal.question;
    }
    const mutedTopics = this.memoryRepository.listMutedTopics(userId);
    const activeMemories = memories.filter((item) => !mutedTopics.some((t) => isTopicFuzzyMatch(item?.content, t)));
    const isMemoryCheck = MEMORY_CHECK_INTENT.test(text);
    let memoryCheckSummary = null;
    if (isMemoryCheck) {
      const dbActiveMemories = this.memoryRepository.list(userId).slice(0, 5).map((m) => m.content);
      const completedGoals = this.goals.listGoals(userId, { status: "completed" }).slice(0, 5).map((g) => g.title);
      const activeGoals = this.goals.listGoals(userId, { status: "active" }).slice(0, 5).map((g) => g.title);
      const recentUserNotes = history.filter((e) => e?.role === "user" && typeof e.content === "string").slice(-4).map((e) => e.content.trim());
      const closedList = [...new Set([...mutedTopics, ...completedGoals])];
      const activeList = [...new Set([...dbActiveMemories, ...activeGoals])];
      memoryCheckSummary = `[FAKTA MEMORI TERVERIFIKASI]: Topik aktif: ${activeList.length ? activeList.join("; ") : "tidak ada"}. Topik selesai/dibisukan: ${closedList.length ? closedList.join("; ") : "tidak ada"}.${recentUserNotes.length ? ` Konteks pesan user terakhir: ${recentUserNotes.join(" | ")}.` : ""} Jawab jujur sesuai data ini. Jika topik sudah selesai/dibisukan, akui singkat dan tutup topik tanpa meminta detail ulang.`;
    }
    const closedTopicGuidance = muted.length ? `User baru menutup topik ${muted.join(", ")}. Iyakan santai tanpa mengulang topik. Jangan meminta penjelasan.` : null;
    const dailyCheckInGuidance = isDailyCheckIn
      ? "Tanggapi kabar atau aktivitas user sekarang secara langsung (misalnya baru sampai rumah, baru pulang, telat balas, atau sedang capek) dengan santai dan sesuai karakter Lucy. Jangan melompat ke topik proyek, risiko, atau pertanyaan acak."
      : null;
    const brainstormingGuidance = isBrainstorming
      ? "User meminta ide proyek. Langsung berikan 1–2 ide proyek konkret yang relevan dengan keahlian full-stack JavaScript/Node.js, otomasi/agen AI, atau aplikasi mobile secara ringkas. DILARANG membalikkan pertanyaan ke user."
      : null;
    const directAnswerGuidance = isDirectQuestion
      ? "User sedang bertanya dan menunggu jawaban langsung, BUKAN meminta ditanya balik. Kalimat pertama wajib langsung menjawab atau mengonfirmasi dengan tegas beserta penjelasan intinya. DILARANG mengulang pertanyaan user sebagai '...kan?', DILARANG menawarkan menu pilihan A/B, dan jangan membalik kepemilikan proyek."
      : null;
    const isGreeting = conversationPhase === "sapaan_ringan" && GREETING_PATTERN.test(text);
    let greetingStreak = 0;
    if (isGreeting) {
      greetingStreak = 1;
      for (let i = history.length - 1; i >= 0; i--) {
        const entry = history[i];
        if (entry?.role === "assistant") continue;
        if (entry?.role === "user" && typeof entry.content === "string" && GREETING_PATTERN.test(entry.content.trim())) {
          greetingStreak += 1;
        } else {
          break;
        }
      }
    }
    const isRepeatedGreeting = greetingStreak >= 2;
    const gapMinutes = row?.updated_at ? Math.round((now - row.updated_at) / 60_000) : null;
    const gapNote = gapMinutes !== null && gapMinutes >= 5 ? `, jeda ${gapMinutes} menit sejak chat terakhir` : "";
    const greetingGuidance = greetingStreak >= 3
      ? `Sapaan ke-${greetingStreak} berturut-turut: reaksi deadpan sangat singkat (maksimal 5–12 kata, misalnya komentar datar bahwa user cuma tes atau spam sapaan), wajib berbeda dari balasan sebelumnya. DILARANG menyinggung proyek.`
      : greetingStreak === 2
        ? "Sapaan ke-2 berturut-turut: reaksi heran atau menyindir halus (1 kalimat pendek) bahwa user baru saja menyapa barusan. DILARANG mengulang sapaan awal atau menyinggung proyek."
        : isGreeting
          ? `Sapaan pertama (mood Lucy: ${mood}${gapNote}): sapa singkat dan santai (1 kalimat). DILARANG menyinggung proyek atau menawarkan bantuan.`
          : null;
    const stance = isMemoryCheck ? "memory_check" : isRepeatedGreeting ? "repeated_greeting" : isBrainstorming ? "brainstorming_ide" : botSelfQuery ? "bot_self_query" : selectSafeStance({ message: text, mood, isDailyCheckIn });
    const botSelfGuidance = botSelfQuery
      ? "Pertanyaan ini ditujukan kepada Lucy. Jawab tentang pikiran atau pendapat Lucy secara langsung dari sudut pandang diri Lucy, bukan mewawancarai balik user dan bukan mengulang pertanyaan yang sama. " +
        (userHasNoCuriosity ? "User sudah menyatakan tidak punya rasa penasaran atau topik. Hormati itu dan jangan menanyakan rasa penasaran itu lagi. " : "Berikan jawaban singkat yang tulus dan natural. ") +
        (/penasaran/i.test(text) && activeMemories.length === 0 ? "Tidak ada topik aktif baru di memori. DILARANG mengungkit topik atau proyek yang sudah selesai/dibisukan. Tanyakan hal ringan yang benar-benar baru (misalnya aktivitas santai, musik/game, atau ide segar yang belum pernah dibahas)." : "")
      : null;
    const purgeMatch = text.match(SQL_PURGE_PATTERN);
    const sqlInspectMatch = SQL_INSPECT_PATTERN.test(text);
    let sqlIntent = null;
    if (purgeMatch && !TOPIC_MUTE.test(text)) {
      const rawKeyword = purgeMatch[1].replace(/\b(?:di\s+sql(?:\s+kamu)?|di\s+database|di\s+db|ya|dong|tolong)\b/gi, "").trim();
      if (rawKeyword.length >= 2) {
        sqlIntent = { action: "purge", keyword: rawKeyword };
      }
    } else if (sqlInspectMatch) {
      const selectMatch = text.match(/\b((?:SELECT|WITH)\b[\s\S]+)/i);
      sqlIntent = { action: "inspect", sqlQuery: selectMatch ? selectMatch[1].trim() : null };
    }
    return {
      mood, patienceLevel, stance, messageType, isDailyCheckIn, isMemoryCheck, memoryCheckSummary,
      conversationPhase, communicativeNeed, reactionSignal, isRepeatedGreeting, greetingStreak, sqlIntent,
      shouldAskFollowUp: (isDailyCheckIn || isBrainstorming || isDirectQuestion) ? false : Boolean(curiosityPrompt), activeGoal, curiosityPrompt, learnedRules, simpleChat,
      privateGuidance: memoryCheckSummary || brainstormingGuidance || directAnswerGuidance || botSelfGuidance || greetingGuidance || closedTopicGuidance || dailyCheckInGuidance || (mood === "grumpy" ? "Jawab tenang, tegas, dan seperlunya." : mood === "playful" ? "Jawab hangat dan sedikit jenaka bila cocok." : "Jawab hangat, alami, dan langsung ke inti."),
      mutedTopics,
      passiveTopicNote: (!isDailyCheckIn && !isBrainstorming && !isDirectQuestion && curiosityPrompt) ? `Jika relevan dengan topik user saat ini, kamu boleh menyinggung: ${curiosityPrompt}` : null,
      userEmotion: userEmotion.emotion, channel, traceId, historyLength: history.length, decisionId: null,
    };
  }


  recordTurnOutcome({ userId, userMessage, assistantReply, brainState, assembledContext = null, decision = null, thought = null, now = this.now() }) {
    if (brainState?.simpleChat) return null;
    try {
      const traceId = brainState?.traceId || randomUUID();
      const recordedDecision = decision || this.decisions.createDecision({ ownerId: userId, traceId, selectedOption: brainState?.stance || "respond_naturally",
        alternatives: ["respond_naturally", "ask_clarification"], expectedOutcome: { responseGenerated: true },
        messageType: brainState?.messageType || (isDailyCheckInMessage(userMessage) ? "daily_checkin" : "conversation") });
      const reactionSignal = brainState?.reactionSignal || "neutral";
      const outcome = this.outcomes.evaluateOutcome({ ownerId: userId, decisionId: recordedDecision.decision_id,
        observedOutcome: { responseGenerated: typeof assistantReply === "string" && assistantReply.length > 0, reactionSignal }, now });
      const trace = this.evaluation.recordTrace({ ownerId: userId, operationType: "cognitive_chat", assembledContext,
        decision: recordedDecision, outcome, responseText: assistantReply, tracePayload: { contextTraceId: traceId, thought: thought || null, conversationPhase: brainState?.conversationPhase || null }, now });
      const reflection = this.reflections.createReflection({ ownerId: userId, traceId: trace.trace_id,
        decisionId: recordedDecision.decision_id, outcomeId: outcome.outcome_id, findingSummary: `Turn evaluated as ${outcome.evaluation_status} (reaction: ${reactionSignal}).`,
        evidenceIds: [], now });
      const learningCandidate = this.learning.createCandidate({ ownerId: userId, outcomeId: outcome.outcome_id,
        proposedUpdate: { interactionOutcome: outcome.evaluation_status, stance: brainState?.stance || "respond_naturally", reactionSignal, approachScoreDelta: reactionSignal === "friction" ? -1 : reactionSignal === "positive" ? 1 : 0 }, now });
      return { decision: recordedDecision, outcome, trace, reflection, learningCandidate };
    } catch {
      return null;
    }
  }
}

export const brainOrchestrator = new BrainOrchestrator();