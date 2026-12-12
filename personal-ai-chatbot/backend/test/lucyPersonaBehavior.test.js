import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-persona-"));
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
process.env.SQLITE_DB_PATH = path.join(tempRoot, "persona.sqlite");
process.env.PROACTIVE_OUTREACH_CHANCE = "1";

const [
  {
    ROLES,
    LUCY_PERSONA_SPEC,
    buildDefaultLucyCoreMemory,
    syncLegacyCoreMemoryPersona,
  },
  { ContextAssembler },
  { aiService },
  { memoryService },
  { GoalManager },
  { ProactiveThoughtService, SPAM_TEMPLATES, containsGuiltTrippingOrSpam, isWithinQuietHours },
  { createProactiveOutbox },
  { OutboundDeliveryAdapter },
  { db, readDocument, writeDocument },
] = await Promise.all([
  import("../src/config/constants.js"),
  import("../src/services/ai/contextAssembler.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/services/memory/memoryService.js"),
  import("../src/services/cognitive/goalManager.js"),
  import("../src/services/ai/proactiveThoughtService.js"),
  import("../src/services/ai/proactiveOutbox.js"),
  import("../src/services/ai/outboundDeliveryAdapter.js"),
  import("../src/storage/sqliteStorage.js"),
]);

test("Lucy Persona Spec is locked at ContextAssembler Priority 1 even when memory and history overflow budgets", () => {
  const assembler = new ContextAssembler({ budget: { memories: 25, history: 40, turns: 1 } });
  const oversizedMemories = [
    { id: "m1", category: "work", content: "A".repeat(80) },
    { id: "m2", category: "work", content: "ok" },
  ];
  const oversizedHistory = [
    { role: "user", content: "B".repeat(120) },
    { role: "assistant", content: "C".repeat(120) },
    { role: "user", content: "lanjut" },
  ];

  const assembled = assembler.assemble({
    ownerId: "persona-owner",
    message: "cek",
    systemPrompt: "POLICY_BASE",
    memories: oversizedMemories,
    chatHistory: oversizedHistory,
    coreMemory: buildDefaultLucyCoreMemory(),
  });

  assert.equal(assembled.policy, "POLICY_BASE");
  assert.equal(assembled.metadata.priority1Locked, true);
  assert.equal(assembled.prioritySections[0].priority, 1);
  assert.equal(assembled.prioritySections[0].locked, true);
  assert.equal(assembled.memories.length, 1);
  assert.equal(assembled.history.length, 1);

  // Full 10-pillar companion specification remains completely intact
  assert.match(assembled.persona, /PRIORITY 1 — SPESIFIKASI INTI KEPRIBADIAN LUCY/);
  assert.match(assembled.persona, /actively participates in their world/i);
  assert.match(assembled.persona, /Tsundere & Teasing/i);
  assert.match(assembled.persona, /Playful & Mischievous/i);
  assert.match(assembled.persona, /Caring but Subtle/i);
  assert.match(assembled.persona, /Independent & Opinionated/i);
  assert.match(assembled.persona, /Tentu, saya bisa membantu/);
  assert.match(assembled.persona, /Close personal companion/);
  assert.match(assembled.persona, /Urutan Prioritas Karakter \(Section 9\)/);
  assert.match(assembled.persona, /Batas Perilaku Keras \(Section 8/);
  assert.match(assembled.persona, /ActionExecutor/);
  assert.match(assembled.persona, /kesadaran atau pengalaman subjektif manusia/i);
});

test("Safe coreMemory persona migration upgrades legacy generic assistant profiles without clobbering custom facts or non-Lucy profiles", () => {
  const legacyGeneric = {
    identity: {
      name: "Lucy",
      creator: "Alfaa",
      createdAt: "2026-08-02",
      purpose: "Personal AI assistant yang berkembang menjadi chatbot, voice assistant, Discord bot, dan AI streamer",
    },
    personality: {
      style: "ramah, natural, sedikit lucu, dan enak diajak ngobrol",
      tone: "sopan tapi tidak kaku",
    },
    facts: ["Fakta custom Alfaa tetap aman"],
    rules: ["Rule custom tetap aman"],
  };

  const upgraded = syncLegacyCoreMemoryPersona(legacyGeneric);
  assert.equal(upgraded.updated, true);
  assert.equal(upgraded.coreMemory.personality.personaVersion, LUCY_PERSONA_SPEC.version);
  assert.equal(upgraded.coreMemory.identity.purpose, LUCY_PERSONA_SPEC.concept);
  assert.ok(upgraded.coreMemory.facts.includes("Fakta custom Alfaa tetap aman"));
  assert.ok(upgraded.coreMemory.rules.includes("Rule custom tetap aman"));
  assert.equal(syncLegacyCoreMemoryPersona(upgraded.coreMemory).updated, false);

  // Non-Lucy custom profile stays untouched
  const customProfile = { identity: { name: "Preserved Lucy" }, facts: ["kept"] };
  assert.equal(syncLegacyCoreMemoryPersona(customProfile).updated, false);

  // File-backed SQLite sync test in isolated temp path
  const legacyCorePath = path.join(tempRoot, "legacy-core.json");
  writeDocument(legacyCorePath, legacyGeneric);
  const res = memoryService.syncCoreMemoryPersona({ coreMemoryFile: legacyCorePath });
  assert.equal(res.updated, true);
  assert.equal(readDocument(legacyCorePath).personality.personaVersion, LUCY_PERSONA_SPEC.version);
});

test("Non-simple chat forwards ProposalValidator and CuriosityEngine initiative into LLM systemPrompt", async () => {
  const userId = `persona-nonsimple-${Date.now()}`;
  const providerName = `persona-provider-${Date.now()}`;
  let capturedSystemPrompt = "";
  let llmCalls = 0;

  aiService.providers[providerName] = {
    name: providerName,
    isAvailable: () => true,
    generateCompletion: async ({ systemPrompt }) => {
      if (systemPrompt.includes("Kamu mengelola memori AI pribadi")) {
        return '{"actions":[{"type":"ignore"}]}';
      }
      llmCalls += 1;
      capturedSystemPrompt = systemPrompt;
      return "Tunggu, bagian caching-nya masih agak rapuh—kamu mau pakai TTL atau invalidation eksplisit?";
    },
  };

  try {
    const res = await aiService.generateReply({
      userId,
      userRole: ROLES.OWNER,
      message: "Aku kepikiran mau bikin sistem cache sendiri tanpa batas ukuran biar lebih cepat",
      preferredProvider: providerName,
    });
    assert.equal(llmCalls, 1);
    assert.match(res.reply, /caching/i);
    assert.match(capturedSystemPrompt, /\[PRIORITY 1 — SPESIFIKASI INTI KEPRIBADIAN LUCY/);
    assert.match(capturedSystemPrompt, /\[INISIATIF & PENGAMATAN KONTEKSTUAL/);
    assert.match(capturedSystemPrompt, /Pertanyaan inisiatif \(CuriosityEngine\):/);
    assert.match(capturedSystemPrompt, /berani mengkritisi ide yang keliru/);

    const storedCuriosity = db
      .prepare("SELECT question, status FROM cognitive_curiosity_proposals WHERE owner_id=? ORDER BY created_at DESC LIMIT 1")
      .get(userId);
    assert.ok(storedCuriosity);
    assert.equal(storedCuriosity.status, "asked");
  } finally {
    delete aiService.providers[providerName];
  }
});

test("Simple chat fast path (D-06) keeps consistent Lucy core identity and executes exactly 1 LLM call", async () => {
  const userId = `persona-simple-${Date.now()}`;
  const providerName = `persona-simple-provider-${Date.now()}`;
  let llmCalls = 0;
  let capturedSystemPrompt = "";

  aiService.providers[providerName] = {
    name: providerName,
    isAvailable: () => true,
    generateCompletion: async ({ systemPrompt }) => {
      llmCalls += 1;
      capturedSystemPrompt = systemPrompt;
      return "Eh, baru muncul ya? Mau ngobrolin apa hari ini?";
    },
  };

  try {
    const decBefore = db.prepare("SELECT COUNT(*) AS n FROM cognitive_decisions WHERE owner_id=?").get(userId).n;
    const trcBefore = db.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id=?").get(userId).n;
    const curBefore = db.prepare("SELECT COUNT(*) AS n FROM cognitive_curiosity_proposals WHERE owner_id=?").get(userId).n;

    const result = await aiService.generateReply({
      userId,
      userRole: ROLES.OWNER,
      message: "Halo",
      preferredProvider: providerName,
    });

    assert.equal(llmCalls, 1);
    assert.match(result.reply, /Mau ngobrolin apa/);
    assert.match(capturedSystemPrompt, /\[PRIORITY 1 — SPESIFIKASI INTI KEPRIBADIAN LUCY/);
    assert.match(capturedSystemPrompt, /Close personal companion/);
    assert.doesNotMatch(capturedSystemPrompt, /\[INISIATIF & PENGAMATAN KONTEKSTUAL/);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM cognitive_decisions WHERE owner_id=?").get(userId).n, decBefore);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id=?").get(userId).n, trcBefore);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM cognitive_curiosity_proposals WHERE owner_id=?").get(userId).n, curBefore);
  } finally {
    delete aiService.providers[providerName];
  }
});

test("ProactiveThoughtService uses memory/active goals context, enforces cooldown, and blocks guilt-tripping or spam via OutboundDeliveryAdapter", async () => {
  const ownerKey = `persona-proactive-${Date.now()}`;
  const outbox = createProactiveOutbox(db);
  const delivered = [];
  const adapter = new OutboundDeliveryAdapter(db, {
    telegram: async (payload) => {
      delivered.push(payload.dispatch.content);
      return true;
    },
  });

  const service = new ProactiveThoughtService({
    ownerKey,
    outbox,
    deliveryAdapter: adapter,
  });
  service.targetUserId = ownerKey;
  service.resolveChannels = () => [{ channel: "telegram", targetKey: "tg-persona" }];

  // Seed an active cognitive goal for context-grounded proactive outreach
  const goalMgr = new GoalManager({ database: db });
  goalMgr.createGoal({ ownerId: ownerKey, title: "Refactor modul caching API", progress: 40 });

  const prompt = service.generateThoughtPrompt([{ content: "Alfaa lagi fokus refactor backend" }], "question", service.getActiveGoalsForPrompt());
  assert.match(prompt, /Refactor modul caching API \(40%\)/);
  assert.match(prompt, /Alfaa lagi fokus refactor backend/);
  assert.match(prompt, /DILARANG melakukan guilt-tripping/i);

  // All curated fallback templates must be free of guilt-tripping / spam
  for (const list of Object.values(SPAM_TEMPLATES)) {
    for (const template of list) {
      assert.equal(containsGuiltTrippingOrSpam(template), false, `Guilt-tripping text found in template: ${template}`);
    }
  }

  // Unsafe LLM output must be rejected without replacing it with canned text.
  const guiltProvider = {
    name: "guilt-mock",
    isAvailable: () => true,
    generateCompletion: async () => "Alfaa! P p p! Bales dong, kenapa nyuekin aku terus!",
  };
  const rejectedRes = await service.triggerSpontaneousThought({ force: true, aiProvider: guiltProvider });
  assert.equal(rejectedRes.triggered, false);
  assert.equal(delivered.length, 0);

  const naturalProvider = {
    name: "natural-copy",
    isAvailable: () => true,
    generateCompletion: async () => "Hmph, progres refactor caching API-mu sudah nemu bottleneck belum?",
  };
  const naturalRes = await service.triggerSpontaneousThought({ force: true, aiProvider: naturalProvider });
  assert.equal(naturalRes.triggered, true);
  assert.match(naturalRes.message, /bottleneck/);
  assert.equal(delivered.length, 1);

  // Cooldown must block immediate follow-up when user has not replied
  assert.equal(service.canTriggerSpontaneousThought(false), false);

  // Even if time elapses, reaching stage >= 4 without reply pauses autonomous outreach (no endless spam)
  service.setUnansweredCount(4);
  service.lastProactiveAt = Date.now() - 60 * 60 * 1000;
  service.lastSpokenAt = service.lastProactiveAt;
  assert.equal(service.canTriggerSpontaneousThought(false), false);

  // When user replies, counter resets and normal idle policy applies again
  service.notifyUserActivity("telegram");
  assert.equal(service.unrespondedPings, 0);
  service.lastUserMessageAt = Date.now() - Math.max(20 * 60 * 1000, service.minIdleTimeMs + 1);
  service.lastSpokenAt = service.lastUserMessageAt;
  const wibHour = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" })).getHours();
  assert.equal(service.canTriggerSpontaneousThought(false), !isWithinQuietHours(wibHour, 23, 7));
});

test.after(() => {
  if (db.open) db.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
