import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-brain-test-"));
let isolatedDatabase;
process.env.SQLITE_DB_PATH = path.join(tempRoot, "runtime.sqlite");
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
const [{ BrainOrchestrator }, { ContextAssembler }, { ensureEvaluationSchema }, { buildLucyPersonaPriorityBlock }, { buildFallbackReply }, { removeStageDirections, extractThoughtAndSanitize }, { aiService }, { closeDatabase }] = await Promise.all([
  import("../src/services/cognitive/brainOrchestrator.js"),
  import("../src/services/ai/contextAssembler.js"),
  import("../src/services/evaluation/evaluationSchema.js"),
  import("../src/config/constants.js"),
  import("../src/services/ai/fallbackResponder.js"),
  import("../src/services/ai/responseText.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/storage/sqliteStorage.js"),
]);

test("brain state, decision, outcomes and poisoned history stay local", (t) => {
  const database = new Database(path.join(tempRoot, "brain.sqlite"));
  isolatedDatabase = database;
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 100_000 });
  let state;
  for (let i = 0; i < 4; i++) state = brain.prepareCognitiveTurn({ userId: "owner", message: "p", now: 100_000 + i });
  assert.equal(state.mood, "annoyed");
  assert.ok(state.patienceLevel < 100);
  const result = brain.recordTurnOutcome({ userId: "owner", userMessage: "p", assistantReply: "Hah?", brainState: state });
  assert.equal(result.outcome.evaluation_status, "matched");
  assert.equal(database.prepare("SELECT COUNT(*) count FROM cognitive_outcomes").get().count, 1);
  assert.ok(result.reflection.reflection_id);
  assert.equal(result.learningCandidate.status, "pending_review");
  assert.equal(database.prepare("SELECT COUNT(*) count FROM cognitive_reflections").get().count, 1);
  assert.equal(database.prepare("SELECT COUNT(*) count FROM cognitive_learning_candidates").get().count, 1);
  const approvedCandidate = database.prepare("SELECT candidate_id FROM cognitive_learning_candidates WHERE owner_id='owner'").get();
  const learning = brain.learning.reviewCandidate({ candidateId: approvedCandidate.candidate_id, ownerId: "owner", actorRole: "owner", decision: "approved" });
  assert.equal(learning.updated, true);
  const context = new ContextAssembler().assemble({ ownerId: "owner", message: "halo", systemPrompt: "DILARANG menyebut persistence stance curiosityPrompt activeGoal reaksi sederhana", chatHistory: [
    { role: "assistant", content: "Aku belum menangkap maksudmu, Alfaa. Bisa dijelaskan sedikit lagi?" },
    { role: "user", content: "Halo" },
  ] });
  assert.deepEqual(context.history.map((entry) => entry.content), ["Halo"]);
  const simple = brain.prepareCognitiveTurn({ userId: "simple", message: "Halo", simpleChat: true });
  assert.equal(brain.recordTurnOutcome({ userId: "simple", userMessage: "Halo", assistantReply: "Hai", brainState: simple }), null);
  assert.equal(database.prepare("SELECT COUNT(*) count FROM cognitive_decisions WHERE owner_id='simple'").get().count, 0);
  for (const message of ["yo", "jawab saja sesukamu"]) {
    const casual = brain.prepareCognitiveTurn({ userId: "casual", message, history: [] });
    assert.equal(casual.shouldAskFollowUp, false);
    assert.equal(casual.curiosityPrompt, null);
    assert.equal(casual.activeGoal, null);
  }
  assert.doesNotMatch(JSON.stringify(state.privateGuidance), /persistence|stance|curiosityPrompt|activeGoal|reaksi sederhana/i);
  const rules = brain.learning.listCandidates("owner", { status: "approved" }).map((item) => item.proposedUpdate);
  const learnedPrompt = new ContextAssembler().assemble({ ownerId: "owner", message: "topik", systemPrompt: JSON.stringify(rules) });
  assert.match(learnedPrompt.policy, /interactionOutcome/);
  database.close();
});

test("direct bot self-questions use Lucy perspective and respect declared lack of curiosity", (t) => {
  const database = new Database(path.join(tempRoot, "bot-self.sqlite"));
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 250_000 });

  for (const message of ["kamu penasaran tentang ap", "kalau kamu?", "menurutmu, ini topiknya?", "aku bertanya ke kamu"]) {
    const state = brain.prepareCognitiveTurn({ userId: "bot-self-owner", message, history: [] });
    assert.equal(state.stance, "bot_self_query");
    assert.equal(state.shouldAskFollowUp, false);
    assert.equal(state.curiosityPrompt, null);
    assert.match(state.privateGuidance, /sudut pandang diri Lucy/i);
  }

  const noCuriosity = brain.prepareCognitiveTurn({
    userId: "bot-self-owner",
    message: "aku tidak penasaran tentang apapun, kalau kamu?",
    history: [],
  });
  assert.equal(noCuriosity.stance, "bot_self_query");
  assert.match(noCuriosity.privateGuidance, /tidak punya rasa penasaran.*jangan menanyakan/i);
  assert.equal(noCuriosity.shouldAskFollowUp, false);
  database.close();
});

test("explicit and anaphoric topic closure mutes memory and goals locally", (t) => {
  const database = new Database(path.join(tempRoot, "mute.sqlite"));
  isolatedDatabase = database;
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 200_000 });
  const memory = { repository: brain.memoryRepository };
  for (const topic of ["tailwind", "crivea"]) {
    memory.repository.save("mute-owner", { id: `mem-${topic}`, content: `Saya sedang belajar ${topic}`, category: "general", importance: 3, createdAt: 1 });
    brain.goals.createGoal({ ownerId: "mute-owner", title: topic, description: `Belajar ${topic}`, allowedFallbackIds: [] });
  }
  database.exec("CREATE TABLE proactive_dispatches (dispatch_id TEXT PRIMARY KEY, owner_key TEXT, content TEXT, status TEXT, delivery_status TEXT, last_error_code TEXT, updated_at INTEGER)");
  database.prepare("INSERT INTO proactive_dispatches VALUES ('pending-tailwind','mute-owner','Lanjut bahas tailwind','pending','pending',NULL,0)").run();
  const first = brain.prepareCognitiveTurn({ userId: "mute-owner", message: "cukup dengan tailwind saya sudah bosan mendengarnya", history: [] });
  assert.ok(first.mutedTopics.includes("tailwind"));
  assert.equal(memory.repository.list("mute-owner").some((item) => /tailwind/i.test(item.content)), false);
  assert.equal(brain.goals.listGoals("mute-owner", { status: "active" }).some((goal) => /tailwind/i.test(goal.title)), false);
  assert.equal(database.prepare("SELECT status FROM proactive_dispatches WHERE dispatch_id='pending-tailwind'").get().status, "failed");
  const second = brain.prepareCognitiveTurn({ userId: "mute-owner", message: "crivea pun cukup bahas itu soalnya kedua hal tersebut sudah selesai", history: [
    { role: "user", content: "cukup dengan tailwind saya sudah bosan mendengarnya" },
  ] });
  assert.ok(second.mutedTopics.includes("tailwind"));
  assert.ok(second.mutedTopics.includes("crivea"));
  assert.equal(memory.repository.list("mute-owner").some((item) => /crivea/i.test(item.content)), false);
  assert.equal(brain.goals.listGoals("mute-owner", { status: "active" }).some((goal) => /crivea/i.test(goal.title)), false);
  assert.doesNotMatch(second.privateGuidance, /klarifikasi/i);
  database.close();
});

test("daily check-in disables challenge/risk injection and enforces direct reply anchor", (t) => {
  const database = new Database(path.join(tempRoot, "checkin.sqlite"));
  isolatedDatabase = database;
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 300_000 });
  brain.goals.createGoal({ ownerId: "checkin-owner", title: "Proyek rahasia", description: "Evaluasi risiko", allowedFallbackIds: [] });

  const state = brain.prepareCognitiveTurn({
    userId: "checkin-owner",
    message: "ya maaf baru balas saya baru sampai rmh",
    history: [{ role: "user", content: "Kita bahas rencana proyek tadi" }],
    memories: [{ id: "m1", ownerId: "checkin-owner", content: "Suka proyek sistem", status: "active" }],
  });

  assert.equal(state.messageType, "daily_checkin");
  assert.equal(state.isDailyCheckIn, true);
  assert.doesNotMatch(state.stance, /^(?:challenge|skeptical|risk_check)$/i);
  assert.equal(state.shouldAskFollowUp, false);
  assert.equal(state.curiosityPrompt, null);
  assert.equal(state.activeGoal, null);
  assert.equal(state.passiveTopicNote, null);
  assert.match(state.privateGuidance, /Tanggapi kabar atau aktivitas user sekarang secara langsung/i);

  const dec = brain.decisions.createDecision({
    ownerId: "checkin-owner",
    traceId: state.traceId,
    selectedOption: "challenge",
    alternatives: ["respond_naturally"],
    expectedOutcome: { responseGenerated: true },
    messageType: "daily_checkin",
  });
  assert.equal(dec.selected_option, "respond_naturally");

  const outcome = brain.outcomes.evaluateOutcome({
    ownerId: "checkin-owner",
    decisionId: dec.decision_id,
    observedOutcome: { responseGenerated: true },
  });
  assert.equal(outcome.evaluation_status, "matched");

  const assembled = new ContextAssembler().assemble({
    ownerId: "checkin-owner",
    message: "ya maaf baru balas saya baru sampai rmh",
    systemPrompt: "Policy base",
  });
  const fullPolicy = `${assembled.prioritySections[0].content}\n${assembled.prioritySections[1].content}`;
  assert.match(fullPolicy, /Tanggapi Isi Pesan Terakhir Terlebih Dahulu/);
  assert.match(fullPolicy, /Sesuaikan Nada dengan Konteks/);

  const personaBlock = buildLucyPersonaPriorityBlock();
  assert.doesNotMatch(personaBlock, /pede amat|risiko yang belum kamu hitung/i);
  assert.doesNotMatch(buildFallbackReply("ya maaf baru balas saya baru sampai rmh"), /pede amat|risiko yang belum kamu hitung/i);
  database.close();
});

test("fuzzy muted filter blocks Crevia when crivea is muted, memory-check injects SQLite facts, and responseText suppresses repeated emotes", (t) => {
  const database = new Database(path.join(tempRoot, "fuzzy-memcheck.sqlite"));
  isolatedDatabase = database;
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 400_000 });
  brain.memoryRepository.save("fuzzy-owner", {
    id: "mem-crevia",
    content: "Proyek Crevia sedang dikerjakan",
    category: "work",
    importance: 4,
    createdAt: 1,
  });
  brain.memoryRepository.muteTopic("fuzzy-owner", "crivea", 400_000);

  // 1. Fuzzy match blocks "Crevia" in active memory and curiosityEngine
  assert.equal(brain.memoryRepository.list("fuzzy-owner").some((item) => /crevia/i.test(item.content)), false);
  const curiosity = brain.curiosity.proposeQuestion({
    assembledContext: {
      memories: [{ id: "mem-crevia", ownerId: "fuzzy-owner", content: "Proyek Crevia" }],
      metadata: { ownerId: "fuzzy-owner", traceId: "trace-fuzzy-1", isSimpleChat: false, availableEvidenceIds: ["mem-crevia"] },
    },
    question: "Bagaimana kelanjutan Crevia?",
    knowledgeGap: "Status Crevia",
    relevanceScore: 0.9,
    now: 400_000,
  });
  assert.equal(curiosity.accepted, false);
  assert.equal(curiosity.reason, "muted_topic");

  // 2. "coba kamu cek" injects verified SQLite memory status without extra LLM call
  const checkState = brain.prepareCognitiveTurn({
    userId: "fuzzy-owner",
    message: "coba kamu cek",
    history: [{ role: "user", content: "kalau crevia bukannya kemarin sudah selesai?" }],
  });
  assert.equal(checkState.stance, "memory_check");
  assert.equal(checkState.isMemoryCheck, true);
  assert.match(checkState.memoryCheckSummary, /\[FAKTA MEMORI TERVERIFIKASI\]/);
  assert.match(checkState.memoryCheckSummary, /crivea/i);

  // 3. responseText suppresses repeated trailing emotes across consecutive assistant turns
  const cleaned = removeStageDirections("Sudah beres kok! ^_^", {
    recentAssistantReplies: ["Oke, aku cek dulu ya ^_^"],
  });
  assert.equal(cleaned, "Sudah beres kok!");
  database.close();
});

test("3-layer cognitive architecture: brainstorming_ide, hidden thought sanitization, and reaction learning with 1x LLM call", async (t) => {
  const database = new Database(path.join(tempRoot, "three-layer.sqlite"));
  isolatedDatabase = database;
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 500_000 });
  brain.memoryRepository.save("layer-owner", {
    id: "mem-crevia-2",
    content: "Proyek Crevia sedang dikerjakan",
    category: "work",
    importance: 4,
    createdAt: 1,
  });
  brain.memoryRepository.muteTopic("layer-owner", "Crevia", 500_000);

  // 1. brainstorming_ide + needs_concrete_ideas, suppress curiosity, hide muted Crevia
  const ideaState = brain.prepareCognitiveTurn({
    userId: "layer-owner",
    message: "mungkin sekarang mau fokus ke beberapa proyek untuk memperbagus portofolio kamu ad ide project bagus?",
    history: [],
    memories: brain.memoryRepository.list("layer-owner"),
  });
  assert.equal(ideaState.conversationPhase, "brainstorming_ide");
  assert.equal(ideaState.communicativeNeed, "needs_concrete_ideas");
  assert.equal(ideaState.shouldAskFollowUp, false);
  assert.equal(ideaState.curiosityPrompt, null);
  assert.doesNotMatch(ideaState.privateGuidance, /crevia/i);
  assert.match(ideaState.privateGuidance, /1–2 ide proyek konkret/i);

  // 2. Hidden <thought> sanitization (closed, unclosed, and normal text)
  const closed = extractThoughtAndSanitize("<thought>User minta ide proyek.\nHindari Crevia.</thought>Bikin aja dashboard monitoring API pakai Node.js.");
  assert.equal(closed.text, "Bikin aja dashboard monitoring API pakai Node.js.");
  assert.match(closed.thought, /Hindari Crevia/);

  const unclosed = extractThoughtAndSanitize("Coba bikin CLI tool.<thought>Ini kepotong di tengah");
  assert.equal(unclosed.text, "Coba bikin CLI tool.");
  assert.doesNotMatch(unclosed.text, /<thought>/i);

  const normal = removeStageDirections("Pesan normal tanpa tag thought.");
  assert.equal(normal, "Pesan normal tanpa tag thought.");

  // 3. Cross-turn friction reaction recorded in outcomeEvaluator & learningManager with 1x LLM call
  const frictionState = brain.prepareCognitiveTurn({
    userId: "layer-owner",
    message: "bukan itu, sudah selesai dari kemarin",
    history: [{ role: "assistant", content: "Gimana kabar Crevia?" }],
  });
  assert.equal(frictionState.reactionSignal, "friction");
  const recorded = brain.recordTurnOutcome({
    userId: "layer-owner",
    userMessage: "bukan itu, sudah selesai dari kemarin",
    assistantReply: "Iya, udah selesai. Nggak usah dibahas lagi.",
    brainState: frictionState,
    thought: "User koreksi, tutup topik.",
  });
  assert.equal(recorded.outcome.observedOutcome.reactionSignal, "friction");
  assert.equal(recorded.learningCandidate.proposedUpdate.approachScoreDelta, -1);

  let llmCalls = 0;
  const origGetProvider = aiService.getProvider.bind(aiService);
  aiService.getProvider = () => ({
    isAvailable: () => true,
    generateCompletion: async () => {
      llmCalls += 1;
      return "<thought>Jawab singkat.</thought>Bikin aja agen otomasi tugas harian pakai Node.js.";
    },
  });
  t.after(() => { aiService.getProvider = origGetProvider; });
  const res = await aiService.generateReply({
    userId: "layer-owner",
    message: "ada ide project bagus?",
    chatHistory: [],
  });
  assert.equal(llmCalls, 1);
  assert.equal(res.reply, "Bikin aja agen otomasi tugas harian pakai Node.js.");
  database.close();
});

test("direct questions set needs_direct_answer, suppress follow-up curiosity, and enforce answer-first anti-menu guidance", (t) => {
  const database = new Database(path.join(tempRoot, "direct-answer.sqlite"));
  isolatedDatabase = database;
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 600_000 });

  for (const message of [
    "maksud saya grid dan layout nya implementasinya dmn?",
    "maksud ku ke web?",
  ]) {
    const state = brain.prepareCognitiveTurn({
      userId: "direct-owner",
      message,
      history: [{ role: "user", content: "lagi bikin tampilan web" }],
      memories: [{ id: "m1", ownerId: "direct-owner", content: "Suka preferensi layout CSS", status: "active" }],
    });
    assert.equal(state.communicativeNeed, "needs_direct_answer");
    assert.equal(state.shouldAskFollowUp, false);
    assert.equal(state.curiosityPrompt, null);
    assert.match(state.privateGuidance, /BUKAN meminta ditanya balik/i);
    assert.match(state.privateGuidance, /menu pilihan A\/B/i);
  }
  database.close();
});

test("greetings route through dynamic sapaan_ringan and detect repeated_greeting", (t) => {
  const database = new Database(path.join(tempRoot, "greeting.sqlite"));
  isolatedDatabase = database;
  t.after(() => { if (database.open) database.close(); });
  ensureEvaluationSchema(database);
  const brain = new BrainOrchestrator({ database, now: () => 700_000 });

  const first = brain.prepareCognitiveTurn({
    userId: "greet-owner",
    message: "hi",
    history: [],
  });
  assert.equal(first.conversationPhase, "sapaan_ringan");
  assert.equal(first.greetingStreak, 1);
  assert.equal(first.isRepeatedGreeting, false);
  assert.match(first.privateGuidance, /Sapaan pertama/i);

  const second = brain.prepareCognitiveTurn({
    userId: "greet-owner",
    message: "halo",
    history: [
      { role: "user", content: "hi" },
      { role: "assistant", content: "Hai, ada apa?" },
    ],
  });
  assert.equal(second.conversationPhase, "sapaan_ringan");
  assert.equal(second.greetingStreak, 2);
  assert.equal(second.isRepeatedGreeting, true);
  assert.equal(second.stance, "repeated_greeting");
  assert.match(second.privateGuidance, /Sapaan ke-2 berturut-turut/i);

  const third = brain.prepareCognitiveTurn({
    userId: "greet-owner",
    message: "halo",
    history: [
      { role: "user", content: "hi" },
      { role: "assistant", content: "Hai, ada apa?" },
      { role: "user", content: "halo" },
      { role: "assistant", content: "Baru juga nyapa." },
    ],
  });
  assert.equal(third.greetingStreak, 3);
  assert.match(third.privateGuidance, /deadpan sangat singkat/i);
  database.close();
});

test.after(() => {
  if (isolatedDatabase?.open) isolatedDatabase.close();
  closeDatabase();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
