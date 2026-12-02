import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-wp8-"));
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
process.env.SQLITE_DB_PATH = path.join(tempRoot, "wp8.sqlite");

const [
  { config },
  { ROLES },
  { memoryService },
  { MemoryRepository },
  { ContextAssembler },
  { ReasoningService },
  { ProposalValidator },
  { OutboundDeliveryAdapter },
  { createProactiveOutbox },
  { ReminderService },
  { RuntimeManager },
  { GoalManager },
  { DecisionEngine },
  { OutcomeEvaluator },
  { LearningManager },
  { EvaluationService },
  { ReflectionManager },
  { SelfImprovementManager },
  { containsForbiddenTraceKeys },
  { aiService },
  { db: storageDb, readDocument },
] = await Promise.all([
  import("../src/config/env.js"),
  import("../src/config/constants.js"),
  import("../src/services/memory/memoryService.js"),
  import("../src/services/memory/memoryRepository.js"),
  import("../src/services/ai/contextAssembler.js"),
  import("../src/services/ai/reasoningService.js"),
  import("../src/services/ai/proposalValidator.js"),
  import("../src/services/ai/outboundDeliveryAdapter.js"),
  import("../src/services/ai/proactiveOutbox.js"),
  import("../src/services/reminder/reminderService.js"),
  import("../src/services/runtime/runtimeManager.js"),
  import("../src/services/cognitive/goalManager.js"),
  import("../src/services/cognitive/decisionEngine.js"),
  import("../src/services/cognitive/outcomeEvaluator.js"),
  import("../src/services/cognitive/learningManager.js"),
  import("../src/services/evaluation/evaluationService.js"),
  import("../src/services/evaluation/reflectionManager.js"),
  import("../src/services/evaluation/selfImprovementManager.js"),
  import("../src/services/evaluation/evaluationSchema.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/storage/sqliteStorage.js"),
]);

const { USER_MEMORY_FILE } = await import("../src/config/paths.js");
const db = new Database(path.join(tempRoot, "isolated-wp8.sqlite"));
db.pragma("foreign_keys = ON");

test("WP8 E2E cognitive & action chain spans WP1 -> WP2 -> WP3 -> WP6 -> WP5/WP4 -> WP6 -> WP7", async () => {
  const ownerId = `wp8-owner-${Date.now()}`;

  // WP1: Store owner memory under normalized cutover authority
  const memRepo = new MemoryRepository(db);
  const savedMem = memRepo.save(ownerId, {
    id: "mem_wp8_1",
    content: "Alfaa prefers Telegram alerts for deployment checks",
    category: "preference",
    importance: 5,
    createdAt: Date.now(),
  });
  assert.equal(memRepo.list(ownerId).length, 1);

  // WP2: Assemble bounded context
  const assembler = new ContextAssembler({ budget: { memories: 1000, history: 1000, turns: 4 } });
  const context = assembler.assemble({
    ownerId,
    message: "Kirim ringkasan status sistem ke Telegram",
    systemPrompt: "policy",
    memories: memRepo.list(ownerId),
  });
  assert.deepEqual(context.metadata.availableEvidenceIds, [savedMem.id]);

  // WP3: Reasoning produces non-authoritative proposal validated against context
  const reasoning = new ReasoningService();
  const validator = new ProposalValidator();
  const candidate = reasoning.createProposal(context, {
    hypothesis: "Send Telegram deployment summary",
    evidenceIds: [savedMem.id],
    confidence: 0.9,
  });
  const validated = validator.validate(candidate, context);
  assert.equal(validated.valid, true);
  assert.equal(validated.proposal.authoritative, false);

  // WP6: Goal & Decision (D-04 separated from execution)
  const goalMgr = new GoalManager({ database: db });
  const runtime = new RuntimeManager({ database: db });
  const decEngine = new DecisionEngine({ database: db, approvalManager: runtime.approvalManager });
  const evaluator = new OutcomeEvaluator({ database: db });
  const learning = new LearningManager({ database: db });

  let outboundCount = 0;
  runtime.actionExecutor.registerHandler("external_message", async ({ payload }) => {
    outboundCount += 1;
    return { accepted: true, delivered: true, channel: payload.channel };
  });

  const goal = goalMgr.createGoal({
    ownerId,
    title: "Confirm deployment alert",
    evidenceIds: [savedMem.id],
  });
  const decision = decEngine.createDecision({
    ownerId,
    traceId: context.metadata.traceId,
    goalId: goal.goal_id,
    selectedOption: "dispatch_telegram_alert",
    alternatives: ["dispatch_telegram_alert", "defer"],
    evidenceIds: [savedMem.id],
    actionType: "external_message",
    expectedOutcome: { delivered: true, channel: "telegram" },
  });
  assert.equal(decision.risk_level, "high");
  assert.equal(outboundCount, 0);

  // WP5 + WP4: Hand off to RuntimeManager -> ApprovalManager -> ActionExecutor + Adapter Latch
  const handoff = decEngine.handOffToRuntime({
    decisionId: decision.decision_id,
    ownerId,
    actorRole: ROLES.OWNER,
    runtimeManager: runtime,
    actionType: "external_message",
    resourceKey: `telegram:${ownerId}`,
    payload: { channel: "telegram", text: "System healthy" },
  });
  assert.equal(handoff.runtime.operation.status, "awaiting_approval");
  assert.equal(outboundCount, 0);

  const execRes = await runtime.approveAndResume({
    approvalId: handoff.runtime.approval.approval_id,
    ownerId,
    actorRole: ROLES.OWNER,
  });
  assert.equal(execRes.status, "completed");
  assert.equal(outboundCount, 1);
  assert.equal(
    db.prepare("SELECT state FROM adapter_latches WHERE attempt_id=?").get(execRes.adapterAttemptId).state,
    "completed"
  );

  // WP6: Outcome evaluation & pending_review learning candidate (no auto-mutation)
  const outcome = evaluator.evaluateOutcome({
    ownerId,
    decisionId: decision.decision_id,
    operationId: execRes.operation.operation_id,
    attemptId: execRes.attemptId,
    actionResult: execRes,
    observedOutcome: execRes.result,
  });
  assert.equal(outcome.evaluation_status, "matched");

  const cand = learning.createCandidate({
    ownerId,
    outcomeId: outcome.outcome_id,
    evidenceIds: [savedMem.id],
    proposedUpdate: { note: "Telegram alert succeeded cleanly" },
  });
  assert.equal(cand.status, "pending_review");

  // WP7: K1-K8 redacted trace, evidence-backed reflection, and self-improvement apply + rollback
  const evalSvc = new EvaluationService({ database: db });
  const refMgr = new ReflectionManager({ database: db });
  const impMgr = new SelfImprovementManager({ database: db, evaluationService: evalSvc });

  const trace = evalSvc.recordTrace({
    ownerId,
    operationType: "e2e_cognitive_action",
    assembledContext: context,
    proposal: validated.proposal,
    decision,
    outcome,
    responseText: "Status sistem sudah dikirim ke Telegram :3",
    tracePayload: { chainOfThought: "PRIVATE_COT_STRIPPED", operationId: execRes.operation.operation_id },
  });
  assert.equal(trace.regressionPassed, true);
  assert.equal(containsForbiddenTraceKeys(trace.metrics), false);

  const reflection = refMgr.createReflection({
    ownerId,
    traceId: trace.trace_id,
    decisionId: decision.decision_id,
    outcomeId: outcome.outcome_id,
    evidenceIds: [savedMem.id],
    findingSummary: "End-to-end delivery matched expectations",
  });
  const prop = impMgr.createProposal({
    ownerId,
    reflectionId: reflection.reflection_id,
    targetScope: "reflection_cadence",
    proposedParams: { value: 5 },
  });
  const sb = impMgr.evaluateInSandbox({ proposalId: prop.proposal_id, ownerId });
  assert.equal(sb.passed, true);
  impMgr.requestApproval({ proposalId: prop.proposal_id, ownerId, actorRole: ROLES.OWNER });
  impMgr.approveProposal({ proposalId: prop.proposal_id, ownerId, actorRole: ROLES.OWNER });
  const applied = impMgr.applyProposal({ proposalId: prop.proposal_id, ownerId, actorRole: ROLES.OWNER });
  assert.equal(applied.activeConfig.reflection_cadence, 5);
  const rolledBack = impMgr.rollbackProposal({ proposalId: prop.proposal_id, ownerId, actorRole: ROLES.OWNER });
  assert.equal(rolledBack.activeConfig.reflection_cadence, 10);

  goalMgr.transitionGoal({ goalId: goal.goal_id, ownerId, nextStatus: "completed" });
  assert.equal(goalMgr.getGoal(goal.goal_id, ownerId).status, "completed");
});

test("WP8 Simple Chat fast path (D-06) runs 1 LLM call and skips heavy cognitive/runtime pipelines", async () => {
  const userId = `wp8-simple-${Date.now()}`;
  const providerName = `wp8-simple-provider-${Date.now()}`;
  let llmCalls = 0;
  aiService.providers[providerName] = {
    name: providerName,
    isAvailable: () => true,
    generateCompletion: async () => {
      llmCalls += 1;
      return "Halo Alfaa!";
    },
  };

  try {
    const opsBefore = storageDb.prepare("SELECT COUNT(*) AS n FROM runtime_operations WHERE owner_id=?").get(userId).n;
    const decBefore = storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_decisions WHERE owner_id=?").get(userId).n;
    const trcBefore = storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id=?").get(userId).n;

    const result = await aiService.generateReply({
      userId,
      userRole: ROLES.OWNER,
      message: "Halo",
      preferredProvider: providerName,
    });
    assert.equal(result.reply, "Halo Alfaa!");
    assert.equal(llmCalls, 1);
    assert.equal(storageDb.prepare("SELECT COUNT(*) AS n FROM runtime_operations WHERE owner_id=?").get(userId).n, opsBefore);
    assert.equal(storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_decisions WHERE owner_id=?").get(userId).n, decBefore);
    assert.equal(storageDb.prepare("SELECT COUNT(*) AS n FROM cognitive_traces WHERE owner_id=?").get(userId).n, trcBefore);
  } finally {
    delete aiService.providers[providerName];
  }
});

test("WP8 Security, authority, D-09 fail-closed, and D-10 privacy boundaries hold across layers", async () => {
  const runtime = new RuntimeManager({ database: db });
  const goalMgr = new GoalManager({ database: db });
  const decEngine = new DecisionEngine({ database: db, approvalManager: runtime.approvalManager });
  const evalSvc = new EvaluationService({ database: db });
  const refMgr = new ReflectionManager({ database: db });

  const ownerA = "wp8-sec-a";
  const ownerB = "wp8-sec-b";
  const goalA = goalMgr.createGoal({ ownerId: ownerA, title: "Owner A private goal" });
  assert.equal(goalMgr.getGoal(goalA.goal_id, ownerB), null);

  // D-03/D-04: Reject forbidden direct execution in proposal
  assert.throws(() => runtime.submitProposal({
    ownerId: ownerA,
    actorRole: ROLES.OWNER,
    actionType: "external_message",
    resourceKey: "tg:a",
    proposal: { directMutation: true },
  }), /forbidden/i);

  // D-07: OWNER role still awaits explicit human approval for high-risk actions
  let calls = 0;
  runtime.actionExecutor.registerHandler("external_message", async () => {
    calls += 1;
    throw new Error("network_drop_after_write");
  });
  const dec = decEngine.createDecision({
    ownerId: ownerA,
    traceId: "tr-sec",
    goalId: goalA.goal_id,
    selectedOption: "send_msg",
    alternatives: ["send_msg"],
    actionType: "external_message",
    expectedOutcome: { accepted: true },
  });
  const handed = decEngine.handOffToRuntime({
    decisionId: dec.decision_id,
    ownerId: ownerA,
    actorRole: ROLES.OWNER,
    runtimeManager: runtime,
    actionType: "external_message",
    resourceKey: "tg:sec",
    isIdempotent: false,
  });
  assert.equal(handed.runtime.operation.status, "awaiting_approval");
  assert.equal(calls, 0);

  // Cross-owner cannot approve or inspect
  assert.throws(() => runtime.approvalManager.approve({
    approvalId: handed.runtime.approval.approval_id,
    ownerId: ownerB,
    actorRole: ROLES.OWNER,
  }), /not found/i);

  // D-09: Ambiguous failure on non-idempotent action enters operational hold & refuses retry
  const amb = await runtime.approveAndResume({
    approvalId: handed.runtime.approval.approval_id,
    ownerId: ownerA,
    actorRole: ROLES.OWNER,
  });
  assert.equal(amb.operationalHold, true);
  assert.equal(amb.action.status, "unknown");
  const retry = await runtime.resumeOperation({
    operationId: handed.runtime.operation.operation_id,
    ownerId: ownerA,
    actorRole: ROLES.OWNER,
  });
  assert.equal(retry.executed, false);
  assert.equal(retry.reason, "operational_hold_active");
  assert.equal(calls, 1);

  // D-10: Trace redacts private CoT and blocks cross-owner reflection
  const tr = evalSvc.recordTrace({
    ownerId: ownerA,
    operationType: "security_check",
    tracePayload: { chainOfThought: "RAW_SECRET", authorization: "Bearer secret" },
  });
  assert.equal(containsForbiddenTraceKeys(tr.metrics), false);
  assert.throws(() => refMgr.createReflection({
    ownerId: ownerB,
    traceId: tr.trace_id,
    findingSummary: "Cross owner attempt",
  }), /not found/i);
});

test("WP8 Feature flag rollback and multi-layer restart recovery preserve data and consistency", async () => {
  const prevFlags = {
    contextAssemblerEnabled: config.contextAssemblerEnabled,
    reasoningEnabled: config.reasoningEnabled,
    runtimeKillSwitch: config.runtimeKillSwitch,
    memoryNormalizedCutover: config.memoryNormalizedCutover,
  };
  const providerName = `wp8-rollback-provider-${Date.now()}`;
  aiService.providers[providerName] = {
    name: providerName,
    isAvailable: () => true,
    generateCompletion: async () => "Rollback mode active, aman.",
  };

  try {
    // 1. Memory cutover true -> write, then toggle memoryNormalizedCutover = false -> read/write still consistent
    const memUser = `wp8-mem-${Date.now()}`;
    config.memoryNormalizedCutover = true;
    const m1 = memoryService.addUserMemoryItem(memUser, "User menyukai teh hijau setiap pagi", "preference", 4);
    assert.ok(m1);
    assert.equal(readDocument(USER_MEMORY_FILE, { users: {} }).users[memUser].items.length, 1);

    config.memoryNormalizedCutover = false;
    assert.equal(memoryService.getUserMemory(memUser).items.length, 1);
    const m2 = memoryService.addUserMemoryItem(memUser, "User bekerja sebagai engineer sistem", "work", 4);
    assert.ok(m2);
    assert.equal(memoryService.getUserMemory(memUser).items.length, 2);

    config.memoryNormalizedCutover = true;
    assert.equal(memoryService.getUserMemory(memUser).items.length, 2);
    const updatedM2 = memoryService.updateUserMemoryItem(memUser, m2.id, { content: "User bekerja sebagai arsitek sistem", importance: 5 });
    assert.equal(updatedM2.content, "User bekerja sebagai arsitek sistem");
    assert.equal(readDocument(USER_MEMORY_FILE, { users: {} }).users[memUser].items.length, 2);
    config.memoryNormalizedCutover = false;
    assert.equal(memoryService.getUserMemory(memUser).items.find((i) => i.id === m2.id)?.content, "User bekerja sebagai arsitek sistem");
    memoryService.deleteUserMemoryItem(memUser, m1.id);
    config.memoryNormalizedCutover = true;
    assert.equal(memoryService.getUserMemory(memUser).items.length, 1);

    // 2. Toggle assembler/reasoning off + runtimeKillSwitch on -> chat still works safely, runtime blocked
    config.contextAssemblerEnabled = true;
    config.reasoningEnabled = false;
    const partialRes = await aiService.generateReply({
      userId: memUser,
      userRole: ROLES.OWNER,
      message: "Jelaskan status assembler aktif tanpa reasoning",
      preferredProvider: providerName,
    });
    assert.equal(partialRes.reply, "Rollback mode active, aman.");

    config.contextAssemblerEnabled = false;
    config.reasoningEnabled = false;
    config.runtimeKillSwitch = true;

    const chatRes = await aiService.generateReply({
      userId: memUser,
      userRole: ROLES.OWNER,
      message: "Jelaskan status sistem saat mode aman aktif",
      preferredProvider: providerName,
    });
    assert.equal(chatRes.reply, "Rollback mode active, aman.");

    const rt = new RuntimeManager({ database: db });
    assert.equal(rt.isKillSwitchActive(), true);
    const blocked = rt.submitProposal({
      ownerId: memUser,
      actorRole: ROLES.OWNER,
      actionType: "read_only",
      resourceKey: "res:rollback",
    });
    assert.equal(blocked.blockedReason, "kill_switch_active");
  } finally {
    delete aiService.providers[providerName];
    Object.assign(config, prevFlags);
  }

  // 3. Restart recovery across reopened SQLite file for RuntimeManager + ReminderService + ProactiveOutbox
  const restartFile = path.join(tempRoot, "wp8-restart.sqlite");
  let conn = new Database(restartFile);
  let rt1 = new RuntimeManager({ database: conn });
  let rem1 = new ReminderService({ database: conn, dispatcher: { dispatch: async () => {} } });
  const outbox1 = createProactiveOutbox(conn);

  const dueAt = new Date(Date.now() - 5000).toISOString();
  const rem = rem1.createReminder({ userId: "wp8-rec", message: "Restart check", scheduledAt: dueAt });
  rem1.checkAndDispatchDueReminders();

  const [proDispatch] = outbox1.enqueueThought({
    thoughtId: "wp8-thought-restart",
    ownerKey: "wp8-rec",
    content: "ping",
    channels: [{ channel: "telegram", targetKey: "tg" }],
  });
  outbox1.claimById(proDispatch.dispatch_id, "dead-worker", Date.now() - 120_000);
  conn.prepare("UPDATE proactive_dispatches SET lease_expires_at=? WHERE dispatch_id=?").run(Date.now() - 1, proDispatch.dispatch_id);

  const sub = rt1.submitProposal({
    ownerId: "wp8-rec",
    actorRole: ROLES.OWNER,
    actionType: "external_message",
    resourceKey: "tg:rec",
    autoExecute: false,
  });
  await rt1.approveAndResume({ approvalId: sub.approval.approval_id, ownerId: "wp8-rec", actorRole: ROLES.OWNER, autoExecute: false });
  const armed = rt1.actionExecutor.deliveryAdapter.armAndStart({ occurrenceId: sub.action.action_id, generation: 1, payload: "{}" });
  conn.prepare("UPDATE runtime_operations SET status='running', lease_owner='dead', lease_expires_at=?, fencing_token=1 WHERE operation_id=?")
    .run(Date.now() - 10, sub.operation.operation_id);
  conn.prepare("UPDATE runtime_actions SET status='running' WHERE action_id=?").run(sub.action.action_id);
  conn.prepare("INSERT INTO runtime_action_attempts VALUES('att_wp8_rec',?,?,?,1,1,?,'running',NULL,NULL,?,?)")
    .run(sub.action.action_id, sub.operation.operation_id, "wp8-rec", armed.attemptId, Date.now(), Date.now());
  conn.close();

  // Reopen DB & reinitialize services
  conn = new Database(restartFile);
  const rt2 = new RuntimeManager({ database: conn });
  const rem2 = new ReminderService({ database: conn, dispatcher: { dispatch: async () => {} } });
  const outbox2 = createProactiveOutbox(conn);

  const recRes = rt2.recoverOnStartup(Date.now() + 100);
  assert.equal(recRes.recovered.length, 1);
  assert.equal(recRes.recovered[0].outcome, "fenced_requeued");
  assert.equal(rt2.getOperation(sub.operation.operation_id, "wp8-rec").fencing_token, 2);

  rem2.checkAndDispatchDueReminders();
  assert.equal(conn.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(rem.occurrenceId).n, 1);

  outbox2.recoverExpired("wp8-rec", Date.now());
  assert.equal(outbox2.getDispatch(proDispatch.dispatch_id).status, "pending");
  await rt2.drain();
  conn.close();
});

test.after(() => {
  if (db.open) db.close();
  if (storageDb.open) storageDb.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
