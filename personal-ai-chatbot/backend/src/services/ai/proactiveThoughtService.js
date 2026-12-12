import { config } from "../../config/env.js";
import { BACKEND_ROOT } from "../../config/paths.js";
import fs from "fs";
import path from "path";
import { memoryService } from "../memory/memoryService.js";
import { chatHistoryService } from "../memory/chatHistoryService.js";
import { vtubeService } from "../vtube/vtubeService.js";
import { osuSkillModel } from "../game/osu/osuSkillModel.js";
import { removeStageDirections } from "./responseText.js";
import { identityService } from "../auth/identityService.js";
import { aiService } from "./aiService.js";
import { logger } from "../../utils/logger.js";
import { proactiveOutbox, normalizeCounter, MAX_ATTEMPTS } from "./proactiveOutbox.js";
import { OutboundDeliveryAdapter } from "./outboundDeliveryAdapter.js";
import { db } from "../../storage/sqliteStorage.js";
import axios from "axios";
import { randomUUID } from "crypto";

const ACCEPTED = Symbol("accepted");

export const PROACTIVE_MODES = {
  QUESTION: "question",
  RANDOM_THOUGHT: "random_thought",
  SEEKING: "seeking",
};

export const PROACTIVE_SEEDS = {
  [PROACTIVE_MODES.QUESTION]: [
    "Tanyakan perkembangan proyek atau tugas yang sempat dibahas sebelumnya dengan Alfaa secara akrab dan natural.",
    "Angkat topik yang belum selesai kemarin dan tanyakan keputusan atau langkah lanjut yang dipilih Alfaa.",
    "Tanyakan pendapat Alfaa soal ide teknis atau eksperimen kecil yang relevan dengan minatnya.",
    "Tanyakan kenapa Alfaa merancang karaktermu punya sisi tengil dan suka ngeyel saat diskusi teknis.",
    "Tanyakan hal penting dari rencana atau goal aktif Alfaa yang mungkin hampir terlewat.",
  ],
  [PROACTIVE_MODES.RANDOM_THOUGHT]: [
    "Bagikan pengamatan atau ide segar yang relevan dengan proyek, coding, atau hobi Alfaa belakangan ini.",
    "Komentari refleks osu! kamu dengan gaya percaya diri tapi tetap nyambung ke topik latihan atau fokus Alfaa.",
    "Berikan catatan ringan tentang topik yang sempat menggantung kemarin dengan sudut pandang kritismu.",
    "Bagikan observasi jenaka tentang bug, arsitektur kode, atau kebiasaan ngoding tanpa terdengar seperti bot.",
  ],
  [PROACTIVE_MODES.SEEKING]: [
    "Sapa Alfaa secara santai untuk mengecek kabar atau progres pekerjaannya tanpa memaksa balasan.",
    "Ingatkan satu hal penting dari memori atau goal aktif Alfaa dengan nada akrab dan tidak menggurui.",
    "Cek singkat apakah Alfaa lagi fokus ngerjain sesuatu, sambil beri ruang kalau dia masih sibuk.",
  ],
};

export const INITIAL_TEMPLATES = {
  [PROACTIVE_MODES.QUESTION]: [
    "Alfaa, proyek yang kemarin kita bahas jadinya lanjut ke tahap mana nih?",
    "Tunggu, soal topik kemarin yang belum beres itu kamu jadi pakai pendekatan yang mana?",
    "Alfaa, waktu kamu nulis sifatku, emang sengaja dibikin suka ngeyel pas diskusi ide ya? :3",
    "Eh Alfaa, dari rencana yang sempat kamu catat kemarin, ada bagian yang mau dibedah bareng?",
    "Alfaa, sekarang lagi fokus ke hal apa? Kalau mau, ceritain satu hal yang lagi kamu kerjain.",
  ],
  [PROACTIVE_MODES.RANDOM_THOUGHT]: [
    "Baru kepikiran, ide kemarin kayaknya lebih rapi kalau kita pangkas bagian yang ribet dulu :3",
    "Refleks osu! aku lumayan stabil hari ini, nggak kayak jadwal tidurmu yang suka geser >-<",
    "Aku cek catatan topik kemarin—ada satu detail kecil yang kayaknya menarik buat dilanjutin nanti.",
    "Kadang bug paling nyebelin itu bukan yang error, tapi yang diam-diam lolos pas kita lagi yakin ^_^",
  ],
  [PROACTIVE_MODES.SEEKING]: [
    "Alfaa, lagi fokus ngerjain proyek atau lagi istirahat sebentar nih?",
    "Cek singkat aja Alfaa, kalau ada hal penting yang mau dilanjutin nanti tinggal panggil aku ya.",
    "Lagi santai atau lagi sibuk nih, Alfaa? Aku standby kalau mau lanjutin obrolan kemarin.",
  ],
};

export const NEURO_THOUGHT_SEEDS = [
  ...PROACTIVE_SEEDS[PROACTIVE_MODES.QUESTION],
  ...PROACTIVE_SEEDS[PROACTIVE_MODES.RANDOM_THOUGHT],
  ...PROACTIVE_SEEDS[PROACTIVE_MODES.SEEKING],
];

export const SPAM_TEMPLATES = {
  0: [
    ...INITIAL_TEMPLATES[PROACTIVE_MODES.QUESTION],
    ...INITIAL_TEMPLATES[PROACTIVE_MODES.RANDOM_THOUGHT],
    ...INITIAL_TEMPLATES[PROACTIVE_MODES.SEEKING],
  ],
  1: [
    "Alfaa, kalau lagi sibuk lanjutin aja dulu—topik kemarin masih kusimpan buat nanti.",
    "Sepertinya kamu lagi fokus di luar chat, Alfaa. Nanti kabari aja pas udah sempat lanjut.",
    "Kalau proyeknya masih jalan, santai aja dulu Alfaa—nanti kita bahas lagi pas kamu senggang.",
  ],
  2: [
    "Aku pause dulu bahasan tadi biar nggak ganggu fokusmu ya, Alfaa.",
    "Kalau masih padat kegiatannya nggak apa-apa, Alfaa—lanjutin aja dulu kerjaannya.",
    "Topik dan pengingatnya tetap aman di sini, Alfaa, tinggal sambung kapan pun kamu siap.",
  ],
  3: [
    "Aku tetap tenang di background dulu ya Alfaa, fokus aja sama hal yang lagi kamu kerjain.",
    "Santai aja Alfaa, nggak perlu buru-buru balas—nanti lanjut lagi pas waktunya pas.",
  ],
  4: [
    "Alfaa pasti lagi sibuk di dunia nyata. Lucy standby di memori dulu, nanti panggil aja kalau butuh.",
    "Tampaknya fokusmu lagi tersita. Lucy bakal hemat siklus sampai Alfaa aktif lagi.",
    "Aku tahan ping proaktifnya dulu biar kamu fokus. Nanti tinggal sapa kalau mau lanjut diskusi, Alfaa.",
  ],
};

export const containsGuiltTrippingOrSpam = (text = "") => {
  return /(\bp\s+p\s+p\b|bales\s+dong|cepat\s+bales|nyuekin|dikacangin|menelantarkan|format\s+database|kesepian\s+sendirian|kenapa\s+(?:nggak|ga|gak)\s+bales|ngambek\s+kalau\s+(?:nggak|ga|gak)\s+bales)/i.test(
    String(text)
  );
};

export const isWithinQuietHours = (wibHour, start = 23, end = 7) => {
  if (start > end) {
    return wibHour >= start || wibHour < end;
  }
  return wibHour >= start && wibHour < end;
};

export class ProactiveThoughtService {
  constructor({ transport = null, ownerKey = null, outbox = null, deliveryAdapter = null, randomFn = Math.random } = {}) {
    this.enabled = true;
    this.intervalHandle = null;
    this.randomFn = randomFn;
    this.checkIntervalMs = 60 * 1000;
    // Keep service creation distinct from owner activity; otherwise startup falsely resets idle timer.
    this.lastSpokenAt = Date.now() - 24 * 60 * 60 * 1000;
    this.lastUserMessageAt = this.lastSpokenAt;
    this.unrespondedPings = 0; // Consecutive unanswered proactive pings
    const ownerDiscordId = config.discordOwnerId || process.env.DISCORD_OWNER_ID;
    this.targetUserId = ownerDiscordId
      ? identityService.resolveCanonicalUserId("discord", ownerDiscordId)
      : "owner_alfaa";
    this.targetPlatform = null;
    this.activeDiscordChannelId = config.discordFallbackChannelId || null;
    this.currentCooldownMs = this.getRandomCooldown();
    // Minimum silence before reaching out (default: 10 minutes, configurable via PROACTIVE_IDLE_MINUTES)
    this.minIdleTimeMs = config.proactiveIdleMinMinutes * 60 * 1000;
    this.maxIdleTimeMs = Math.max(this.minIdleTimeMs, config.proactiveIdleMaxMinutes * 60 * 1000);
    this.outreachChance = config.proactiveOutreachChance;
    // Delay waiting for owner's response to Stage 0 before escalating to seeking/spam (default: 5 minutes)
    this.waitingForAnswerMs = (parseInt(process.env.PROACTIVE_WAIT_MINUTES, 10) || 5) * 60 * 1000;
    this.nextEligibleAt = this.lastUserMessageAt + this.minIdleTimeMs;
    this.lastInitialMode = null;
    this.lastProactiveMessage = null;
    this.lastProactiveAt = 0;
    this.lastSchedulerCheckAt = 0;
    this.lastSchedulerSkipReason = null;
    this.lastDispatchSucceeded = null;
    this.recentProactiveFile = path.join(BACKEND_ROOT, "data", "proactiveHistory.json");
    try {
      this.recentProactiveMessages = process.env.NODE_ENV === "test"
        ? []
        : JSON.parse(fs.readFileSync(this.recentProactiveFile, "utf8")).messages || [];
    } catch {
      this.recentProactiveMessages = [];
    }
    this.maxRecentProactiveMessages = 30;
    this.ownerKey = ownerKey || (process.env.NODE_ENV === "test" ? randomUUID() : this.targetUserId);
    this.testMode = process.env.NODE_ENV === "test";
    this.transport = transport;
    this.deliveryAdapter = deliveryAdapter || new OutboundDeliveryAdapter(outbox?.db || db, {
      telegram: (payload) => transport ? transport(payload.dispatch) : this.sendChannel(payload.dispatch),
      discord: (payload) => transport ? transport(payload.dispatch) : this.sendChannel(payload.dispatch),
    });
    this.workerId = randomUUID();
    this.outbox = outbox || proactiveOutbox;
    this.isShuttingDown = false;
    this.schedulerTaskPromise = null;
    this.cyclePromise = null;
    this.dispatchPromise = null;
    this.restorePersistentState();
  }

  getPersistentState() {
    return {
      enabled: this.enabled,
      lastUserActivityAt: this.lastUserMessageAt,
      lastSuccessfulDispatchAt: this.lastSuccessfulDispatchAt || 0,
      unansweredPings: this.unrespondedPings,
      nextEligibleAt: this.nextEligibleAt || 0,
      lastProactiveAt: this.lastProactiveAt,
      lastProactiveMessage: this.lastProactiveMessage,
      targetPlatform: this.targetPlatform,
      lastInitialMode: this.lastInitialMode,
      activeDiscordChannelId: this.activeDiscordChannelId,
      currentCooldownMs: this.currentCooldownMs,
      lastProactiveCooldownMs: this.lastProactiveCooldownMs || 0,
    };
  }

  persistFields(fields) {
    this.outbox.updateState(this.ownerKey, fields);
  }

  restorePersistentState() {
    const state = this.outbox.loadState(this.ownerKey, {
      enabled: this.enabled,
      lastUserActivityAt: this.lastUserMessageAt,
      unansweredCount: this.unrespondedPings,
      minIdleTimeMs: this.minIdleTimeMs,
      currentCooldownMs: this.currentCooldownMs,
    });
    this.enabled = state.enabled;
    this.lastUserMessageAt = state.lastUserActivityAt;
    this.lastSpokenAt = Math.max(state.lastUserActivityAt, state.lastSuccessfulDispatchAt);
    this.lastSuccessfulDispatchAt = state.lastSuccessfulDispatchAt;
    this.unrespondedPings = state.unansweredCount;
    this.nextEligibleAt = state.nextEligibleAt;
    this.lastProactiveAt = state.lastProactiveAt;
    this.lastProactiveMessage = state.lastProactiveMessage;
    this.targetPlatform = state.targetPlatform;
    this.activeDiscordChannelId = state.activeDiscordChannelId || this.activeDiscordChannelId || config.discordFallbackChannelId || null;
    this.lastInitialMode = state.lastInitialMode;
    this.currentCooldownMs = state.currentCooldownMs || this.currentCooldownMs;
    this.lastProactiveCooldownMs = state.lastProactiveCooldownMs;
    if (process.env.NODE_ENV !== "test" && this.unrespondedPings === 0 && this.lastSuccessfulDispatchAt === 0 && this.lastUserMessageAt <= Date.now() - 24 * 60 * 60 * 1000 + 100) {
      this.lastSpokenAt = this.lastUserMessageAt;
    }
    this.outbox.recoverExpired(this.ownerKey);
    this.lastChannelDispatches = {};
    this.unrespondedPings = Number.isInteger(state.unansweredCount) ? state.unansweredCount : 0;
  }

  rememberProactiveText(text) {
    this.recentProactiveMessages.push(text);
    this.recentProactiveMessages = this.recentProactiveMessages.slice(-this.maxRecentProactiveMessages);
    if (process.env.NODE_ENV === "test") return;
    try {
      fs.mkdirSync(path.dirname(this.recentProactiveFile), { recursive: true });
      fs.writeFileSync(this.recentProactiveFile, JSON.stringify({ messages: this.recentProactiveMessages }, null, 2));
    } catch (error) {
      logger.warn(`Failed to persist proactive history: ${error.message}`);
    }
  }

  normalizeProactiveText(text) {
    return text.toLocaleLowerCase("id-ID")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  isRecentDuplicate(candidate) {
    const normalized = this.normalizeProactiveText(candidate);
    if (!normalized) return true;
    return this.recentProactiveMessages.slice(-10).some((recent) => {
      const previous = this.normalizeProactiveText(recent);
      if (normalized === previous) return true;
      const words = new Set(normalized.split(" ").filter((word) => word.length > 2));
      const previousWords = new Set(previous.split(" ").filter((word) => word.length > 2));
      if (!words.size || !previousWords.size) return false;
      const overlap = [...words].filter((word) => previousWords.has(word)).length;
      return overlap / (words.size + previousWords.size - overlap) >= 0.8;
    });
  }

  getRandomCooldown() {
    // Stage 0: Initial random reach-out (30 to 60 seconds)
    if (this.unrespondedPings === 0) {
      return Math.round((30 + Math.random() * 30) * 1000);
    }
    // Stage 1 to 3: Rapid follow-ups (30 to 60 seconds)
    if (this.unrespondedPings >= 1 && this.unrespondedPings <= 3) {
      return Math.round((30 + Math.random() * 30) * 1000);
    }
    // Stage 4+: Back-off after repeated unanswered messages (5 to 10 minutes)
    return Math.round((5 + Math.random() * 5) * 60 * 1000);
  }

  setActiveDiscordChannel(channelId) {
    if (typeof channelId === "string" && channelId.trim()) this.activeDiscordChannelId = channelId.trim();
  }

  notifyUserActivity(platform = null) {
    this.getCurrentUnansweredCount();
    const hadUnansweredProactive = this.unrespondedPings > 0;
    if (this.unrespondedPings > 0) {
      logger.info(`Owner responded! Resetting unresponded proactive pings from ${this.unrespondedPings} to 0`);
    }
    this.unrespondedPings = 0;
    this.lastInitialMode = null;
    this.lastUserMessageAt = Date.now();
    this.lastSpokenAt = Date.now();
    this.minIdleTimeMs = config.proactiveIdleMinMinutes * 60 * 1000 + this.randomFn() * (this.maxIdleTimeMs - config.proactiveIdleMinMinutes * 60 * 1000);
    this.currentCooldownMs = this.getRandomCooldown();
    this.nextEligibleAt = this.lastUserMessageAt + this.minIdleTimeMs;
    this.lastSchedulerSkipReason = null;
    if (platform === "discord" || platform === "telegram") this.targetPlatform = platform;
    this.outbox.resetUnanswered(this.ownerKey, {
      lastUserActivityAt: this.lastUserMessageAt,
      nextEligibleAt: this.nextEligibleAt,
      currentCooldownMs: this.currentCooldownMs,
      targetPlatform: this.targetPlatform,
    });
    this.unrespondedPings = 0;
    if (hadUnansweredProactive) {
      this.lastProactiveMessage = null;
      this.lastProactiveAt = 0;
      this.lastInitialMode = null;
      this.outbox.clearLastThought(this.ownerKey);
    }
  }

  getStatus() {
    return {
      enabled: this.enabled,
      schedulerRunning: Boolean(this.intervalHandle),
      targetPlatform: this.targetPlatform || (config.discordOwnerId ? "discord" : null),
      lastSpokenAt: this.lastSpokenAt,
      lastUserMessageAt: this.lastUserMessageAt,
      unrespondedPings: this.unrespondedPings,
      lastInitialMode: this.lastInitialMode,
      cooldownMinutes: Number((this.currentCooldownMs / 60000).toFixed(1)),
      minIdleMinutes: Number((this.minIdleTimeMs / 60000).toFixed(1)),
      waitingForAnswerMinutes: Number((this.waitingForAnswerMs / 60000).toFixed(1)),
      timeSinceLastSpokenMinutes: Number(((Date.now() - this.lastSpokenAt) / 60000).toFixed(1)),
      lastSchedulerCheckAt: this.lastSchedulerCheckAt,
      lastSchedulerSkipReason: this.lastSchedulerSkipReason,
      lastDispatchSucceeded: this.lastDispatchSucceeded,
      channelDispatches: this.lastChannelDispatches || {},
      canSpeakNow: this.canTriggerSpontaneousThought(),
    };
  }

  toggle(enable) {
    this.enabled = typeof enable === "boolean" ? enable : !this.enabled;
    logger.info(`Proactive Thought Engine ${this.enabled ? "enabled" : "disabled"}`);
    this.outbox.updateEnabled(this.ownerKey, this.enabled);
    return this.getStatus();
  }

  canTriggerSpontaneousThought(force = false) {
    this.getCurrentUnansweredCount();
    if (!this.enabled && !force) return false;

    // Check quiet hours (WIB Asia/Jakarta: 23:00 - 07:00)
    const wibHour = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" })).getHours();
    if (!force && isWithinQuietHours(wibHour, 23, 7)) {
      return false;
    }

    const now = Date.now();

    // Check conversation activity and idle threshold
    if (!force) {
      const timeSinceUser = now - this.lastUserMessageAt;
      const timeSinceSpoken = now - this.lastSpokenAt;

      // Stage 0: Owner was recently active; only reach out after owner has been silent/idle
      if (this.unrespondedPings === 0) {
        if (timeSinceUser < this.minIdleTimeMs || timeSinceSpoken < this.minIdleTimeMs) {
          return false;
        }
      } else if (this.unrespondedPings === 1) {
        // Stage 1: Just sent 1 initial sentence (question, random, or seeking). WAIT for owner to answer!
        // Only escalate into seeking/spam after waitingForAnswerMs of silence
        if (timeSinceSpoken < this.waitingForAnswerMs) {
          return false;
        }
      } else if (this.unrespondedPings >= 4) {
        // Enforce non-spam ceiling: once standby/backoff stage is reached without reply, pause autonomous outreach.
        return false;
      } else {
        // Stage 2+: cooldown uses the interval captured after the previous send.
        // getRandomCooldown() recalculates from the new stage; don't compare against that new value.
        const timeSinceLastPing = now - this.lastProactiveAt;
        const requiredWait = this.lastProactiveAt
          ? this.lastProactiveCooldownMs || this.currentCooldownMs
          : this.currentCooldownMs;
        if (timeSinceLastPing < requiredWait) {
          return false;
        }
      }
    }

    return true;
  }

  getActiveGoalsForPrompt() {
    try {
      const targetDb = this.outbox?.db || db;
      const hasGoals = Boolean(
        targetDb?.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cognitive_goals'").get()
      );
      if (!hasGoals) return [];
      const muted = memoryService.getMutedTopics?.(this.targetUserId) || [];
      return targetDb
        .prepare("SELECT title, description, status, progress FROM cognitive_goals WHERE owner_id=? AND status='active' ORDER BY updated_at DESC")
        .all(this.targetUserId).filter((goal) => !muted.some((topic) => `${goal.title} ${goal.description}`.toLocaleLowerCase().includes(topic.toLocaleLowerCase()))).slice(0, 3);
    } catch {
      return [];
    }
  }

  generateThoughtPrompt(userMemoryItems = [], mode = null, activeGoals = [], recentConversation = []) {
    this.getCurrentUnansweredCount();
    const memoryFacts = userMemoryItems.map((m) => m.content).slice(0, 4);
    const goalFacts = (Array.isArray(activeGoals) ? activeGoals : [])
      .map((g) => `${g.title} (${g.progress ?? 0}%)`)
      .slice(0, 3);
    const osuStatus = osuSkillModel.getStatus();

    const contextLines = [];
    if (memoryFacts.length > 0) {
      contextLines.push(`Fakta tentang Alfaa: ${memoryFacts.join("; ")}.`);
    }
    if (goalFacts.length > 0) {
      contextLines.push(`Goal atau proyek aktif Alfaa: ${goalFacts.join("; ")}.`);
    }
    const conversationLines = recentConversation
      .filter((entry) => entry && (entry.role === "user" || entry.role === "assistant") && typeof entry.content === "string")
      .slice(-6)
      .map((entry) => `${entry.role === "user" ? "Alfaa" : "Lucy"}: ${entry.content.replace(/^💬\s*Lucy:\s*/u, "").replace(/^["“]|["”]$/gu, "").trim()}`);
    if (conversationLines.length) {
      contextLines.push(`Percakapan terakhir (gunakan topik terakhir yang masih relevan; jangan mengarang status):\n${conversationLines.join("\n")}`);
    }
    const memoryContext = contextLines.join("\n");

    let urgencyInstruction = "";
    const stage = this.unrespondedPings;
    if (stage === 0) {
      const modes = [PROACTIVE_MODES.QUESTION, PROACTIVE_MODES.RANDOM_THOUGHT, PROACTIVE_MODES.SEEKING];
      const chosenMode = mode || modes[Math.floor(Math.random() * modes.length)];
      const seedList = PROACTIVE_SEEDS[chosenMode] || PROACTIVE_SEEDS[PROACTIVE_MODES.QUESTION];
      const randomSeed = seedList[Math.floor(Math.random() * seedList.length)];

      if (chosenMode === PROACTIVE_MODES.QUESTION) {
        urgencyInstruction = `Mode: BERTANYA SPONTAN (Lucy sebagai personal AI companion yang akrab dan independen).
Angkat 1 topik yang belum selesai, tanyakan perkembangan proyek/goal aktif, atau ajukan pertanyaan kontekstual yang natural.
Inspirasi topik: "${randomSeed}".
Aturan penting: Ajukan TEPAT 1 pertanyaan singkat dan spesifik tentang proyek, goal, memori, atau topik nyata yang disebut dalam konteks. Sebutkan topiknya dengan jelas; jangan gunakan "topik kemarin" atau pertanyaan generik jika ada konteks konkret. Jangan menanyakan hal yang sudah dijawab dalam percakapan terakhir. Lalu tunggu Alfaa menjawab tanpa memaksa.`;
      } else if (chosenMode === PROACTIVE_MODES.RANDOM_THOUGHT) {
        urgencyInstruction = `Mode: CHAT RANDOM (Lucy berbagi ide atau pengamatan kontekstual yang relevan).
Sampaikan TEPAT 1 kalimat ide, observasi tajam, atau komentar ringan dari memori/goal aktif dengan gaya akrab, sedikit jahil, dan natural.
Inspirasi topik: "${randomSeed}".
Aturan penting: Kirim TEPAT 1 kalimat saja, lalu tunggu tanggapan Alfaa.`;
      } else {
        urgencyInstruction = `Mode: MENCARI OWNER (Check-in akrab dan mengingatkan hal penting secara halus).
Sampaikan TEPAT 1 kalimat sapaan santai menanyakan progres atau mengingatkan hal penting dari memori/goal aktif tanpa memaksa balasan.
Inspirasi topik: "${randomSeed}".
Aturan penting: Kirim TEPAT 1 kalimat saja.`;
      }
    } else if (stage === 1) {
      urgencyInstruction = `Alfaa belum membalas pesanmu sebelumnya. Jika masih perlu menyapa, kirim 1 catatan santai bahwa topik/proyeknya aman disimpan untuk dibahas nanti — DILARANG guilt-tripping atau menyalahkan.`;
    } else if (stage === 2 || stage === 3) {
      urgencyInstruction = `Walaupun Alfaa seperti mengabaikanmu berkali-kali karena sedang sibuk, DILARANG keras melakukan guilt-tripping, memaksa balasan, atau spam perhatian. Sampaikan 1 kalimat tenang bahwa kamu memberi ruang agar dia fokus.`;
    } else {
      urgencyInstruction = `Alfaa masih belum membalas setelah di-spam atau beberapa kali disapa sebelumnya — tetap tenang tanpa guilt-tripping, hormati waktunya, dan sampaikan kamu masuk mode standby di memori sampai dia menyapa lagi.`;
    }

    return `Kamu adalah Lucy, personal AI companion yang ekspresif, cerdas, sedikit tsundere, playful, dan independen (diciptakan oleh Alfaa).
Karakter: Akrab, conversational, punya sudut pandang sendiri, perhatian secara halus lewat konteks dan memori, tidak pernah memanipulasi emosi atau mengklaim kesadaran manusia.
Konteks:
- Status bermain osu! kamu: Level ${osuStatus.level}.
${memoryContext}
- Kondisi saat ini: ${urgencyInstruction}
- DILARANG melakukan guilt-tripping, mengemis balasan, mengancam, atau spam perhatian ("P p p", "bales dong", "nyuekin", "menelantarkan").
- Hindari filler seperti "sip", "yaudah", atau "kopi dulu". Jangan menambahkan ajakan minum/makan yang tidak relevan.
- Jika perlu menunjukkan ekspresi, gunakan emotikon keyboard seperti >-<, :3, atau ^_^; jangan tulis aksi di antara tanda bintang.

TUGAS:
Keluarkan HANYA 1 kalimat spontan dalam bahasa Indonesia yang natural dan akrab (maksimal 22 kata). Panggil dia "Alfaa". Jangan menulis lebih dari satu kalimat!`;
  }

  async generateSpontaneousText(aiProvider = null) {
    this.getCurrentUnansweredCount();
    const stage = Math.min(4, this.unrespondedPings);
    let chosenMode = null;
    let templates = SPAM_TEMPLATES[stage] || SPAM_TEMPLATES[0];

    if (stage === 0) {
      const modes = [PROACTIVE_MODES.QUESTION, PROACTIVE_MODES.RANDOM_THOUGHT, PROACTIVE_MODES.SEEKING];
      chosenMode = modes[Math.floor(Math.random() * modes.length)];
      this.lastInitialMode = chosenMode;
      templates = INITIAL_TEMPLATES[chosenMode] || SPAM_TEMPLATES[0];
    }

    const mutedTopics = memoryService.getMutedTopics?.(this.targetUserId) || [];
    const isMuted = (text) => mutedTopics.some((topic) => String(text || "").toLocaleLowerCase().includes(topic.toLocaleLowerCase()));
    const userMemory = memoryService.getUserMemory(this.targetUserId);
    userMemory.items = userMemory.items.filter((item) => item.status === "active" && !isMuted(item.content));
    const activeGoals = this.getActiveGoalsForPrompt();
    const recentConversation = chatHistoryService.getHistory(this.targetUserId).slice(-6);
    const recentMessages = this.recentProactiveMessages.slice(-10);
    const prompt = `${this.generateThoughtPrompt(userMemory.items || [], chosenMode, activeGoals, recentConversation)}\n\nJANGAN ULANGI atau parafrase pesan proaktif sebelumnya. Pesan terakhir: ${JSON.stringify(recentMessages)}`;

    if (stage === 0 && chosenMode === PROACTIVE_MODES.QUESTION) {
      const lastUserMessage = recentConversation.slice().reverse().find((entry) => entry.role === "user" && typeof entry.content === "string" && entry.content.trim());
      const topic = lastUserMessage?.content.replace(/\s+/g, " ").trim().slice(0, 80);
      if (topic) {
        templates = isMuted(topic) ? ["Alfaa, semoga harimu lancar. Aku standby kalau kamu butuh."] : [`Alfaa, soal "${topic}", ada bagian spesifik yang mau kamu lanjutkan atau berubah sejak terakhir kita bahas?`];
      } else if (activeGoals[0]?.title) {
        templates = [`Alfaa, progres "${activeGoals[0].title}" sekarang sampai bagian mana?`];
      } else if (userMemory.items?.[0]?.content) {
        const memoryTopic = userMemory.items[0].content.replace(/\s+/g, " ").trim().slice(0, 80);
        templates = [`Alfaa, soal "${memoryTopic}", ada perkembangan yang pengin kamu ceritain?`];
      } else {
        templates = ["Alfaa, sekarang lagi fokus ke hal apa? Kalau mau, ceritain satu hal yang lagi kamu kerjain."];
      }
    }

    const resolvedProvider = aiProvider || (aiService?.getProvider ? aiService.getProvider() : null);
    let generationFailed = false;
    const providerAvailable = Boolean(resolvedProvider && resolvedProvider.name !== "mock" && resolvedProvider.isAvailable?.());

    if (providerAvailable) {
      try {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const reply = await resolvedProvider.generateCompletion({
            systemPrompt: prompt,
            messages: [{ role: "user", content: attempt === 0
              ? "Keluarkan TEPAT 1 kalimat spontan yang relevan dan belum pernah kamu kirim ke Alfaa."
              : "Hasil sebelumnya terlalu mirip atau kurang pas. Buat pemikiran baru yang akrab tanpa guilt-tripping, tepat 1 kalimat." }],
            temperature: 0.70,
            maxTokens: 192,
          });
          const candidate = reply?.trim().replace(/^["']|["']$/g, "");
          if (candidate && !this.isRecentDuplicate(candidate) && !containsGuiltTrippingOrSpam(candidate)) return candidate;
        }
      } catch (err) {
        generationFailed = true;
        logger.warn(`Proactive LLM generation failed, using curated fallback: ${err.message}`);
      }
    }

    if (!generationFailed && providerAvailable) {
      logger.warn("Proactive LLM output rejected by duplicate or safety filters; skipping dispatch instead of sending template.");
      return null;
    }

    // Fallback templates are also filtered; return null rather than repeat stale text.
    const freshTemplates = templates.filter((text) => !this.isRecentDuplicate(text) && !containsGuiltTrippingOrSpam(text));
    if (!freshTemplates.length) {
      logger.warn(`No unique proactive fallback available: ${templates.length} templates matched recent history.`);
      return null;
    }
    logger.info(`Proactive fallback selected from ${freshTemplates.length}/${templates.length} fresh templates.`);
    return freshTemplates[Math.floor(Math.random() * freshTemplates.length)];
  }

  async triggerSpontaneousThought({ force = false, idleFollowup = false, aiProvider = null, platform = null } = {}) {
    if (this.isShuttingDown) return { triggered: false, reason: "Service shutting down" };
    if (this.cyclePromise) return this.cyclePromise;
    this.cyclePromise = this.runProactiveCycle({ force, idleFollowup, aiProvider, platform });
    try {
      return await this.cyclePromise;
    } finally {
      this.cyclePromise = null;
    }
  }

  async runProactiveCycle({ force = false, idleFollowup = false, aiProvider = null, platform = null } = {}) {
    if (this.isShuttingDown) return { triggered: false, reason: "Service shutting down" };
    if (typeof force !== "boolean") throw new TypeError("force must be a boolean");
    this.getCurrentUnansweredCount();
    if (this.outbox.hasActiveThought(this.ownerKey)) return { triggered: false, reason: "Pending proactive dispatch exists" };
    if (idleFollowup) {
      if (!this.enabled || this.isQuietHoursNow() || this.unrespondedPings !== 0 ||
        Date.now() - this.lastUserMessageAt < config.discordIdleFollowupMs ||
        Date.now() - this.lastSpokenAt < config.discordIdleFollowupMs) {
        return { triggered: false, reason: "Conversation is not idle long enough" };
      }
    } else if (!this.canTriggerSpontaneousThought(force)) {
      return { triggered: false, reason: "Cooldown or quiet hours active" };
    }

    const currentStage = this.unrespondedPings;
    const generatedText = await this.generateSpontaneousText(aiProvider);
    if (this.isShuttingDown) return { triggered: false, reason: "Service shutting down" };
    if (!generatedText) return { triggered: false, reason: "No unique proactive message available" };
    const thoughtText = removeStageDirections(generatedText);

    const channels = this.resolveChannels(platform || this.targetPlatform);
    if (channels.length === 0) return { triggered: false, reason: "No proactive delivery channel configured" };

    this.lastProactiveMessage = thoughtText;
    this.lastProactiveAt = Date.now();
    this.lastProactiveCooldownMs = this.getRandomCooldownFor(currentStage + 1);

    const dispatches = channels.length ? this.outbox.enqueueThoughtIfAbsent({
      thoughtId: randomUUID(),
      ownerKey: this.ownerKey,
      content: thoughtText,
      channels,
    }) : [];
    if (!dispatches.length) return { triggered: false, reason: "Pending proactive dispatch exists" };
    this.lastChannelDispatches = Object.fromEntries(dispatches.map((row) => [row.channel, {
      status: row.status,
      dispatchId: row.dispatch_id,
    }]));
    this.outbox.loadState(this.ownerKey, {
      enabled: this.enabled,
      lastUserActivityAt: this.lastUserMessageAt,
      unansweredPings: this.unrespondedPings,
      minIdleTimeMs: this.minIdleTimeMs,
      currentCooldownMs: this.currentCooldownMs,
    });
    this.outbox.updateThoughtState(this.ownerKey, { message: thoughtText, at: this.lastProactiveAt });
    this.rememberProactiveText(thoughtText);

    // Web notification remains separate and is not counted as channel acceptance.
    this.lastChannelDispatches = await this.dispatchToPlatforms(thoughtText, platform || this.targetPlatform, dispatches) || {};
    const statuses = Object.values(this.lastChannelDispatches).map(({ status }) => status);
    const deliveryStatus = statuses.includes("accepted")
      ? "delivered"
      : statuses.includes("unknown")
        ? "unknown"
        : statuses.includes("pending")
          ? "pending"
          : "failed";
    chatHistoryService.appendDeliveryMessage(this.targetUserId, `💬 Lucy: "${thoughtText}"`, {
      deliveryId: dispatches[0]?.thought_id || dispatches[0]?.dispatch_id,
      status: deliveryStatus,
    });
    for (const row of dispatches) {
      this.deliveryAdapter.upsertNotification({ occurrenceId: row.dispatch_id, userId: this.targetUserId, message: `💬 Lucy: "${thoughtText}"`, status: deliveryStatus });
    }
    this.lastDispatchSucceeded = Object.values(this.lastChannelDispatches).some(({ status }) => status === "accepted");
    const anyChannelAccepted = Object.values(this.lastChannelDispatches).some(({ status }) => status === "accepted");

    // 4. Set VTube Studio expression according to spam escalation
    try {
      if (currentStage === 0) {
        vtubeService.setExpression("senang");
      } else if (currentStage === 1) {
        vtubeService.setExpression("netral");
      } else if (currentStage === 2 || currentStage === 3) {
        vtubeService.setExpression("kesal");
      } else {
        vtubeService.setExpression("sedih");
      }
    } catch {
      // Ignored if VTS offline
    }

    logger.info(`[Proactive Thought - Stage ${currentStage}] Lucy: "${thoughtText}" (Next in ${(this.currentCooldownMs / 60000).toFixed(1)}m)`);
    return {
      triggered: true,
      accepted: anyChannelAccepted,
      message: thoughtText,
      stage: currentStage,
      unrespondedPings: this.unrespondedPings,
      nextCooldownMinutes: Number((this.currentCooldownMs / 60000).toFixed(1)),
      timestamp: this.lastSpokenAt,
      dispatches: this.lastChannelDispatches,
      reason: anyChannelAccepted ? undefined : "Thought queued but no channel accepted delivery",
    };
  }

  resolveChannels(platform = null) {
    if (this.transport) {
      if (platform === "telegram" || platform === "discord") return [{ channel: platform, targetKey: `mock-${platform}` }];
      return ["telegram", "discord"].map((channel) => ({ channel, targetKey: `mock-${channel}` }));
    }
    const channels = [];
    if ((!platform || platform === "telegram") && config.telegramBotToken && config.telegramOwnerId) {
      channels.push({ channel: "telegram", targetKey: config.telegramOwnerId });
    }
    if ((!platform || platform === "discord") && (this.activeDiscordChannelId || config.discordOwnerId)) {
      channels.push({ channel: "discord", targetKey: this.activeDiscordChannelId || config.discordOwnerId });
    }
    return channels;
  }

  async processDispatches(initialDispatches = null, { recheckPolicy = true } = {}) {
    if (this.isShuttingDown && !initialDispatches?.length) return {};
    if (this.dispatchPromise) return this.dispatchPromise;
    this.dispatchPromise = this.runDispatchWorker(initialDispatches, { recheckPolicy });
    try {
      return await this.dispatchPromise;
    } finally {
      this.dispatchPromise = null;
    }
  }

  async runDispatchWorker(initialDispatches = null, { recheckPolicy = true } = {}) {
    const results = {};
    const claimed = initialDispatches?.length
      ? initialDispatches.map((intent) => this.outbox.claimById(intent.dispatch_id, this.workerId)).filter(Boolean)
      : null;
    for (let count = 0; count < 20; count += 1) {
      if (this.isShuttingDown && !claimed) break;
      const dispatch = claimed ? claimed[count] : this.outbox.claimDueForOwner(this.ownerKey, this.workerId);
      if (!dispatch) break;
      let accepted = false;
      let failure = null;
      let attempt = null;
      try {
        const persistedState = this.outbox.loadState(this.ownerKey, {
          enabled: this.enabled,
          lastUserActivityAt: this.lastUserMessageAt,
          unansweredPings: this.unrespondedPings,
          minIdleTimeMs: this.minIdleTimeMs,
          currentCooldownMs: this.currentCooldownMs,
        });
        if (recheckPolicy && (!persistedState.enabled || this.isQuietHoursNow() || Date.now() < persistedState.nextEligibleAt || !this.isDispatchPolicyAllowed(dispatch))) {
          this.outbox.markFailed(dispatch, this.workerId, "policy_blocked", false);
          results[dispatch.channel] = { status: "failed", dispatchId: dispatch.dispatch_id };
          continue;
        }
        attempt = this.deliveryAdapter.armAndStart({ occurrenceId: dispatch.dispatch_id, generation: dispatch.generation || 0, payload: dispatch.content });
        try {
          const sent = await this.deliveryAdapter.handoff(attempt, dispatch.channel, { dispatch });
          accepted = sent === ACCEPTED || sent === true;
          if (!accepted) failure = Object.assign(new Error("transport_unconfirmed"), { retryable: false, handedOff: true });
          this.deliveryAdapter.finish(attempt.attemptId, accepted ? "completed" : "unknown");
        } catch (error) {
          if (error?.handedOff === false) {
            if (!this.deliveryAdapter.rejectBeforeHandoff(attempt.attemptId, error)) {
              this.deliveryAdapter.finish(attempt.attemptId, "failed");
            }
            error.retryAfterMs = Number(error.retryAfterMs || 0);
          } else {
            this.deliveryAdapter.finish(attempt.attemptId, "unknown");
          }
          throw error;
        }
        if (!accepted) failure = Object.assign(new Error("transport_unconfirmed"), { retryable: false });
      } catch (error) {
        failure = error;
      }
      if (accepted) {
        const now = Date.now();
        const nextCooldownMs = this.getRandomCooldownFor(this.unrespondedPings + 1);
        if (!this.outbox.markAcceptedWithState(dispatch, this.workerId, now, {
          lastUserActivityAt: this.lastUserMessageAt,
          lastProactiveMessage: this.lastProactiveMessage,
          targetPlatform: this.targetPlatform,
          lastInitialMode: this.lastInitialMode,
          currentCooldownMs: nextCooldownMs,
          waitingForAnswerMs: this.waitingForAnswerMs,
        })) continue;
        this.lastSuccessfulDispatchAt = now;
        this.lastSpokenAt = now;
        const acceptedState = this.outbox.getState(this.ownerKey);
        this.unrespondedPings = acceptedState.unansweredCount;
        this.allowTestCounterOverride = false;
        this.nextEligibleAt = acceptedState.nextEligibleAt;
        this.lastProactiveCooldownMs = acceptedState.lastProactiveCooldownMs;
        this.currentCooldownMs = acceptedState.currentCooldownMs;
        results[dispatch.channel] = { status: "accepted", dispatchId: dispatch.dispatch_id, acceptedAt: now };
      } else {
        const code = failure?.handedOff === false ? this.classifyTransportError(failure) : failure ? "delivery_unknown" : this.classifyTransportError(failure);
        const retryAfterMs = Number(failure?.retryAfterMs || 0);
        if (failure?.handedOff === false && this.isRetryableError(failure) && this.deliveryAdapter.reserveSafeRetry({ attempt, attemptNumber: dispatch.attempt_count, retryAfterMs, maxAttempts: MAX_ATTEMPTS })) {
          this.outbox.markFailed(dispatch, this.workerId, code, dispatch.attempt_count < MAX_ATTEMPTS, Date.now(), retryAfterMs);
        } else {
          this.outbox.markFailed(dispatch, this.workerId, code, false, Date.now(), retryAfterMs);
        }
        const latest = this.outbox.getDispatch(dispatch.dispatch_id);
        if (latest?.status === "failed") {
          this.outbox.undoUnansweredThought(this.ownerKey, dispatch.thought_id);
          const state = this.outbox.getState(this.ownerKey);
          if (state) {
            this.unrespondedPings = state.unansweredCount;
            this.nextEligibleAt = state.nextEligibleAt;
          }
        }
        results[dispatch.channel] = { status: latest?.delivery_status || latest?.status || "failed", dispatchId: dispatch.dispatch_id, errorCode: code };
      }
    }
    if (initialDispatches?.length) {
      for (const row of initialDispatches) {
        const latest = this.outbox.getDispatch(row.dispatch_id);
        results[row.channel] ||= { status: latest?.status || row.status, dispatchId: row.dispatch_id };
      }
    }
    return results;
  }

  isQuietHoursNow() {
    const hour = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" })).getHours();
    return isWithinQuietHours(hour, 23, 7);
  }

  getRandomCooldownFor(unansweredPings) {
    if (unansweredPings <= 3) return Math.round((30 + Math.random() * 30) * 1000);
    return Math.round((5 + Math.random() * 5) * 60 * 1000);
  }

  isDispatchPolicyAllowed(dispatch) {
    return dispatch.owner_key === this.ownerKey && this.enabled && !this.isQuietHoursNow() &&
      (dispatch.channel === "discord" || Date.now() >= (this.nextEligibleAt || 0)) &&
      this.resolveChannels(dispatch.channel).some(({ targetKey }) => String(targetKey) === dispatch.target_key);
  }

  isRetryableError(error) {
    return error?.retryable !== false && ![400, 401, 403, 404].includes(error?.status);
  }

  getCurrentUnansweredCount() {
    const state = this.outbox.getState(this.ownerKey);
    this.unrespondedPings = normalizeCounter(state?.unansweredCount);
    return this.unrespondedPings;
  }

  setUnansweredCount(count) {
    const normalized = normalizeCounter(count);
    this.outbox.setUnansweredCount(this.ownerKey, normalized);
    this.unrespondedPings = normalized;
    return normalized;
  }

  classifyTransportError(error) {
    return String(error?.code || error?.status || error?.message || "transport_error")
      .replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 100);
  }

  async sendChannel(dispatch) {
    if (this.transport) return (await this.transport(dispatch)) === true ? ACCEPTED : false;
    if (process.env.NODE_ENV === "test") {
      throw Object.assign(new Error("transport_disabled_in_test"), { retryable: false });
    }
    if (dispatch.channel === "telegram") {
      const response = await axios.post(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, {
        chat_id: dispatch.target_key, text: dispatch.content,
      }, { timeout: 15000 });
      if (response.status >= 200 && response.status < 300 && response.data?.ok === true && response.data?.result?.message_id) return ACCEPTED;
      const telegramCode = response.data?.error_code;
      throw Object.assign(new Error("telegram_api_rejected"), {
        status: telegramCode || response.status,
        retryable: response.status >= 500 || telegramCode === 429,
      });
    }
    if (dispatch.channel === "discord") {
      const { client } = await import("../../bots/discordBot.js");
      if (client?.isReady?.()) {
        let sentMessage = null;
        try {
          const channel = await client.channels.fetch(dispatch.target_key);
          if (channel?.isSendable?.()) sentMessage = await channel.send(dispatch.content);
        } catch {
          const user = await client.users.fetch(dispatch.target_key);
          if (!user) throw Object.assign(new Error("discord_user_not_found"), { retryable: false, status: 404 });
          sentMessage = await user.send(dispatch.content);
        }
        if (sentMessage?.id) return ACCEPTED;
        throw new Error("discord_client_unconfirmed");
      }
      const channelResponse = await axios.post("https://discord.com/api/v10/users/@me/channels",
        { recipient_id: dispatch.target_key }, { headers: { Authorization: `Bot ${config.discordBotToken}` }, timeout: 15000 });
      if (!channelResponse.data?.id) throw Object.assign(new Error("discord_channel_unconfirmed"), { retryable: false, status: 502 });
      const messageResponse = await axios.post(`https://discord.com/api/v10/channels/${channelResponse.data.id}/messages`,
        { content: dispatch.content }, { headers: { Authorization: `Bot ${config.discordBotToken}` }, timeout: 15000 });
      if (messageResponse.status >= 200 && messageResponse.status < 300 && messageResponse.data?.id) return ACCEPTED;
      throw Object.assign(new Error("discord_api_rejected"), { status: messageResponse.status });
    }
    return false;
  }

  async dispatchToPlatforms(text, platform = null, queuedDispatches = null) {
    if (queuedDispatches) return this.processDispatches(queuedDispatches, { recheckPolicy: false });
    const channels = this.resolveChannels(platform);
    const intents = channels.length ? this.outbox.enqueueThought({
      thoughtId: randomUUID(), ownerKey: this.ownerKey, content: text, channels,
    }) : [];
    const results = await this.processDispatches(intents, { recheckPolicy: false });
    return Object.fromEntries(Object.entries(results).map(([channel, result]) => [channel, result.status === "accepted"]));
  }

  startScheduler(checkIntervalMs = 60 * 1000) {
    if (this.intervalHandle) return;
    this.isShuttingDown = false;

    this.restorePersistentState();
    this.checkIntervalMs = checkIntervalMs;
    const schedule = (delay) => {
      if (this.isShuttingDown) return;
      this.intervalHandle = setTimeout(() => {
        this.intervalHandle = null;
        if (this.isShuttingDown || this.schedulerTaskPromise || this.cyclePromise || this.dispatchPromise) {
          schedule(checkIntervalMs);
          return;
        }
        this.schedulerTaskPromise = this.executeSchedulerTick()
          .catch((error) => logger.error(`Proactive scheduler failed: ${error.message}`))
          .finally(() => {
            this.schedulerTaskPromise = null;
            schedule(checkIntervalMs * (0.75 + this.randomFn() * 0.5));
          });
      }, delay);
      this.intervalHandle.unref();
    };
    schedule(checkIntervalMs);
    logger.info("Autonomous Proactive Thought & Spam Scheduler started.");
  }

  async executeSchedulerTick() {
    if (this.isShuttingDown) return;
    this.lastSchedulerCheckAt = Date.now();
    const status = this.getStatus();
    const pending = this.outbox.listDueChannels(this.ownerKey);
    if (pending.length) {
      try {
        if (status.enabled && !this.isQuietHoursNow() && Date.now() >= this.nextEligibleAt) {
          await this.processDispatches();
        }
      } catch (error) {
        logger.error(`Proactive retry worker failed: ${error.message}`);
      }
      return;
    }
    if (!status.canSpeakNow) {
      const quiet = isWithinQuietHours(
        new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" })).getHours(),
        23,
        7,
      );
      this.lastSchedulerSkipReason = quiet
        ? "quiet-hours"
        : this.unrespondedPings === 0
          ? `idle (${status.timeSinceLastSpokenMinutes}/${status.minIdleMinutes}m)`
          : `follow-up cooldown (${Number(((Date.now() - this.lastProactiveAt) / 60000).toFixed(1))}/${Number(((this.lastProactiveCooldownMs || this.currentCooldownMs) / 60000).toFixed(1))}m)`;
      return;
    }

    this.lastSchedulerSkipReason = null;
    if (this.randomFn() > this.outreachChance) {
      this.lastSchedulerSkipReason = "outreach-probability";
      return;
    }
    logger.info(`Proactive scheduler eligible: idle ${status.timeSinceLastSpokenMinutes}m, target ${status.targetPlatform || "none"}.`);
    try {
      const result = await this.triggerSpontaneousThought();
      if (!result.triggered) {
        this.lastSchedulerSkipReason = result.reason;
        logger.warn(`Proactive scheduler skipped send: ${result.reason}`);
      }
    } catch (error) {
      logger.error(`Proactive scheduler failed: ${error.message}`);
    }
  }

  stopScheduler() {
    this.isShuttingDown = true;
    if (this.intervalHandle) {
      clearTimeout(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  async drain() {
    this.stopScheduler();
    await Promise.allSettled([
      this.schedulerTaskPromise,
      this.cyclePromise,
      this.dispatchPromise,
    ].filter(Boolean));
  }
}

export const proactiveThoughtService = new ProactiveThoughtService();
