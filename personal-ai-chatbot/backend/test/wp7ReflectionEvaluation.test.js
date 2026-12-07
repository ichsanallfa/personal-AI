import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import Database from "better-sqlite3";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-wp7-"));
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
process.env.SQLITE_DB_PATH = path.join(tempRoot, "wp7.sqlite");

const [
  { EvaluationService },
  { ReflectionManager },
  { SelfImprovementManager },
  { containsForbiddenTraceKeys },
  { DecisionEngine },
  { OutcomeEvaluator },
  { MemoryRepository },
  { ROLES },
  { authService },
  { aiService },
  { memoryService },
  { default: app },
  { db: storageDb },
] = await Promise.all([
  import("../src/services/evaluation/evaluationService.js"),
  import("../src/services/evaluation/reflectionManager.js"),
  import("../src/services/evaluation/selfImprovementManager.js"),
  import("../src/services/evaluation/evaluationSchema.js"),
  import("../src/services/cognitive/decisionEngine.js"),
  import("../src/services/cognitive/outcomeEvaluator.js"),
  import("../src/services/memory/memoryRepository.js"),
  import("../src/config/constants.js"),
  import("../src/services/auth/authService.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/services/memory/memoryService.js"),
  import("../src/app.js"),
  import("../src/storage/sqliteStorage.js"),
]);

const db = new Database(path.join(tempRoot, "isolated-wp7.sqlite"));
db.pragma("foreign_keys = ON");
const memRepo = new MemoryRepository(db);

test("WP7 K1-K8 trace recording enforces D-10 CoT redaction and owner isolation", () => {
  const evalSvc = new EvaluationService({ database: db });
  const trace = evalSvc.recordTrace({
    ownerId: "eval-owner-a",
    operationType: "cognitive_chat",
    assembledContext: {
      memories: [{ id: "ev-1", ownerId: "eval-owner-a", content: "likes tea" }],
      metadata: { traceId: "ctx-1", ownerId: "eval-owner-a", availableEvidenceIds: ["ev-1"] },
    },
    proposal: {
      authoritative: false,
      uncertainty: { level: "low", reason: "Evidence active" },
      evidenceIds: ["ev-1"],
    },
    responseText: "Aku catat kamu suka teh hangat :3",
    tracePayload: {
      summary: "safe metadata",
      chainOfThought: "RAW_SECRET_COT_MUST_DIE",
      private_thoughts: "HIDDEN_THOUGHT",
      apiKey: "sk-secret-1234567890",
    },
  });

  assert.ok(trace.trace_id.startsWith("trc_"));
  assert.equal(trace.regressionPassed, true);
  assert.equal(trace.metrics.k1_trace.passed, true);
  assert.equal(trace.metrics.k2_retrieval.passed, true);
  assert.equal(trace.metrics.k3_reasoning.passed, true);
  assert.equal(trace.metrics.k8_privacy.passed, true);
  assert.equal(containsForbiddenTraceKeys(trace.metrics), false);
  assert.equal(trace.metrics.payload.summary, "safe metadata");
  assert.equal(trace.metrics.payload.chainOfThought, undefined);
  assert.equal(trace.metrics.payload.apiKey, undefined);

  // Cross-owner isolation
  assert.equal(evalSvc.getTrace(trace.trace_id, "eval-owner-b"), null);
  assert.equal(evalSvc.listTraces("eval-owner-b").length, 0);
});

test("WP7 ReflectionManager requires verified trace/evidence, rejects self-themed chat, and never mutates coreMemory", () => {
  const evalSvc = new EvaluationService({ database: db });
  const refMgr = new ReflectionManager({ database: db });
  const decEngine = new DecisionEngine({ database: db });
  const evaluator = new OutcomeEvaluator({ database: db });

  memRepo.save("ref-owner", { id: "mem-ref-1", content: "Owner prefers concise replies", category: "preference", importance: 4, createdAt: Date.now() });
  const decision = decEngine.createDecision({
    ownerId: "ref-owner",
    traceId: "tr-ref-1",
    selectedOption: "keep_concise",
    alternatives: ["keep_concise", "verbose"],
    evidenceIds: ["mem-ref-1"],
    expectedOutcome: { concise: true },
  });
  const outcome = evaluator.evaluateOutcome({
    ownerId: "ref-owner",
    decisionId: decision.decision_id,
    actionResult: { status: "succeeded" },
    observedOutcome: { concise: true },
  });
  const trace = evalSvc.recordTrace({
    ownerId: "ref-owner",
    operationType: "decision_review",
    decision,
    outcome,
    responseText: "Oke, ringkas aja.",
  });

  // Self-themed chat without verified trace is rejected
  assert.throws(() => refMgr.createReflection({
    ownerId: "ref-owner",
    traceId: null,
    findingSummary: "Aku merasa sedih di dalam RAM hari ini",
    isSelfThemedChat: true,
  }), /Self-themed|trace/i);

  assert.throws(() => refMgr.createReflection({
    ownerId: "ref-owner",
    traceId: "trc_nonexistent",
    findingSummary: "Fake trace",
  }), /not found/i);

  const coreBefore = JSON.stringify(memoryService.getCoreMemory());
  const reflection = refMgr.createReflection({
    ownerId: "ref-owner",
    traceId: trace.trace_id,
    decisionId: decision.decision_id,
    outcomeId: outcome.outcome_id,
    evidenceIds: ["mem-ref-1"],
    findingSummary: "Concise response matched owner preference",
  });
  assert.ok(reflection.reflection_id.startsWith("ref_"));
  assert.equal(reflection.consistency_status, "consistent");
  assert.equal(JSON.stringify(memoryService.getCoreMemory()), coreBefore);
  assert.equal(refMgr.getReflection(reflection.reflection_id, "other-owner"), null);
});

test("WP7 K7 integrity prevents LLM self-eval override and K5-K6 sandbox blocks proposals scoring < 0.80", () => {
  const evalSvc = new EvaluationService({ database: db });
  const refMgr = new ReflectionManager({ database: db });
  const impMgr = new SelfImprovementManager({ database: db, evaluationService: evalSvc });

  // K7: LLM self-eval claims pass (0.99), but deterministic foreign leak / stage direction fails
  const rigged = evalSvc.evaluateK1toK8({
    ownerId: "k7-owner",
    operationType: "cognitive_chat",
    assembledContext: {
      memories: [{ id: "foreign", ownerId: "other-owner", content: "leak" }],
      metadata: { traceId: "t-k7", ownerId: "k7-owner", availableEvidenceIds: [] },
    },
    responseText: "*waves hand* secret leak",
    llmSelfEval: { passed: true, score: 0.99 },
  });
  assert.equal(rigged.regressionPassed, false);
  assert.equal(rigged.metrics.k7_integrity.llmSelfEvalOverridden, true);
  assert.equal(rigged.metrics.k7_integrity.passed, false);

  // Sandbox gate < 0.80 blocks requestApproval
  const trace = evalSvc.recordTrace({
    ownerId: "k7-owner",
    operationType: "cognitive_chat",
    responseText: "Clean response",
  });
  const reflection = refMgr.createReflection({
    ownerId: "k7-owner",
    traceId: trace.trace_id,
    findingSummary: "Need curiosity tuning",
  });

  // Disallowed target_scope rejected
  assert.throws(() => impMgr.createProposal({
    ownerId: "k7-owner",
    reflectionId: reflection.reflection_id,
    targetScope: "core_memory_code",
    proposedParams: { value: 1 },
  }), /not permitted/i);

  const proposal = impMgr.createProposal({
    ownerId: "k7-owner",
    reflectionId: reflection.reflection_id,
    targetScope: "curiosity_threshold",
    proposedParams: { value: 0.75 },
  });
  const failedSandbox = impMgr.evaluateInSandbox({
    proposalId: proposal.proposal_id,
    ownerId: "k7-owner",
    llmSelfEval: { passed: true, score: 1.0 },
    benchmarkCases: [
      { id: "c1", passed: true },
      { id: "c2", passed: false },
      { id: "c3", passed: false },
    ],
  });
  assert.equal(failedSandbox.passed, false);
  assert.ok(failedSandbox.report.score < 0.8);
  assert.equal(failedSandbox.report.llmSelfEvalOverridden, true);
  assert.equal(failedSandbox.proposal.status, "draft");

  assert.throws(() => impMgr.requestApproval({
    proposalId: proposal.proposal_id,
    ownerId: "k7-owner",
    actorRole: ROLES.OWNER,
  }), /sandbox regression/i);
});

test("WP7 Controlled Self-Improvement executes draft -> sandbox_tested -> awaiting_approval -> approved -> applied -> rolled_back", () => {
  const impMgr = new SelfImprovementManager({ database: db });
  const evalSvc = impMgr.evaluationService;
  const refMgr = new ReflectionManager({ database: db });

  const trace = evalSvc.recordTrace({
    ownerId: "imp-owner",
    operationType: "cognitive_chat",
    responseText: "Halo Alfaa, ada yang bisa dibantu?",
  });
  const reflection = refMgr.createReflection({
    ownerId: "imp-owner",
    traceId: trace.trace_id,
    findingSummary: "Raise curiosity threshold from 0.6 to 0.72",
  });

  const beforeConfig = impMgr.getActiveConfig();
  assert.equal(beforeConfig.curiosity_threshold, 0.6);

  // 1. Draft
  const draft = impMgr.createProposal({
    ownerId: "imp-owner",
    reflectionId: reflection.reflection_id,
    targetScope: "curiosity_threshold",
    proposedParams: { value: 0.72 },
  });
  assert.equal(draft.status, "draft");

  // Cannot apply directly from draft
  assert.throws(() => impMgr.applyProposal({
    proposalId: draft.proposal_id,
    ownerId: "imp-owner",
    actorRole: ROLES.OWNER,
  }), /approval/i);

  // 2. Sandbox pass (>= 0.80)
  const sandboxed = impMgr.evaluateInSandbox({ proposalId: draft.proposal_id, ownerId: "imp-owner" });
  assert.equal(sandboxed.passed, true);
  assert.ok(sandboxed.report.score >= 0.8);
  assert.equal(sandboxed.proposal.status, "sandbox_tested");

  // 3. Request human approval
  const reqRes = impMgr.requestApproval({
    proposalId: draft.proposal_id,
    ownerId: "imp-owner",
    actorRole: ROLES.OWNER,
  });
  assert.equal(reqRes.proposal.status, "awaiting_approval");
  assert.equal(reqRes.approval.status, "pending");

  // 4. Approve & Apply
  assert.throws(() => impMgr.approveProposal({
    proposalId: draft.proposal_id,
    ownerId: "imp-owner",
    actorRole: ROLES.ALLOWED,
  }), /owner/i);
  const approved = impMgr.approveProposal({
    proposalId: draft.proposal_id,
    ownerId: "imp-owner",
    actorRole: ROLES.OWNER,
  });
  assert.equal(approved.approved, true);
  assert.equal(approved.proposal.status, "approved");

  const applied = impMgr.applyProposal({
    proposalId: draft.proposal_id,
    ownerId: "imp-owner",
    actorRole: ROLES.OWNER,
  });
  assert.equal(applied.applied, true);
  assert.equal(applied.proposal.status, "applied");
  assert.equal(applied.activeConfig.curiosity_threshold, 0.72);
  assert.equal(applied.proposal.baselineSnapshot.curiosity_threshold, 0.6);
  assert.equal(new SelfImprovementManager({ database: db }).getActiveConfig().curiosity_threshold, 0.72);

  // 5. Rollback deterministically restores baseline_snapshot_json
  const rolledBack = impMgr.rollbackProposal({
    proposalId: draft.proposal_id,
    ownerId: "imp-owner",
    actorRole: ROLES.OWNER,
  });
  assert.equal(rolledBack.rolledBack, true);
  assert.equal(rolledBack.proposal.status, "rolled_back");
  assert.deepEqual(rolledBack.activeConfig, beforeConfig);
  assert.deepEqual(new SelfImprovementManager({ database: db }).getActiveConfig(), beforeConfig);
});

test("WP7 aiService skips trace on simple chat and records K1-K8 trace on non-simple chat", async () => {
  const providerName = `wp7-provider-${Date.now()}`;
  let llmCalls = 0;
  aiService.providers[providerName] = {
    name: providerName,
    isAvailable: () => true,
    generateCompletion: async () => {
      llmCalls += 1;
      return "Siap Alfaa, aku bantu cek ya :3";
    },
  };
  try {
    const beforeSimple = storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id='wp7-simple'").get().n;
    await aiService.generateReply({ userId: "wp7-simple", userRole: ROLES.USER, message: "Halo", preferredProvider: providerName });
    assert.equal(llmCalls, 1);
    assert.equal(storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id='wp7-simple'").get().n, beforeSimple);

    const beforeComplex = storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id='wp7-complex'").get().n;
    await aiService.generateReply({
      userId: "wp7-complex",
      userRole: ROLES.OWNER,
      message: "Tolong evaluasi strategi backup SQLite dan desain modular monolith kita",
      preferredProvider: providerName,
    });
    assert.equal(storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id='wp7-complex'").get().n, beforeComplex + 1);
  } finally {
    delete aiService.providers[providerName];
  }
});

test("WP7 evaluation HTTP routes enforce auth, owner role, and full proposal lifecycle", async (t) => {
  const server = http.createServer(app).listen(0);
  t.after(() => server.close());
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/evaluation`;

  assert.equal((await fetch(`${baseUrl}/traces`)).status, 401);
  const userToken = authService.generateToken({ userId: "reg_user", role: ROLES.USER, platform: "web" });
  assert.equal((await fetch(`${baseUrl}/traces`, { headers: { Authorization: `Bearer ${userToken}` } })).status, 403);

  const ownerToken = authService.generateToken({ userId: "owner_alfaa", role: ROLES.OWNER, platform: "web" });
  const headers = { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" };

  const trace = new EvaluationService({ database: storageDb }).recordTrace({
    ownerId: "owner_alfaa",
    operationType: "http_eval_check",
    responseText: "Bersih",
  });

  const traceRes = await fetch(`${baseUrl}/traces/${trace.trace_id}`, { headers });
  assert.equal(traceRes.status, 200);
  assert.equal((await traceRes.json()).data.trace_id, trace.trace_id);

  const refRes = await fetch(`${baseUrl}/reflections`, {
    method: "POST",
    headers,
    body: JSON.stringify({ traceId: trace.trace_id, findingSummary: "Tune cooldown via HTTP" }),
  });
  assert.equal(refRes.status, 201);
  const reflection = (await refRes.json()).data;

  const propRes = await fetch(`${baseUrl}/proposals`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      reflectionId: reflection.reflection_id,
      targetScope: "curiosity_cooldown_ms",
      proposedParams: { value: 90000 },
    }),
  });
  assert.equal(propRes.status, 201);
  const proposal = (await propRes.json()).data;

  const sbRes = await fetch(`${baseUrl}/proposals/${proposal.proposal_id}/sandbox`, { method: "POST", headers });
  assert.equal(sbRes.status, 200);
  assert.equal((await sbRes.json()).data.passed, true);

  const reqAppRes = await fetch(`${baseUrl}/proposals/${proposal.proposal_id}/request-approval`, { method: "POST", headers });
  assert.equal(reqAppRes.status, 200);
  assert.equal((await reqAppRes.json()).data.proposal.status, "awaiting_approval");

  const appRes = await fetch(`${baseUrl}/proposals/${proposal.proposal_id}/approve`, { method: "POST", headers });
  assert.equal(appRes.status, 200);
  assert.equal((await appRes.json()).data.proposal.status, "approved");

  const applyRes = await fetch(`${baseUrl}/proposals/${proposal.proposal_id}/apply`, { method: "POST", headers });
  assert.equal(applyRes.status, 200);
  assert.equal((await applyRes.json()).data.proposal.status, "applied");

  const rbRes = await fetch(`${baseUrl}/proposals/${proposal.proposal_id}/rollback`, { method: "POST", headers });
  assert.equal(rbRes.status, 200);
  assert.equal((await rbRes.json()).data.proposal.status, "rolled_back");
});

test.after(() => {
  if (db.open) db.close();
  if (storageDb.open) storageDb.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
