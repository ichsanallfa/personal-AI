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
const [{ BrainOrchestrator }, { ContextAssembler }, { ensureEvaluationSchema }, { buildLucyPersonaPriorityBlock }, { buildFallbackReply }, { closeDatabase }] = await Promise.all([
  import("../src/services/cognitive/brainOrchestrator.js"),
  import("../src/services/ai/contextAssembler.js"),
  import("../src/services/evaluation/evaluationSchema.js"),
  import("../src/config/constants.js"),
  import("../src/services/ai/fallbackResponder.js"),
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

test.after(() => {
  if (isolatedDatabase?.open) isolatedDatabase.close();
  closeDatabase();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
