import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import Database from "better-sqlite3";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-wp6-"));
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
process.env.SQLITE_DB_PATH = path.join(tempRoot, "wp6.sqlite");

const [
  { MemoryRepository },
  { GoalManager },
  { CuriosityEngine },
  { DecisionEngine },
  { OutcomeEvaluator },
  { LearningManager },
  { RuntimeManager },
  { ContextAssembler },
  { ReasoningService },
  { createProactiveOutbox },
  { ROLES },
  { authService },
  { aiService },
  { memoryService },
  { default: app },
  { db: storageDb },
] = await Promise.all([
  import("../src/services/memory/memoryRepository.js"),
  import("../src/services/cognitive/goalManager.js"),
  import("../src/services/cognitive/curiosityEngine.js"),
  import("../src/services/cognitive/decisionEngine.js"),
  import("../src/services/cognitive/outcomeEvaluator.js"),
  import("../src/services/cognitive/learningManager.js"),
  import("../src/services/runtime/runtimeManager.js"),
  import("../src/services/ai/contextAssembler.js"),
  import("../src/services/ai/reasoningService.js"),
  import("../src/services/ai/proactiveOutbox.js"),
  import("../src/config/constants.js"),
  import("../src/services/auth/authService.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/services/memory/memoryService.js"),
  import("../src/app.js"),
  import("../src/storage/sqliteStorage.js"),
]);

const db = new Database(path.join(tempRoot, "isolated-wp6.sqlite"));
db.pragma("foreign_keys = ON");
const memRepo = new MemoryRepository(db);

test("WP6 GoalManager enforces lifecycle transitions, owner isolation, active evidence, and D-08 separation", () => {
  const goalMgr = new GoalManager({ database: db });
  memRepo.save("owner-a", { id: "mem-a-1", content: "Belajar Rust", category: "work", importance: 4, createdAt: Date.now() });
  memRepo.save("owner-a", { id: "mem-a-del", content: "Deleted fact", category: "general", importance: 2, createdAt: Date.now() });
  memRepo.markLegacyDeleted("owner-a", "mem-a-del");
  memRepo.save("owner-b", { id: "mem-b-1", content: "Owner B secret", category: "personal_info", importance: 5, createdAt: Date.now() });

  // Rejects foreign & deleted evidence
  assert.throws(() => goalMgr.createGoal({ ownerId: "owner-a", title: "Bad", evidenceIds: ["mem-b-1"] }), /does not belong/i);
  assert.throws(() => goalMgr.createGoal({ ownerId: "owner-a", title: "Del", evidenceIds: ["mem-a-del"] }), /Deleted memory/i);

  const goal = goalMgr.createGoal({
    ownerId: "owner-a",
    title: "Master SQLite reliability",
    description: "Verify cognitive goal isolation",
    evidenceIds: ["mem-a-1"],
  });
  assert.ok(goal.goal_id.startsWith("goal_"));
  assert.equal(goal.status, "active");
  assert.deepEqual(goal.evidenceIds, ["mem-a-1"]);

  // Owner B cannot view or mutate Owner A's goal
  assert.equal(goalMgr.getGoal(goal.goal_id, "owner-b"), null);
  assert.throws(() => goalMgr.updateGoalProgress({ goalId: goal.goal_id, ownerId: "owner-b", progress: 50 }), /not found/i);

  // Valid lifecycle: active -> paused -> active -> completed
  const paused = goalMgr.transitionGoal({ goalId: goal.goal_id, ownerId: "owner-a", nextStatus: "paused" });
  assert.equal(paused.status, "paused");
  const resumed = goalMgr.transitionGoal({ goalId: goal.goal_id, ownerId: "owner-a", nextStatus: "active" });
  assert.equal(resumed.status, "active");
  const progressed = goalMgr.updateGoalProgress({ goalId: goal.goal_id, ownerId: "owner-a", progress: 80 });
  assert.equal(progressed.progress, 80);
  const completed = goalMgr.transitionGoal({ goalId: goal.goal_id, ownerId: "owner-a", nextStatus: "completed" });
  assert.equal(completed.status, "completed");
  assert.equal(completed.progress, 100);

  // Illegal transition completed -> active rejected
  assert.throws(() => goalMgr.transitionGoal({ goalId: goal.goal_id, ownerId: "owner-a", nextStatus: "active" }), /Illegal goal transition/i);

  // D-08: Goals remain separate from reminders & proactive_dispatches
  assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='reminders'").get(), undefined);
  assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='proactive_dispatches'").get(), undefined);
});

test("WP6 CuriosityEngine validates relevance threshold, privacy boundary, D-06 simple chat, and cooldown/proactive limits", () => {
  const outbox = createProactiveOutbox(db);
  const curiosity = new CuriosityEngine({ database: db, cooldownMs: 60_000, maxPerWindow: 2, windowMs: 300_000 });
  const assembler = new ContextAssembler();
  const reasoning = new ReasoningService();
  const baseTime = 2_000_000;

  // Low relevance (< 0.6) -> suppressed
  const ctx1 = assembler.assemble({ ownerId: "cur-owner", message: "apa ya", systemPrompt: "policy", memories: [] });
  const prop1 = reasoning.createProposal(ctx1, { hypothesis: "Need info", missingEvidence: true, suggestedQuestion: "Apa topiknya?" });
  const lowRel = curiosity.proposeQuestion({ assembledContext: ctx1, reasoningProposal: prop1, relevanceScore: 0.4, now: baseTime });
  assert.equal(lowRel.accepted, false);
  assert.equal(lowRel.status, "suppressed");
  assert.equal(lowRel.reason, "below_relevance_threshold");

  // Privacy leak (foreign memory in context) -> suppressed
  const foreignCtx = {
    memories: [{ id: "foreign-1", ownerId: "someone-else", content: "secret" }],
    metadata: { traceId: "tr-foreign", ownerId: "cur-owner", isSimpleChat: false, availableEvidenceIds: [] },
  };
  const privacyBlocked = curiosity.proposeQuestion({
    assembledContext: foreignCtx,
    question: "Kenapa rahasia?",
    relevanceScore: 0.9,
    now: baseTime + 100,
  });
  assert.equal(privacyBlocked.accepted, false);
  assert.equal(privacyBlocked.reason, "privacy_boundary_violation");

  // D-06 simple chat -> bypassed/suppressed
  const simpleCtx = assembler.assemble({ ownerId: "cur-owner", message: "Halo", systemPrompt: "policy", metadata: { simpleChat: true } });
  const simpleRes = curiosity.proposeQuestion({ assembledContext: simpleCtx, question: "Halo?", relevanceScore: 0.9, now: baseTime + 200 });
  assert.equal(simpleRes.accepted, false);
  assert.equal(simpleRes.reason, "simple_chat_bypass");

  // Valid proposal accepted & allocated cur_... ID
  const validRes = curiosity.proposeQuestion({
    assembledContext: ctx1,
    reasoningProposal: { ...prop1, chainOfThought: "SECRET_COT" },
    relevanceScore: 0.85,
    now: baseTime + 1000,
  });
  assert.equal(validRes.accepted, true);
  assert.ok(validRes.proposal.curiosity_id.startsWith("cur_"));
  assert.equal(validRes.proposal.status, "proposed");

  // Cooldown active -> suppressed
  const cooled = curiosity.proposeQuestion({
    assembledContext: ctx1,
    reasoningProposal: prop1,
    relevanceScore: 0.9,
    now: baseTime + 5000,
  });
  assert.equal(cooled.accepted, false);
  assert.equal(cooled.reason, "curiosity_cooldown_active");

  // Proactive active dispatch collision (D-08) -> suppressed even after cooldown
  outbox.enqueueThought({
    thoughtId: "t-cur-collide",
    ownerKey: "cur-owner",
    content: "active proactive",
    channels: [{ channel: "telegram", targetKey: "tg" }],
  });
  const collision = curiosity.proposeQuestion({
    assembledContext: ctx1,
    reasoningProposal: prop1,
    relevanceScore: 0.9,
    now: baseTime + 120_000,
  });
  assert.equal(collision.accepted, false);
  assert.equal(collision.reason, "proactive_dispatch_active");
});

test("WP6 DecisionEngine (D-04), OutcomeEvaluator, and LearningManager (no auto-mutation) integrate safely with WP5", async () => {
  const runtime = new RuntimeManager({ database: db });
  const goalMgr = new GoalManager({ database: db });
  const decEngine = new DecisionEngine({ database: db, approvalManager: runtime.approvalManager });
  const evaluator = new OutcomeEvaluator({ database: db });
  const learning = new LearningManager({ database: db });

  memRepo.save("owner-d", { id: "ev-d-1", content: "Telegram channel active", category: "work", importance: 4, createdAt: Date.now() });
  const goal = goalMgr.createGoal({ ownerId: "owner-d", title: "Deliver status update", evidenceIds: ["ev-d-1"] });

  let sideEffects = 0;
  runtime.actionExecutor.registerHandler("external_message", async ({ payload }) => {
    sideEffects += 1;
    if (payload.mode === "ambiguous") throw new Error("timeout_after_send");
    return { accepted: true, delivered: true, ack: payload.ack ?? true };
  });

  // 1. DecisionEngine creates decision with authoritative risk_level='high' and NEVER executes directly (D-04)
  const decision = decEngine.createDecision({
    ownerId: "owner-d",
    traceId: "tr-dec-1",
    goalId: goal.goal_id,
    selectedOption: "notify_via_telegram",
    alternatives: ["notify_via_telegram", "defer_notification"],
    evidenceIds: ["ev-d-1"],
    actionType: "external_message",
    expectedOutcome: { delivered: true, ack: true },
  });
  assert.ok(decision.decision_id.startsWith("dec_"));
  assert.equal(decision.risk_level, "high");
  assert.equal(decision.alternatives.length, 2);
  assert.equal(sideEffects, 0);

  // Hand off to WP5 RuntimeManager -> stops at awaiting_approval
  const handoff = decEngine.handOffToRuntime({
    decisionId: decision.decision_id,
    ownerId: "owner-d",
    actorRole: ROLES.OWNER,
    runtimeManager: runtime,
    actionType: "external_message",
    resourceKey: "telegram:owner-d",
    payload: { ack: false },
  });
  assert.equal(handoff.decision.status, "handed_off");
  assert.equal(handoff.runtime.operation.status, "awaiting_approval");
  assert.equal(sideEffects, 0);

  // Approve & execute -> technical action succeeded, but observed ack=false vs expected ack=true -> mismatched!
  const execRes = await runtime.approveAndResume({
    approvalId: handoff.runtime.approval.approval_id,
    ownerId: "owner-d",
    actorRole: ROLES.OWNER,
  });
  assert.equal(execRes.status, "completed");
  assert.equal(sideEffects, 1);

  const mismatchOutcome = evaluator.evaluateOutcome({
    ownerId: "owner-d",
    decisionId: decision.decision_id,
    operationId: execRes.operation.operation_id,
    attemptId: execRes.attemptId,
    actionResult: execRes,
    observedOutcome: execRes.result,
  });
  assert.ok(mismatchOutcome.outcome_id.startsWith("out_"));
  assert.equal(mismatchOutcome.evaluation_status, "mismatched");

  // 2. Matched outcome
  const matchedOutcome = evaluator.evaluateOutcome({
    ownerId: "owner-d",
    decisionId: decision.decision_id,
    actionResult: { status: "succeeded" },
    observedOutcome: { delivered: true, ack: true },
  });
  assert.equal(matchedOutcome.evaluation_status, "matched");

  // 3. Unknown action outcome (D-09) stays unknown (never matched)
  const unknownOutcome = evaluator.evaluateOutcome({
    ownerId: "owner-d",
    decisionId: decision.decision_id,
    actionResult: { status: "unknown", operationalHold: true },
    observedOutcome: { delivered: true, ack: true },
  });
  assert.equal(unknownOutcome.evaluation_status, "unknown");

  // 4. LearningManager creates pending_review candidate without mutating coreMemory or memory_records
  const coreBefore = JSON.stringify(memoryService.getCoreMemory());
  const recordsBefore = db.prepare("SELECT COUNT(*) AS n FROM memory_versions WHERE owner_id='owner-d'").get().n;

  assert.throws(() => learning.createCandidate({
    ownerId: "owner-d",
    outcomeId: mismatchOutcome.outcome_id,
    evidenceIds: ["ev-d-1"],
    proposedUpdate: { coreMemory: { mutate: true } },
  }), /forbidden/i);

  const candidate = learning.createCandidate({
    ownerId: "owner-d",
    outcomeId: mismatchOutcome.outcome_id,
    evidenceIds: ["ev-d-1"],
    proposedUpdate: { note: "Require explicit ack check", chainOfThought: "HIDDEN" },
  });
  assert.ok(candidate.candidate_id.startsWith("cand_"));
  assert.equal(candidate.status, "pending_review");
  assert.equal(candidate.proposedUpdate.chainOfThought, undefined);

  assert.equal(JSON.stringify(memoryService.getCoreMemory()), coreBefore);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM memory_versions WHERE owner_id='owner-d'").get().n, recordsBefore);

  // Only OWNER can review; approving does not auto-mutate coreMemory
  assert.throws(() => learning.reviewCandidate({
    candidateId: candidate.candidate_id,
    ownerId: "owner-d",
    actorRole: ROLES.ALLOWED,
    decision: "approved",
  }), /owner/i);
  const reviewed = learning.reviewCandidate({
    candidateId: candidate.candidate_id,
    ownerId: "owner-d",
    actorRole: ROLES.OWNER,
    decision: "approved",
  });
  assert.equal(reviewed.updated, true);
  assert.equal(reviewed.candidate.status, "approved");
  assert.equal(JSON.stringify(memoryService.getCoreMemory()), coreBefore);
});

test("WP6 aiService keeps simple chat lightweight (1 LLM call) and triggers cognitive proposal on non-simple chat", async () => {
  let llmCalls = 0;
  const providerName = `wp6-test-provider-${Date.now()}`;
  aiService.providers[providerName] = {
    name: providerName,
    isAvailable: () => true,
    generateCompletion: async () => {
      llmCalls += 1;
      return "Halo juga!";
    },
  };
  try {
    await aiService.generateReply({ userId: "wp6-simple-user", userRole: ROLES.USER, message: "Halo", preferredProvider: providerName });
    assert.equal(llmCalls, 1);

    const beforeDecisions = storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_decisions WHERE owner_id='wp6-complex-user'").get().n;
    await aiService.generateReply({
      userId: "wp6-complex-user",
      userRole: ROLES.USER,
      message: "Tolong jelaskan rencana belajar arsitektur SQLite yang paling aman",
      preferredProvider: providerName,
    });
    const afterDecisions = storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_decisions WHERE owner_id='wp6-complex-user'").get().n;
    assert.equal(afterDecisions, beforeDecisions + 1);
  } finally {
    delete aiService.providers[providerName];
  }
});

test("WP6 cognitive HTTP routes enforce auth, owner role, goal CRUD, decision/outcome inspection, and candidate review", async (t) => {
  const server = http.createServer(app).listen(0);
  t.after(() => server.close());
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/cognitive`;

  // Unauthenticated -> 401
  assert.equal((await fetch(`${baseUrl}/goals`)).status, 401);

  // Non-owner -> 403
  const userToken = authService.generateToken({ userId: "regular_user", role: ROLES.USER, platform: "web" });
  assert.equal((await fetch(`${baseUrl}/goals`, { headers: { Authorization: `Bearer ${userToken}` } })).status, 403);

  const ownerToken = authService.generateToken({ userId: "owner_alfaa", role: ROLES.OWNER, platform: "web" });
  const headers = { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" };

  // Create & update goal
  const createRes = await fetch(`${baseUrl}/goals`, {
    method: "POST",
    headers,
    body: JSON.stringify({ title: "HTTP Goal", description: "Via API" }),
  });
  assert.equal(createRes.status, 201);
  const createdGoal = (await createRes.json()).data;
  assert.ok(createdGoal.goal_id.startsWith("goal_"));

  const patchRes = await fetch(`${baseUrl}/goals/${createdGoal.goal_id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ progress: 50 }),
  });
  assert.equal(patchRes.status, 200);
  assert.equal((await patchRes.json()).data.progress, 50);

  // Seed decision, outcome, and learning candidate on storageDb for owner_alfaa, then inspect & review via HTTP
  const dec = new DecisionEngine({ database: storageDb }).createDecision({
    ownerId: "owner_alfaa",
    traceId: "tr-http-1",
    goalId: createdGoal.goal_id,
    selectedOption: "opt-a",
    alternatives: ["opt-a", "opt-b"],
    expectedOutcome: { ok: true },
  });

  const completeRes = await fetch(`${baseUrl}/goals/${createdGoal.goal_id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ status: "completed" }),
  });
  assert.equal(completeRes.status, 200);
  assert.equal((await completeRes.json()).data.status, "completed");
  const out = new OutcomeEvaluator({ database: storageDb }).evaluateOutcome({
    ownerId: "owner_alfaa",
    decisionId: dec.decision_id,
    actionResult: { status: "succeeded" },
    observedOutcome: { ok: true },
  });
  const cand = new LearningManager({ database: storageDb }).createCandidate({
    ownerId: "owner_alfaa",
    outcomeId: out.outcome_id,
    proposedUpdate: { ruleHint: "Keep opt-a" },
  });

  const decRes = await fetch(`${baseUrl}/decisions/${dec.decision_id}`, { headers });
  assert.equal(decRes.status, 200);
  assert.equal((await decRes.json()).data.decision_id, dec.decision_id);

  const outRes = await fetch(`${baseUrl}/outcomes/${out.outcome_id}`, { headers });
  assert.equal(outRes.status, 200);
  assert.equal((await outRes.json()).data.evaluation_status, "matched");

  const approveRes = await fetch(`${baseUrl}/learning-candidates/${cand.candidate_id}/approve`, {
    method: "POST",
    headers,
  });
  assert.equal(approveRes.status, 200);
  assert.equal((await approveRes.json()).data.candidate.status, "approved");
});

test.after(() => {
  if (db.open) db.close();
  if (storageDb.open) storageDb.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
