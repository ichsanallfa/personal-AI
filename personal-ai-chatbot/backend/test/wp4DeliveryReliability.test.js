import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import Database from "better-sqlite3";
import { OutboundDeliveryAdapter } from "../src/services/ai/outboundDeliveryAdapter.js";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-wp4-"));
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
process.env.SQLITE_DB_PATH = path.join(tempRoot, "isolated.sqlite");
const [{ ProactiveThoughtService }, { createProactiveOutbox }, { chatHistoryService }, { db: storageDb }] = await Promise.all([
  import("../src/services/ai/proactiveThoughtService.js"),
  import("../src/services/ai/proactiveOutbox.js"),
  import("../src/services/memory/chatHistoryService.js"),
  import("../src/storage/sqliteStorage.js"),
]);
const db = new Database(path.join(tempRoot, "isolated.sqlite"));
const adapter = new OutboundDeliveryAdapter(db, { mock: async (payload) => ({ accepted: true, payload }) });

test("adapter atomically arms and starts attempt, then permits one transport handoff", async () => {
  const attempt = adapter.armAndStart({ occurrenceId: "reminder:time", payload: "ping" });
  assert.equal(db.prepare("SELECT state FROM adapter_latches WHERE attempt_id=?").get(attempt.attemptId).state, "armed");
  const result = await adapter.handoff(attempt, "mock", "ping");
  assert.equal(result.accepted, true);
  assert.equal(db.prepare("SELECT transport_handoff_count FROM delivery_attempts WHERE attempt_id=?").get(attempt.attemptId).transport_handoff_count, 1);
  assert.throws(() => adapter.handoff(attempt, "mock", "ping"), /delivery_permit_unavailable/);
});

test("stale worker cannot hand off after expired permit is voided", async () => {
  let transportHandoffCount = 0;
  const fencedAdapter = new OutboundDeliveryAdapter(db, { mock: async () => { transportHandoffCount += 1; } });
  const stale = fencedAdapter.armAndStart({ occurrenceId: "expired", payload: "x" });
  assert.equal(fencedAdapter.recoverExpired(stale.attemptId, 1), "failed");
  assert.throws(() => fencedAdapter.handoff(stale, "mock", "x"), /delivery_permit_unavailable/);
  assert.equal(transportHandoffCount, 0);
  assert.equal(db.prepare("SELECT transport_handoff_count FROM delivery_attempts WHERE attempt_id=?").get(stale.attemptId).transport_handoff_count, 0);
});

test("ambiguous transport handoff ends unknown without retry", async () => {
  let calls = 0;
  const ambiguousAdapter = new OutboundDeliveryAdapter(db, { mock: async () => { calls += 1; throw new Error("transport result ambiguous"); } });
  const attempt = ambiguousAdapter.armAndStart({ occurrenceId: "ambiguous", payload: "x" });
  await assert.rejects(ambiguousAdapter.handoff(attempt, "mock", "x"), /transport result ambiguous/);
  ambiguousAdapter.finish(attempt.attemptId, "unknown");
  assert.equal(db.prepare("SELECT status FROM delivery_attempts WHERE attempt_id=?").get(attempt.attemptId).status, "unknown");
  assert.equal(db.prepare("SELECT transport_handoff_count FROM delivery_attempts WHERE attempt_id=?").get(attempt.attemptId).transport_handoff_count, 1);
  assert.equal(calls, 1);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM retry_reservations WHERE parent_attempt_id=?").get(attempt.attemptId).count, 0);
});

test("reminder handoff claim and outbox latch commit atomically and duplicate claim loses", () => {
  const scheduledFor = new Date(Date.now() - 1000).toISOString();
  const occurrenceId = `reminder-atomic:${scheduledFor}`;
  const reminderDb = new Database(path.join(tempRoot, "reminder.sqlite"));
  const reminderAdapter = new OutboundDeliveryAdapter(reminderDb);
  reminderDb.exec(`CREATE TABLE reminders(id TEXT PRIMARY KEY,status TEXT,version INTEGER,claimed_by TEXT)`);
  reminderDb.prepare("INSERT INTO reminders VALUES('reminder-atomic','pending',0,NULL)").run();
  const attempt = reminderAdapter.enqueueReminderHandoff({
    occurrenceId, reminderId: "reminder-atomic", scheduledFor, userId: "owner", message: "remind",
    claimReminder: () => reminderDb.prepare("UPDATE reminders SET status='handed_off',version=version+1 WHERE id=? AND status='pending' AND version=0").run("reminder-atomic").changes === 1,
  });
  assert.ok(attempt);
  assert.equal(reminderDb.prepare("SELECT state FROM adapter_latches WHERE attempt_id=?").get(attempt.attemptId).state, "armed");
  assert.equal(reminderAdapter.enqueueReminderHandoff({ occurrenceId, reminderId: "reminder-atomic", scheduledFor, userId: "owner", message: "remind", claimReminder: () => false }), null);
  assert.throws(() => reminderDb.transaction(() => reminderAdapter.enqueueReminderHandoff({
    occurrenceId: "rollback", reminderId: "rollback", scheduledFor, userId: "owner", message: "x",
    claimReminder: () => { throw new Error("rollback"); },
  }))(), /rollback/);
  assert.equal(reminderDb.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id='rollback'").get().n, 0);
  reminderDb.close();
});

test("safe retry reservation rejects handed-off attempt and honors Retry-After", async () => {
  const attempt = adapter.armAndStart({ occurrenceId: "retry", payload: "x" });
  const before = Date.now();
  const id = adapter.reserveSafeRetry({ attempt, attemptNumber: 1, retryAfterMs: 5000, baseDelayMs: 100 });
  assert.ok(id);
  assert.ok(db.prepare("SELECT next_attempt_at FROM retry_reservations WHERE reservation_id=?").get(id).next_attempt_at >= before + 5000);

  const handedOff = adapter.armAndStart({ occurrenceId: "retry-handed-off", payload: "x" });
  await adapter.handoff(handedOff, "mock", "x");
  assert.equal(adapter.reserveSafeRetry({ attempt: handedOff, attemptNumber: 1, retryAfterMs: 5000 }), null);
});

test("chat history delivery projection updates statuses idempotently, including partial channel success", async () => {
  for (const status of ["pending", "delivered", "unknown", "failed"]) {
    chatHistoryService.appendDeliveryMessage("wp4-history", `message-${status}`, { deliveryId: status, status });
    chatHistoryService.appendDeliveryMessage("wp4-history", `message-${status}`, { deliveryId: status, status });
  }
  chatHistoryService.appendDeliveryMessage("wp4-history", "multi", { deliveryId: "multi", status: "pending" });
  chatHistoryService.appendDeliveryMessage("wp4-history", "multi", { deliveryId: "multi", status: "delivered" });
  const entries = chatHistoryService.getHistory("wp4-history").filter(({ deliveryId }) => deliveryId);
  assert.deepEqual(Object.fromEntries(entries.map(({ deliveryId, deliveryStatus }) => [deliveryId, deliveryStatus])), {
    pending: "pending", delivered: "delivered", unknown: "unknown", failed: "failed", multi: "delivered",
  });
  assert.equal(entries.length, 5);

  // Real multi-channel partial success through ProactiveThoughtService projects one delivered entry without duplicates.
  const outbox = createProactiveOutbox(db);
  const partialOwner = `partial-history-${Date.now()}`;
  const service = new ProactiveThoughtService({
    ownerKey: partialOwner,
    outbox,
    deliveryAdapter: new OutboundDeliveryAdapter(db, {
      telegram: async () => true,
      discord: async () => { throw Object.assign(new Error("discord_blocked"), { handedOff: false, retryable: false, status: 403 }); },
    }),
  });
  service.targetUserId = "wp4-partial-history";
  service.resolveChannels = () => [
    { channel: "telegram", targetKey: "tg-partial" },
    { channel: "discord", targetKey: "dc-partial" },
  ];
  service.generateSpontaneousText = async () => "Pesan partial success unik WP4";
  const cycle = await service.triggerSpontaneousThought({ force: true });
  assert.equal(cycle.triggered, true);
  assert.equal(cycle.accepted, true);
  assert.equal(cycle.dispatches.telegram.status, "accepted");
  assert.equal(cycle.dispatches.discord.status, "failed");
  const partialHistory = chatHistoryService.getHistory("wp4-partial-history").filter(({ deliveryId }) => deliveryId);
  assert.equal(partialHistory.length, 1);
  assert.equal(partialHistory[0].deliveryStatus, "delivered");
});

test("proactive dispatch applies Retry-After and attempt ceiling", async () => {
  const outbox = createProactiveOutbox(db);
  const ownerKey = `retry-after-${Date.now()}`;
  let transportCalls = 0;
  const service = new ProactiveThoughtService({
    ownerKey,
    outbox,
    deliveryAdapter: new OutboundDeliveryAdapter(db, {
      telegram: async () => {
        transportCalls += 1;
        throw Object.assign(new Error("429"), { handedOff: false, retryable: true, retryAfterMs: 60000, status: 429 });
      },
    }),
  });
  const [dispatch] = outbox.enqueueThought({ thoughtId: `thought-${ownerKey}`, ownerKey, content: "retry", channels: [{ channel: "telegram", targetKey: "target" }] });

  // Attempt 1 via real ProactiveThoughtService dispatch path
  const start = Date.now();
  const results = await service.processDispatches([dispatch], { recheckPolicy: false });
  assert.equal(results.telegram.status, "pending");
  assert.equal(transportCalls, 1);
  let row = outbox.getDispatch(dispatch.dispatch_id);
  assert.equal(row.status, "pending");
  assert.ok(row.next_attempt_at >= start + 59000);
  assert.equal(row.attempt_count, 1);

  // Must NOT re-send before Retry-After wait elapses
  await service.processDispatches(null, { recheckPolicy: false });
  assert.equal(transportCalls, 1);
  assert.equal(outbox.claimDueForOwner(ownerKey, "too-early-worker", row.next_attempt_at - 1), null);

  // Attempts 2 and 3 via real processDispatches after Retry-After wait elapses
  for (let attemptNumber = 2; attemptNumber <= 3; attemptNumber += 1) {
    db.prepare("UPDATE proactive_dispatches SET next_attempt_at=? WHERE dispatch_id=?").run(Date.now() - 1, dispatch.dispatch_id);
    const attemptStart = Date.now();
    const retryResults = await service.processDispatches(null, { recheckPolicy: false });
    assert.equal(transportCalls, attemptNumber);
    row = outbox.getDispatch(dispatch.dispatch_id);
    assert.equal(row.attempt_count, attemptNumber);
    if (attemptNumber < 3) {
      assert.equal(retryResults.telegram.status, "pending");
      assert.equal(row.status, "pending");
      assert.ok(row.next_attempt_at >= attemptStart + 59000);
      await service.processDispatches(null, { recheckPolicy: false });
      assert.equal(transportCalls, attemptNumber);
    } else {
      assert.equal(retryResults.telegram.status, "failed");
      assert.equal(row.status, "failed");
    }
  }

  // Attempting dispatch after MAX_ATTEMPTS = 3 ceiling must not call transport again
  db.prepare("UPDATE proactive_dispatches SET next_attempt_at=? WHERE dispatch_id=?").run(Date.now() - 1, dispatch.dispatch_id);
  await service.processDispatches(null, { recheckPolicy: false });
  assert.equal(transportCalls, 3);
  assert.equal(outbox.getDispatch(dispatch.dispatch_id).status, "failed");
  assert.equal(outbox.getDispatch(dispatch.dispatch_id).attempt_count, 3);
});

test.after(() => {
  if (db.open) db.close();
  if (storageDb.open) storageDb.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
