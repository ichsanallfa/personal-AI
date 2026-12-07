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

export const config = {
  port: parseInt(process.env.PORT, 10) || 3001,
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  backendUrl: process.env.BACKEND_URL || `http://localhost:${parseInt(process.env.PORT, 10) || 3001}/api/chat`,

  // Security & Authentication
  jwtSecret: requireSecret("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  serviceApiKey: requireSecret("SERVICE_API_KEY"),
  ownerSecretKey: requireSecret("OWNER_SECRET_KEY"),

  // Owner & Access Lists
  discordOwnerId: process.env.DISCORD_OWNER_ID?.trim() || "",
  telegramOwnerId: process.env.TELEGRAM_OWNER_ID?.trim() || "",
  discordIdleFollowupMs: Math.max(1, parseInt(process.env.DISCORD_IDLE_FOLLOWUP_MS, 10) || 5 * 60 * 1000),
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
  // CONTEXT_ASSEMBLER_ENABLED (default true): enables bounded context assembly and D-06 simple-chat fast path
  contextAssemblerEnabled: process.env.CONTEXT_ASSEMBLER_ENABLED !== "false",
  // REASONING_ENABLED (default true): enables non-authoritative proposals, curiosity, decision separation, and K1-K8 trace recording
  reasoningEnabled: process.env.REASONING_ENABLED !== "false",
  // RUNTIME_KILL_SWITCH (default false): when true, blocks RuntimeManager / ActionExecutor execution fail-closed
  runtimeKillSwitch: process.env.RUNTIME_KILL_SWITCH === "true",
  maxConcurrentOperations: parseInt(process.env.MAX_CONCURRENT_OPERATIONS, 10) || 3,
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
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60 * 1000,
  rateLimitMaxChat: parseInt(process.env.RATE_LIMIT_MAX_CHAT, 10) || 30,
  rateLimitMaxAuth: parseInt(process.env.RATE_LIMIT_MAX_AUTH, 10) || 10,
  rateLimitMaxGeneral: parseInt(process.env.RATE_LIMIT_MAX_GENERAL, 10) || 100,
};
