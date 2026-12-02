import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import Database from "better-sqlite3";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-wp5-"));
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
process.env.SQLITE_DB_PATH = path.join(tempRoot, "wp5.sqlite");

const [
  { RuntimeManager, MAX_CONCURRENT_OPERATIONS },
  { ApprovalManager },
  { ActionExecutor },
  { ContextAssembler },
  { ReasoningService },
  { ROLES },
  { authService },
  { default: app },
  { db: storageDb },
  { runtimeManager: appRuntimeManager },
] = await Promise.all([
  import("../src/services/runtime/runtimeManager.js"),
  import("../src/services/runtime/approvalManager.js"),
  import("../src/services/runtime/actionExecutor.js"),
  import("../src/services/ai/contextAssembler.js"),
  import("../src/services/ai/reasoningService.js"),
  import("../src/config/constants.js"),
  import("../src/services/auth/authService.js"),
  import("../src/app.js"),
  import("../src/storage/sqliteStorage.js"),
  import("../src/services/runtime/runtimeManager.js"),
]);

const db = new Database(path.join(tempRoot, "isolated-wp5.sqlite"));

test("WP5 authority separation: backend owns IDs/non-authoritative proposals and OWNER halts at awaiting_approval for high-risk actions", async () => {
  const manager = new RuntimeManager({ database: db });
  let sideEffects = 0;
  manager.actionExecutor.registerHandler("external_message", async () => {
    sideEffects += 1;
    return { accepted: true };
  });

  const assembler = new ContextAssembler();
  const context = assembler.assemble({
    ownerId: "owner-1",
    message: "send external message",
    systemPrompt: "policy",
    memories: [{ id: "ev-1", content: "owner contact" }],
  });
  const candidate = new ReasoningService().createProposal(context, {
    hypothesis: "Send notification",
    evidenceIds: ["ev-1"],
  });

  // Forbidden direct-execution keys must be rejected
  assert.throws(() => manager.submitProposal({
    ownerId: "owner-1",
    actorRole: ROLES.OWNER,
    actionType: "external_message",
    resourceKey: "telegram:123",
    proposal: { ...candidate, toolCall: { name: "send" } },
  }), /forbidden/i);

  // Insufficient role cannot initiate runtime actions
  assert.throws(() => manager.submitProposal({
    ownerId: "owner-1",
    actorRole: ROLES.USER,
    actionType: "read_only",
    resourceKey: "memory:1",
  }), /not allowed/i);

  // Even OWNER with spoofed proposal authority/approvalStatus halts at awaiting_approval
  const submitted = manager.submitProposal({
    ownerId: "owner-1",
    actorRole: ROLES.OWNER,
    actionType: "external_message",
    resourceKey: "telegram:123",
    payload: { text: "hello" },
    proposal: { ...candidate, operationId: "op_fake", approvalStatus: "approved", authoritative: true },
    assembledContext: context,
  });

  assert.ok(submitted.operation.operation_id.startsWith("op_"));
  assert.notEqual(submitted.operation.operation_id, "op_fake");
  assert.equal(submitted.operation.proposal_authority, "non-authoritative");
  assert.equal(submitted.operation.status, "awaiting_approval");
  assert.ok(submitted.approval.approval_id.startsWith("apr_"));
  assert.equal(submitted.approval.status, "pending");
  assert.equal(submitted.approval.risk_level, "high");
  assert.ok(submitted.action.action_id.startsWith("act_"));
  assert.equal(sideEffects, 0);

  // Low-risk action runs without human approval after role/owner validation
  const lowRisk = manager.submitProposal({
    ownerId: "owner-1",
    actorRole: ROLES.ALLOWED,
    actionType: "vtube_expression",
    resourceKey: "vtube:local",
    payload: { expression: "senang" },
  });
  assert.equal(lowRisk.approval.status, "not_required");
  assert.equal(lowRisk.approval.risk_level, "low");
  const done = await lowRisk.executionPromise;
  assert.equal(done.status, "completed");
});

test("WP5 approval reject, expire, and resume revalidation (tamper, resource mismatch, post-approval expiry)", async () => {
  const manager = new RuntimeManager({ database: db });
  let runs = 0;
  manager.actionExecutor.registerHandler("tts_speak", async () => {
    runs += 1;
    return { accepted: true };
  });

  // 1. Reject -> cancelled (approval_rejected)
  const rejSub = manager.submitProposal({
    ownerId: "owner-rej",
    actorRole: ROLES.OWNER,
    actionType: "tts_speak",
    resourceKey: "tts:main",
    payload: { text: "hi" },
  });
  assert.throws(() => manager.rejectApproval({
    approvalId: rejSub.approval.approval_id,
    ownerId: "owner-rej",
    actorRole: ROLES.ALLOWED,
  }), /owner/i);
  const rejected = manager.rejectApproval({
    approvalId: rejSub.approval.approval_id,
    ownerId: "owner-rej",
    actorRole: ROLES.OWNER,
  });
  assert.equal(rejected.rejected, true);
  assert.equal(rejected.approval.status, "rejected");
  assert.equal(rejected.operation.status, "cancelled");
  assert.equal(rejected.operation.reason, "approval_rejected");
  assert.equal(runs, 0);

  // 2. Expire -> expired (approval_expired)
  const t0 = 1_000_000;
  const expSub = manager.submitProposal({
    ownerId: "owner-exp",
    actorRole: ROLES.OWNER,
    actionType: "tts_speak",
    resourceKey: "tts:main",
    payload: { text: "late" },
    ttlMs: 5000,
    now: t0,
  });
  const expiredApprove = await manager.approveAndResume({
    approvalId: expSub.approval.approval_id,
    ownerId: "owner-exp",
    actorRole: ROLES.OWNER,
    now: t0 + 5001,
  });
  assert.equal(expiredApprove.accepted, false);
  assert.equal(expiredApprove.status, "expired");
  assert.equal(expiredApprove.reason, "approval_expired");
  assert.equal(expiredApprove.operation.status, "expired");
  assert.equal(runs, 0);

  // 3. Approve then attempt resume after TTL expiry -> fails closed
  const postExpSub = manager.submitProposal({
    ownerId: "owner-postexp",
    actorRole: ROLES.OWNER,
    actionType: "tts_speak",
    resourceKey: "tts:main",
    payload: { text: "post-exp" },
    ttlMs: 5000,
    now: t0,
  });
  const approvedNoExec = await manager.approveAndResume({
    approvalId: postExpSub.approval.approval_id,
    ownerId: "owner-postexp",
    actorRole: ROLES.OWNER,
    now: t0 + 1000,
    autoExecute: false,
  });
  assert.equal(approvedNoExec.accepted, true);
  const lateResume = await manager.resumeOperation({
    operationId: postExpSub.operation.operation_id,
    ownerId: "owner-postexp",
    actorRole: ROLES.OWNER,
    now: t0 + 6000,
  });
  assert.equal(lateResume.executed, false);
  assert.equal(lateResume.reason, "approval_expired");
  assert.equal(lateResume.operation.status, "expired");
  assert.equal(runs, 0);

  // 4. Tamper/resource change after approval -> resume rejected
  const tamperSub = manager.submitProposal({
    ownerId: "owner-tamper",
    actorRole: ROLES.OWNER,
    actionType: "tts_speak",
    resourceKey: "tts:main",
    payload: { text: "safe" },
    now: t0,
  });
  await manager.approveAndResume({
    approvalId: tamperSub.approval.approval_id,
    ownerId: "owner-tamper",
    actorRole: ROLES.OWNER,
    now: t0 + 100,
    autoExecute: false,
  });
  db.prepare("UPDATE runtime_operations SET proposal_hash='tampered' WHERE operation_id=?")
    .run(tamperSub.operation.operation_id);
  const tamperResume = await manager.resumeOperation({
    operationId: tamperSub.operation.operation_id,
    ownerId: "owner-tamper",
    actorRole: ROLES.OWNER,
    now: t0 + 200,
  });
  assert.equal(tamperResume.executed, false);
  assert.equal(tamperResume.reason, "proposal_hash_mismatch");
  assert.equal(runs, 0);

  // 5. Valid approve & resume succeeds
  const validSub = manager.submitProposal({
    ownerId: "owner-ok",
    actorRole: ROLES.OWNER,
    actionType: "tts_speak",
    resourceKey: "tts:ok",
    payload: { text: "hello" },
    now: t0,
  });
  const resumed = await manager.approveAndResume({
    approvalId: validSub.approval.approval_id,
    ownerId: "owner-ok",
    actorRole: ROLES.OWNER,
    now: t0 + 100,
  });
  assert.equal(resumed.accepted, true);
  assert.equal(resumed.status, "completed");
  assert.equal(runs, 1);
});

test("WP5 reuses WP4 adapter latch and enforces D-09 fail-closed operational hold on ambiguous non-idempotent actions", async () => {
  const manager = new RuntimeManager({ database: db });
  let externalCalls = 0;
  manager.actionExecutor.registerHandler("system_action", async ({ payload }) => {
    externalCalls += 1;
    if (payload.mode === "ambiguous") {
      throw new Error("socket_hangup_after_write");
    }
    return { accepted: true, ok: true };
  });

  // Success path records WP4 delivery_attempts & completed latch
  const okSub = manager.submitProposal({
    ownerId: "owner-latch",
    actorRole: ROLES.OWNER,
    actionType: "system_action",
    resourceKey: "sys:1",
    payload: { mode: "ok" },
  });
  const okRes = await manager.approveAndResume({
    approvalId: okSub.approval.approval_id,
    ownerId: "owner-latch",
    actorRole: ROLES.OWNER,
  });
  assert.equal(okRes.status, "completed");
  assert.equal(externalCalls, 1);
  const okAttempt = manager.actionExecutor.listAttempts(okSub.action.action_id, "owner-latch")[0];
  assert.equal(okAttempt.status, "succeeded");
  assert.ok(okAttempt.adapter_attempt_id);
  assert.equal(db.prepare("SELECT state FROM adapter_latches WHERE attempt_id=?").get(okAttempt.adapter_attempt_id).state, "completed");
  assert.equal(db.prepare("SELECT transport_handoff_count FROM delivery_attempts WHERE attempt_id=?").get(okAttempt.adapter_attempt_id).transport_handoff_count, 1);

  // Ambiguous failure on non-idempotent action -> attempt unknown, operational_hold=1, no auto-retry
  const ambSub = manager.submitProposal({
    ownerId: "owner-latch",
    actorRole: ROLES.OWNER,
    actionType: "system_action",
    resourceKey: "sys:2",
    isIdempotent: false,
    payload: { mode: "ambiguous" },
  });
  const ambRes = await manager.approveAndResume({
    approvalId: ambSub.approval.approval_id,
    ownerId: "owner-latch",
    actorRole: ROLES.OWNER,
  });
  assert.equal(ambRes.status, "failed");
  assert.equal(ambRes.operationalHold, true);
  assert.equal(ambRes.operation.operational_hold, 1);
  assert.equal(ambRes.action.status, "unknown");
  assert.equal(ambRes.action.operational_hold, 1);
  const ambAttempts = manager.actionExecutor.listAttempts(ambSub.action.action_id, "owner-latch");
  assert.equal(ambAttempts.length, 1);
  assert.equal(ambAttempts[0].status, "unknown");
  assert.equal(db.prepare("SELECT state FROM adapter_latches WHERE attempt_id=?").get(ambAttempts[0].adapter_attempt_id).state, "voided");

  // Attempting to resume held action is refused without calling transport again
  const retryBlocked = await manager.resumeOperation({
    operationId: ambSub.operation.operation_id,
    ownerId: "owner-latch",
    actorRole: ROLES.OWNER,
  });
  assert.equal(retryBlocked.executed, false);
  assert.equal(retryBlocked.reason, "operational_hold_active");
  assert.equal(externalCalls, 2);
});

test("WP5 kill switch, bounded concurrency (MAX=3), resource-scoped serialization, and restart fencing recovery", async () => {
  const manager = new RuntimeManager({ database: db });
  let inFlight = 0;
  let maxInFlight = 0;
  const resourceInFlight = new Map();
  let sameResourceOverlap = false;

  manager.actionExecutor.registerHandler("read_only", async ({ payload }) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    const resCount = (resourceInFlight.get(payload.group) || 0) + 1;
    resourceInFlight.set(payload.group, resCount);
    if (resCount > 1) sameResourceOverlap = true;
    await new Promise((r) => setTimeout(r, 30));
    resourceInFlight.set(payload.group, resourceInFlight.get(payload.group) - 1);
    inFlight -= 1;
    return { ok: true };
  });

  // Bounded concurrency across 5 distinct resources (max 3) + serialization on same resource
  const ops = [
    manager.submitProposal({ ownerId: "o-conc", actorRole: ROLES.OWNER, actionType: "read_only", resourceKey: "res-A", payload: { group: "A" } }),
    manager.submitProposal({ ownerId: "o-conc", actorRole: ROLES.OWNER, actionType: "read_only", resourceKey: "res-A", payload: { group: "A" } }),
    manager.submitProposal({ ownerId: "o-conc", actorRole: ROLES.OWNER, actionType: "read_only", resourceKey: "res-B", payload: { group: "B" } }),
    manager.submitProposal({ ownerId: "o-conc", actorRole: ROLES.OWNER, actionType: "read_only", resourceKey: "res-C", payload: { group: "C" } }),
    manager.submitProposal({ ownerId: "o-conc", actorRole: ROLES.OWNER, actionType: "read_only", resourceKey: "res-D", payload: { group: "D" } }),
  ];
  const settled = await Promise.all(ops.map((o) => o.executionPromise));
  assert.ok(settled.every((s) => s.status === "completed"));
  assert.equal(sameResourceOverlap, false, "Same resource operations must never overlap");
  assert.ok(maxInFlight <= MAX_CONCURRENT_OPERATIONS && maxInFlight >= 2, `Expected bounded concurrency 2..3, got ${maxInFlight}`);

  // Kill switch stops new executions deterministically
  manager.setKillSwitch(true);
  const blocked = manager.submitProposal({
    ownerId: "o-kill",
    actorRole: ROLES.OWNER,
    actionType: "read_only",
    resourceKey: "res-kill",
    payload: { group: "kill" },
  });
  assert.equal(blocked.blockedReason, "kill_switch_active");
  assert.equal(blocked.operation.status, "queued");
  const resumeBlocked = await manager.resumeOperation({
    operationId: blocked.operation.operation_id,
    ownerId: "o-kill",
    actorRole: ROLES.OWNER,
  });
  assert.equal(resumeBlocked.executed, false);
  assert.equal(resumeBlocked.reason, "kill_switch_active");
  manager.setKillSwitch(false);

  // Restart recovery: 1) stale running with invoked latch -> unknown + operational_hold (no failure assumption)
  const now = Date.now();
  const invOp = manager.submitProposal({
    ownerId: "o-rec",
    actorRole: ROLES.OWNER,
    actionType: "external_message",
    resourceKey: "res-rec-inv",
    payload: { msg: "inv" },
    now,
  });
  await manager.approveAndResume({ approvalId: invOp.approval.approval_id, ownerId: "o-rec", actorRole: ROLES.OWNER, autoExecute: false, now });
  const adapterAttempt = manager.actionExecutor.deliveryAdapter.armAndStart({ occurrenceId: invOp.action.action_id, generation: 1, payload: "{}" });
  db.prepare("UPDATE adapter_latches SET state='invoked' WHERE attempt_id=?").run(adapterAttempt.attemptId);
  db.prepare("UPDATE delivery_attempts SET transport_handoff_count=1 WHERE attempt_id=?").run(adapterAttempt.attemptId);
  db.prepare("UPDATE runtime_operations SET status='running', lease_owner='dead', lease_expires_at=?, fencing_token=1 WHERE operation_id=?").run(now - 10, invOp.operation.operation_id);
  db.prepare("UPDATE runtime_actions SET status='running' WHERE action_id=?").run(invOp.action.action_id);
  db.prepare("INSERT INTO runtime_action_attempts VALUES('att_stale_inv',?,?,?,1,1,?,'running',NULL,NULL,?,?)")
    .run(invOp.action.action_id, invOp.operation.operation_id, "o-rec", adapterAttempt.attemptId, now, now);

  // 2) stale running with armed latch -> fenced & requeued cleanly, no duplicate IDs
  const armOp = manager.submitProposal({
    ownerId: "o-rec",
    actorRole: ROLES.OWNER,
    actionType: "external_message",
    resourceKey: "res-rec-arm",
    payload: { msg: "arm" },
    now,
  });
  await manager.approveAndResume({ approvalId: armOp.approval.approval_id, ownerId: "o-rec", actorRole: ROLES.OWNER, autoExecute: false, now });
  const armedAttempt = manager.actionExecutor.deliveryAdapter.armAndStart({ occurrenceId: armOp.action.action_id, generation: 1, payload: "{}" });
  db.prepare("UPDATE runtime_operations SET status='running', lease_owner='dead', lease_expires_at=?, fencing_token=1 WHERE operation_id=?").run(now - 10, armOp.operation.operation_id);
  db.prepare("UPDATE runtime_actions SET status='running' WHERE action_id=?").run(armOp.action.action_id);
  db.prepare("INSERT INTO runtime_action_attempts VALUES('att_stale_arm',?,?,?,1,1,?,'running',NULL,NULL,?,?)")
    .run(armOp.action.action_id, armOp.operation.operation_id, "o-rec", armedAttempt.attemptId, now, now);

  const recovery = manager.recoverOnStartup(now + 100);
  assert.equal(recovery.recovered.length, 2);
  assert.equal(manager.getOperation(invOp.operation.operation_id, "o-rec").operational_hold, 1);
  assert.equal(manager.getOperation(invOp.operation.operation_id, "o-rec").fencing_token, 2);
  assert.equal(db.prepare("SELECT status FROM runtime_action_attempts WHERE attempt_id='att_stale_inv'").get().status, "unknown");

  assert.equal(manager.getOperation(armOp.operation.operation_id, "o-rec").status, "queued");
  assert.equal(manager.getOperation(armOp.operation.operation_id, "o-rec").fencing_token, 2);
  assert.equal(db.prepare("SELECT state FROM adapter_latches WHERE attempt_id=?").get(armedAttempt.attemptId).state, "voided");

  // Stale worker with old fencingToken=1 cannot execute after recovery advanced token to 2
  const staleExec = await manager.actionExecutor.executeAction({
    actionId: armOp.action.action_id,
    ownerId: "o-rec",
    actorRole: ROLES.OWNER,
    approvalManager: manager.approvalManager,
    proposalHash: armOp.operation.proposal_hash,
    fencingToken: 1,
    now: now + 150,
  });
  assert.equal(staleExec.executed, false);
  assert.equal(staleExec.reason, "fencing_token_mismatch");
});

test("WP5 runtime HTTP routes enforce auth, owner isolation, approve/reject, and kill-switch", async (t) => {
  const server = http.createServer(app).listen(0);
  t.after(() => server.close());
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/runtime`;

  // Unauthenticated blocked (401)
  const unauth = await fetch(`${baseUrl}/operations`);
  assert.equal(unauth.status, 401);

  const ownerToken = authService.generateToken({ userId: "owner_alfaa", role: ROLES.OWNER, platform: "web" });
  const otherToken = authService.generateToken({ userId: "other_user", role: ROLES.USER, platform: "web" });

  appRuntimeManager.actionExecutor.registerHandler("external_message", async () => ({ accepted: true }));
  const sub = appRuntimeManager.submitProposal({
    ownerId: "owner_alfaa",
    actorRole: ROLES.OWNER,
    actionType: "external_message",
    resourceKey: "discord:owner",
    payload: { msg: "via-http" },
  });

  // Other user cannot see owner's operation or toggle kill switch
  const foreignInspect = await fetch(`${baseUrl}/operations/${sub.operation.operation_id}`, {
    headers: { Authorization: `Bearer ${otherToken}` },
  });
  assert.equal(foreignInspect.status, 404);

  const nonOwnerToggle = await fetch(`${baseUrl}/kill-switch`, {
    method: "POST",
    headers: { Authorization: `Bearer ${otherToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: true }),
  });
  assert.equal(nonOwnerToggle.status, 403);

  // Owner lists pending approval and approves via HTTP
  const listRes = await fetch(`${baseUrl}/approvals?status=pending`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(listRes.status, 200);
  const listJson = await listRes.json();
  assert.ok(listJson.data.some((a) => a.approval_id === sub.approval.approval_id));

  const approveRes = await fetch(`${baseUrl}/approvals/${sub.approval.approval_id}/approve`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
  });
  assert.equal(approveRes.status, 200);
  const approveJson = await approveRes.json();
  assert.equal(approveJson.data.status, "completed");

  // Owner toggles kill-switch on and off
  const ksOn = await fetch(`${baseUrl}/kill-switch`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: true }),
  });
  assert.equal(ksOn.status, 200);
  assert.equal((await ksOn.json()).data.enabled, true);

  const ksOff = await fetch(`${baseUrl}/kill-switch`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: false }),
  });
  assert.equal(ksOff.status, 200);
  assert.equal((await ksOff.json()).data.enabled, false);
});

test.after(async () => {
  await appRuntimeManager.drain();
  if (db.open) db.close();
  if (storageDb.open) storageDb.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
