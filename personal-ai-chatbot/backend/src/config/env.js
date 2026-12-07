import dotenv from "dotenv";
import path from "path";
import { BACKEND_ROOT } from "./paths.js";
import crypto from "crypto";

// Load .env relative to backend root
dotenv.config({ path: path.resolve(BACKEND_ROOT, ".env") });

const requireSecret = (name, fallback = "") => {
  const value = process.env[name]?.trim() || fallback || (process.env.NODE_ENV === "production" ? "" : crypto.randomBytes(32).toString("hex"));
  if (process.env.NODE_ENV === "production" && !value) {
    throw new Error(`${name} must be configured in production`);
  }
  return value;
};

const parseList = (str = "") => {
  return str
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
};

export const integerEnv = (name, fallback, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  if (!/^-?\d+$/.test(raw.trim())) throw new Error(`${name} must be an integer`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be between ${min} and ${max}`);
  }
  return value;
};

const boundedNumber = (value, fallback, min, max) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};
const proactiveIdleLegacy = process.env.PROACTIVE_IDLE_MINUTES;
const discordIdleFollowupMinMs = integerEnv("DISCORD_IDLE_FOLLOWUP_MIN_MS", 25_000, { min: 1 });
const discordIdleFollowupMaxMs = Math.max(discordIdleFollowupMinMs, integerEnv("DISCORD_IDLE_FOLLOWUP_MAX_MS", 180_000, { min: 1 }));
const proactiveIdleMinMinutes = Math.max(1, integerEnv("PROACTIVE_IDLE_MIN_MINUTES", proactiveIdleLegacy ? integerEnv("PROACTIVE_IDLE_MINUTES", 8, { min: 1 }) : 8, { min: 1 }));
const proactiveIdleMaxMinutes = Math.max(proactiveIdleMinMinutes, integerEnv("PROACTIVE_IDLE_MAX_MINUTES", proactiveIdleLegacy ? integerEnv("PROACTIVE_IDLE_MINUTES", 25, { min: 1 }) : 25, { min: 1 }));

export const config = {
  port: integerEnv("PORT", 3001, { min: 1, max: 65535 }),
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  backendUrl: process.env.BACKEND_URL || `http://localhost:${integerEnv("PORT", 3001, { min: 1, max: 65535 })}/api/chat`,

  // Security & Authentication
  jwtSecret: requireSecret("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  serviceApiKey: requireSecret("SERVICE_API_KEY"),
  ownerSecretKey: requireSecret("OWNER_SECRET_KEY"),

  // Owner & Access Lists
  discordOwnerId: process.env.DISCORD_OWNER_ID?.trim() || "",
  telegramOwnerId: process.env.TELEGRAM_OWNER_ID?.trim() || "",
  discordIdleFollowupMinMs,
  discordIdleFollowupMaxMs,
  discordIdleFollowupChance: boundedNumber(process.env.DISCORD_IDLE_FOLLOWUP_CHANCE, 0.75, 0, 1),
  // Legacy fixed minimum idle gate; random timer delay uses the min/max values above.
  discordIdleFollowupMs: integerEnv("DISCORD_IDLE_FOLLOWUP_MS", 5 * 60 * 1000, { min: 1 }),
  proactiveIdleMinMinutes,
  proactiveIdleMaxMinutes,
  proactiveOutreachChance: boundedNumber(process.env.PROACTIVE_OUTREACH_CHANCE, 0.70, 0, 1),
  discordFallbackChannelId: process.env.DISCORD_FALLBACK_CHANNEL_ID?.trim() || "",
  // OSU_BEATMAP_ROOT limits beatmapPath reads to this directory (default: backend/data/beatmaps).
  osuBeatmapRoot: path.resolve(process.env.OSU_BEATMAP_ROOT || path.resolve(BACKEND_ROOT, "data", "beatmaps")),
  ownerUserIds: parseList(process.env.OWNER_USER_IDS),
  discordAllowedUsers: parseList(process.env.DISCORD_ALLOWED_USERS),
  telegramAllowedUsers: parseList(process.env.TELEGRAM_ALLOWED_USERS),
  allowedUserIds: parseList(process.env.ALLOWED_USER_IDS),

  // AI & Feature Flag Controls (centralized runtime & cognitive cutover/rollback switches)
  aiProvider: process.env.AI_PROVIDER || "openrouter", // openrouter | gemini | openai | mock
  aiModel: process.env.AI_MODEL || "deepseek/deepseek-chat",
  aiMemoryClassifierEnabled: process.env.AI_MEMORY_CLASSIFIER_ENABLED === "true",
  // CONTEXT_ASSEMBLER_ENABLED (default true): enables bounded context assembly and D-06 simple-chat fast path
  contextAssemblerEnabled: process.env.CONTEXT_ASSEMBLER_ENABLED !== "false",
  // REASONING_ENABLED (default true): enables non-authoritative proposals, curiosity, decision separation, and K1-K8 trace recording
  reasoningEnabled: process.env.REASONING_ENABLED !== "false",
  // RUNTIME_KILL_SWITCH (default false): when true, blocks RuntimeManager / ActionExecutor execution fail-closed
  runtimeKillSwitch: process.env.RUNTIME_KILL_SWITCH === "true",
  maxConcurrentOperations: integerEnv("MAX_CONCURRENT_OPERATIONS", 3, { min: 1 }),
  // MEMORY_NORMALIZED_CUTOVER (default true): directs memory write authority to memoryRepository with sync compatibility projection to documents
  memoryNormalizedCutover: process.env.MEMORY_NORMALIZED_CUTOVER !== "false",
  openRouterApiKey: process.env.OPENROUTER_API_KEY || "",
  openRouterUrl: process.env.OPENROUTER_URL || "https://openrouter.ai/api/v1/chat/completions",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  openaiApiKey: process.env.OPENAI_API_KEY || "",

  // Bot Tokens
  discordBotToken: process.env.DISCORD_BOT_TOKEN || "",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
  autoStartBots: process.env.AUTO_START_BOTS === "true",

  // VTube Studio
  vtubeWsUrl: process.env.VTUBE_WS_URL || "ws://127.0.0.1:8001",
  vtubePluginName: process.env.VTUBE_PLUGIN_NAME || "Lucy AI",
  vtubePluginDeveloper: process.env.VTUBE_PLUGIN_DEVELOPER || "Alfaa",

  // Rate Limiting
  rateLimitWindowMs: integerEnv("RATE_LIMIT_WINDOW_MS", 60 * 1000, { min: 1 }),
  rateLimitMaxChat: integerEnv("RATE_LIMIT_MAX_CHAT", 30, { min: 1 }),
  rateLimitMaxAuth: integerEnv("RATE_LIMIT_MAX_AUTH", 10, { min: 1 }),
  rateLimitMaxGeneral: integerEnv("RATE_LIMIT_MAX_GENERAL", 100, { min: 1 }),
};
