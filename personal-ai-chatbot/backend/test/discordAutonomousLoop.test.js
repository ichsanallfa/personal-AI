import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-discord-loop-"));
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
process.env.SQLITE_DB_PATH = path.join(tempRoot, "loop.sqlite");
process.env.DISCORD_IDLE_FOLLOWUP_MS = "20";

const [{ splitReplyBursts, recordDiscordUserActivity, scheduleIdleFollowup, getDiscordActiveSessions }, { aiService, __testHooks }, { config }, { closeDatabase }, { proactiveThoughtService }] = await Promise.all([
  import("../src/bots/discordBot.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/config/env.js"),
  import("../src/storage/sqliteStorage.js"),
  import("../src/services/ai/proactiveThoughtService.js"),
]);

test("Discord burst splitting keeps code blocks intact and groups short sentences", () => {
  assert.deepEqual(splitReplyBursts("Hah? Oke, ini idenya. Tapi ada risikonya."), ["Hah?", "Oke, ini idenya.", "Tapi ada risikonya."]);
  const code = "Cek ini:\n```js\nconst x = 1;\n```";
  assert.deepEqual(splitReplyBursts(code), [code]);
  assert.deepEqual(
    splitReplyBursts("Buka https://example.com/v1.2.3. Lihat file.js, nilainya 0.80. Selesai."),
    ["Buka https://example.com/v1.2.3.", "Lihat file.js, nilainya 0.80.", "Selesai."],
  );
});

test("D-06 greeting keeps one provider call and injects owner memory and active goals", async () => {
  const oldMemory = __testHooks.memoryService.getUserMemory;
  const oldGoals = __testHooks.goalManager.listGoals;
  const oldCore = __testHooks.memoryService.getCoreMemory;
  const originalProvider = aiService.getProvider;
  const oldAssemblerFlag = config.contextAssemblerEnabled;
  let calls = 0;
  let prompt = "";
  __testHooks.memoryService.getUserMemory = (ownerId) => ({ items: [{ ownerId, content: "Sedang membangun Lucy" }] });
  __testHooks.goalManager.listGoals = () => [{ title: "Rilis bot Discord", progress: 40 }];
  __testHooks.memoryService.getCoreMemory = () => ({ identity: {}, personality: {}, facts: [], rules: [] });
  config.contextAssemblerEnabled = true;
  aiService.getProvider = () => ({ name: "test", isAvailable: () => true, generateCompletion: async (options) => { calls += 1; prompt = options.systemPrompt; return "Eh, hai!"; } });
  try {
    await aiService.generateReply({ userId: "owner_test", userRole: "owner", message: "Halo!" });
    assert.equal(calls, 1);
    assert.match(prompt, /CARA AKU NGOBROL/);
    assert.match(prompt, /Sedang membangun Lucy/);
    assert.match(prompt, /Rilis bot Discord/);
  } finally {
    __testHooks.memoryService.getUserMemory = oldMemory;
    __testHooks.goalManager.listGoals = oldGoals;
    __testHooks.memoryService.getCoreMemory = oldCore;
    aiService.getProvider = originalProvider;
    config.contextAssemblerEnabled = oldAssemblerFlag;
  }
});

test("follow-up delay is configurable", () => {
  assert.equal(config.discordIdleFollowupMs, 5 * 60 * 1000);
  assert.equal(config.discordIdleFollowupMinMs, 25_000);
  assert.equal(config.discordIdleFollowupMaxMs, 180_000);
});

test("Discord follow-up uses bounded randomized delay and chance gate", () => {
  const oldOwnerId = process.env.DISCORD_OWNER_ID;
  const oldMin = config.discordIdleFollowupMinMs;
  const oldMax = config.discordIdleFollowupMaxMs;
  config.discordIdleFollowupChance = 0.75;
  const channel = { id: "random-delay-test" };
  process.env.DISCORD_OWNER_ID = "owner_test";
  config.discordIdleFollowupMinMs = 10_000;
  config.discordIdleFollowupMaxMs = 10_000;
  const version = recordDiscordUserActivity(channel.id, "owner_test");
  scheduleIdleFollowup(channel, "owner_test", version, () => 0.5);
  assert.equal(getDiscordActiveSessions().find((session) => session.channelId === channel.id).timer, true);
  scheduleIdleFollowup(channel, "owner_test", version, () => 1);
  assert.equal(getDiscordActiveSessions().find((session) => session.channelId === channel.id).timer, false);
  process.env.DISCORD_OWNER_ID = oldOwnerId;
  config.discordIdleFollowupMinMs = oldMin;
  config.discordIdleFollowupMaxMs = oldMax;
});

test("reply to proactive question keeps the exact question as clean conversation context", async () => {
  const memoryService = __testHooks.memoryService;
  const oldProcess = memoryService.processChatMessageWithAI;
  const oldMemory = memoryService.getUserMemory;
  const oldCore = memoryService.getCoreMemory;
  const oldProvider = aiService.getProvider;
  const oldReasoning = config.reasoningEnabled;
  let prompt = "";
  let messages = [];
  memoryService.processChatMessageWithAI = async () => ({ tempMemory: [] });
  memoryService.getUserMemory = () => ({ items: [] });
  memoryService.getCoreMemory = () => ({ identity: {}, personality: {}, facts: [], rules: [] });
  config.reasoningEnabled = false;
  aiService.getProvider = () => ({
    name: "test",
    isAvailable: () => true,
    generateCompletion: async (options) => {
      prompt = options.systemPrompt;
      messages = options.messages;
      return "Wah, keren! Jadi progresnya sudah 60%, ya.";
    },
  });
  try {
    await aiService.generateReply({
      userId: "owner_test",
      userRole: "owner",
      message: "Iya, progresnya sudah 60%.",
      chatHistory: [{ role: "assistant", content: "💬 Lucy: \"Gimana progres proyek Discord-mu?\"", isProactive: true }],
      proactiveContext: { wasLastProactive: true, text: "💬 Lucy: \"Gimana progres proyek Discord-mu?\"" },
    });
    assert.match(prompt, /Pesan proaktif terakhir yang benar-benar dikirim Lucy adalah:\n\"Gimana progres proyek Discord-mu\?\"/);
    assert.match(prompt, /jawab isi balasan user secara konkret dan langsung/);
    assert.doesNotMatch(prompt, /💬 Lucy:/);
    assert.equal(messages[0].content, "Gimana progres proyek Discord-mu?");
  } finally {
    memoryService.processChatMessageWithAI = oldProcess;
    memoryService.getUserMemory = oldMemory;
    memoryService.getCoreMemory = oldCore;
    aiService.getProvider = oldProvider;
    config.reasoningEnabled = oldReasoning;
  }
});

test("proactive questions are grounded in the latest concrete chat topic", () => {
  const prompt = proactiveThoughtService.generateThoughtPrompt(
    [{ content: "Proyek backend sedang diuji" }],
    "question",
    [{ title: "Rilis bot Discord", progress: 40 }],
    [{ role: "user", content: "Aku sedang memburu bug timeout di handler pembayaran." }],
  );
  assert.match(prompt, /Aku sedang memburu bug timeout di handler pembayaran/);
  assert.match(prompt, /pertanyaan singkat dan spesifik/);
  assert.match(prompt, /Sebutkan topiknya dengan jelas/);
});

test("Discord follow-up waits for the current idle turn and fires once", async () => {
  const oldOwnerId = process.env.DISCORD_OWNER_ID;
  const oldDelay = config.discordIdleFollowupMs;
  const oldChance = config.discordIdleFollowupChance;
  const oldSetChannel = proactiveThoughtService.setActiveDiscordChannel;
  const oldNotify = proactiveThoughtService.notifyUserActivity;
  const oldTrigger = proactiveThoughtService.triggerSpontaneousThought;
  let triggerCount = 0;
  process.env.DISCORD_OWNER_ID = "owner_test";
  config.discordIdleFollowupMs = 25;
  config.discordIdleFollowupChance = 1;
  proactiveThoughtService.setActiveDiscordChannel = () => {};
  proactiveThoughtService.notifyUserActivity = () => {};
  proactiveThoughtService.triggerSpontaneousThought = async ({ idleFollowup }) => {
    assert.equal(idleFollowup, true);
    triggerCount += 1;
    return { triggered: true };
  };
  try {
    const channel = { id: "channel_test" };
    const staleVersion = recordDiscordUserActivity(channel.id, "owner_test");
    scheduleIdleFollowup(channel, "owner_test", staleVersion);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const currentVersion = recordDiscordUserActivity(channel.id, "owner_test");
    scheduleIdleFollowup(channel, "owner_test", currentVersion);
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(triggerCount, 1);
    scheduleIdleFollowup(channel, "owner_test", currentVersion);
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(triggerCount, 1);
  } finally {
    process.env.DISCORD_OWNER_ID = oldOwnerId;
    config.discordIdleFollowupMs = oldDelay;
    config.discordIdleFollowupChance = oldChance;
    proactiveThoughtService.setActiveDiscordChannel = oldSetChannel;
    proactiveThoughtService.notifyUserActivity = oldNotify;
    proactiveThoughtService.triggerSpontaneousThought = oldTrigger;
  }
});

test("proactive service rejects the Discord follow-up while owner activity is recent", async () => {
  const oldDelay = config.discordIdleFollowupMs;
  config.discordIdleFollowupMs = 5 * 60 * 1000;
  try {
    proactiveThoughtService.notifyUserActivity("discord");
    const result = await proactiveThoughtService.runProactiveCycle({ idleFollowup: true, platform: "discord" });
    assert.equal(result.triggered, false);
    assert.equal(result.reason, "Conversation is not idle long enough");
  } finally {
    config.discordIdleFollowupMs = oldDelay;
    closeDatabase();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
