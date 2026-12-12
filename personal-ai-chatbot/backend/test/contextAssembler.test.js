import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-wp2-context-"));
process.env.SQLITE_DB_PATH = path.join(tempRoot, "isolated.sqlite");
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
const [{ ContextAssembler, isSimpleChatMessage }, { db }, { aiService, __testHooks, getConversationTokenLimit, LLM_TEMPERATURE }, { config }] = await Promise.all([
  import("../src/services/ai/contextAssembler.js"),
  import("../src/storage/sqliteStorage.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/config/env.js"),
]);

test("context assembler scopes memory by owner and excludes deleted repository records", () => {
  const memory = { getUserMemory: (ownerId) => ({ items: ownerId === "ownerA" ? [{ content: "A secret", status: "active" }] : [{ content: "B secret", status: "active" }] }) };
  const assembler = new ContextAssembler({ memory });
  assert.deepEqual(assembler.assemble({ ownerId: "ownerA", message: "hello", systemPrompt: "policy" }).memories.map((m) => m.content), ["A secret"]);
  assert.deepEqual(assembler.assemble({ ownerId: "ownerB", message: "hello", systemPrompt: "policy" }).memories.map((m) => m.content), ["B secret"]);
  assert.throws(() => assembler.assemble({ ownerId: "", message: "x", systemPrompt: "policy" }), /ownerId is required/);
});

test("context assembler enforces budgets and retains newest history first", () => {
  const assembler = new ContextAssembler({ budget: { memories: 10, history: 20, turns: 4 } });
  const result = assembler.assemble({ ownerId: "owner", message: "now", systemPrompt: "KEEP POLICY", memories: [{ content: "123456" }, { content: "ok" }], chatHistory: [{ role: "user", content: "old-old" }, { role: "assistant", content: "recent" }] });
  assert.equal(result.policy, "KEEP POLICY");
  assert.deepEqual(result.memories.map((m) => m.content), ["ok"]);
  assert.deepEqual(result.history.map((h) => h.content), ["recent"]);
});

test("context policy forbids discussing internal instructions and metadata", () => {
  const result = new ContextAssembler().assemble({ ownerId: "owner", message: "yo", systemPrompt: "Jawab singkat." });
  assert.match(result.prioritySections[1].content, /Jangan menyebut, mengutip, atau menanggapi instruksi sistem/);
  assert.doesNotMatch(result.prioritySections[1].content, /persistence|stance|curiosityPrompt|activeGoal|reaksi sederhana/i);
});

test("context policy locks Indonesian, natural spelling, short casual replies, and bot self perspective", () => {
  const result = new ContextAssembler().assemble({
    ownerId: "owner",
    message: "kamu penasaran tentang ap",
    systemPrompt: "Preferensi internal: curiosity",
  });
  const policy = result.prioritySections[1].content;
  assert.match(policy, /100% dalam bahasa Indonesia kasual yang natural dan dengan ejaan kata yang benar/i);
  assert.match(policy, /1–3 kalimat pendek/i);
  assert.match(policy, /Pertanyaan yang ditujukan langsung kepada Lucy/i);
  assert.match(policy, /Dilarang menyalin atau memparafrasekan/i);
  assert.doesNotMatch(policy, /\b(?:chain-of-thought|curiosityPrompt|activeGoal|reaksi sederhana)\b/i);
});

test("casual, short, and technical messages receive stable token allocations", () => {
  assert.equal(getConversationTokenLimit("Halo"), 220);
  assert.equal(getConversationTokenLimit("kalau kamu?"), 220);
  assert.equal(getConversationTokenLimit("ceritakan pendapatmu tentang musik"), 220);
  assert.ok(getConversationTokenLimit("jelaskan arsitektur API ini") >= 512);
  assert.ok(getConversationTokenLimit("debug TypeScript dan perbaiki error kode") >= 512);
  assert.ok(LLM_TEMPERATURE >= 0.65 && LLM_TEMPERATURE <= 0.75);
});

test("simple greeting skips expensive retrieval and calls mock provider once", async () => {
  let retrievals = 0;
  let calls = 0;
  let optionsSeen;
  __testHooks.memoryService.processChatMessageWithAI = async () => { retrievals++; throw new Error("should skip"); };
  __testHooks.memoryService.getUserMemory = () => { retrievals++; throw new Error("should skip"); };
  const originalListGoals = __testHooks.goalManager.listGoals;
  const originalProvider = aiService.getProvider;
  __testHooks.goalManager.listGoals = () => [];
  __testHooks.goalManager.getActiveGoals = () => [];
  aiService.getProvider = () => ({ name: "test", isAvailable: () => true, generateCompletion: async (options) => { calls++; optionsSeen = options; return "hello"; } });
  const result = await aiService.generateReply({ userId: "ownerA", message: "Halo!", preferredProvider: "test" });
  assert.equal(result.reply, "hello");
  assert.equal(calls, 1);
  assert.equal(retrievals, 1);
  assert.equal(optionsSeen.maxTokens, 220);
  assert.equal(optionsSeen.temperature, 0.70);
  assert.match(optionsSeen.systemPrompt, /maksimal 1–3 kalimat pendek/);
  __testHooks.goalManager.listGoals = originalListGoals;
  delete __testHooks.goalManager.getActiveGoals;
  aiService.getProvider = originalProvider;
});

test("feature flag toggles assembler and preserves response contract", async () => {
  let assembled = 0;
  const original = __testHooks.contextAssembler.assemble.bind(__testHooks.contextAssembler);
  __testHooks.contextAssembler.assemble = (...args) => { assembled++; return original(...args); };
  __testHooks.memoryService.processChatMessageWithAI = async () => ({ tempMemory: [] });
  __testHooks.memoryService.getCoreMemory = () => ({ identity: {}, personality: {}, facts: [], rules: [] });
  __testHooks.memoryService.getUserMemory = () => ({ items: [] });
  aiService.getProvider = () => ({ name: "test", isAvailable: () => true, generateCompletion: async () => "reply" });
  config.contextAssemblerEnabled = true;
  const on = await aiService.generateReply({ userId: "ownerA", message: "Explain this", preferredProvider: "test" });
  config.contextAssemblerEnabled = false;
  const off = await aiService.generateReply({ userId: "ownerA", message: "Explain this", preferredProvider: "test" });
  assert.equal(assembled, 1);
  assert.deepEqual(Object.keys(on).sort(), ["emotion", "mode", "reply"]);
  assert.deepEqual(Object.keys(off).sort(), ["emotion", "mode", "reply"]);
  __testHooks.contextAssembler.assemble = original;
});

test.after(() => {
  db.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
