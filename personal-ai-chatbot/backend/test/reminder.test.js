import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseReminderTime, extractReminderDetails } from "../src/services/reminder/reminderParser.js";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-reminder-test-"));
process.env.SQLITE_DB_PATH = path.join(tempRoot, "reminder.sqlite");
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");
const { reminderService } = await import("../src/services/reminder/reminderService.js");
const { db } = await import("../src/storage/sqliteStorage.js");

test("Reminder Parser: Relative time in minutes", () => {
  const baseTime = new Date("2026-08-18T10:00:00Z");
  const parsed = parseReminderTime("15 menit", baseTime);
  assert.equal(parsed.toISOString(), new Date("2026-08-18T10:15:00Z").toISOString());
});

test("Reminder Parser: Absolute 24h clock time", () => {
  const baseTime = new Date("2026-08-18T10:00:00");
  const parsed = parseReminderTime("14:30", baseTime);
  assert.equal(parsed.getHours(), 14);
  assert.equal(parsed.getMinutes(), 30);
});

test("Reminder Parser: Natural language extraction", () => {
  const extracted = extractReminderDetails("Tolong ingatkan saya 10 menit lagi untuk minum obat flu");
  assert.equal(extracted.isReminderRequest, true);
  assert.ok(extracted.timeText.includes("10 menit"));
  assert.ok(extracted.reminderMessage.toLowerCase().includes("obat"));
});

test("Reminder Service: Create and check due reminders", () => {
  const pastTime = new Date(Date.now() - 5000);
  const created = reminderService.createReminder({
    userId: "test_rem_user",
    message: "Test immediate reminder",
    scheduledAt: pastTime,
  });

  assert.ok(created.id);
  const due = reminderService.getDueReminders(new Date());
  assert.ok(due.some((r) => r.id === created.id));

  // Clean up
  reminderService.deleteReminder(created.id, "test_rem_user", true);
});

test("Reminder service performs CAS outbox handoff once and leaves durable attempt for restart", () => {
  const scheduledAt = new Date(Date.now() - 2000).toISOString();
  const reminder = reminderService.createReminder({ userId: "wp4-owner", platform: "web", message: "durable reminder", scheduledAt });
  const occurrenceId = `${reminder.id}:${reminder.scheduledAt}`;
  assert.equal(reminder.occurrenceId, occurrenceId);
  reminderService.checkAndDispatchDueReminders();
  const row = db.prepare("SELECT status,version FROM reminders WHERE id=?").get(reminder.id);
  assert.equal(row.status, "handed_off");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(occurrenceId).n, 1);
  assert.equal(reminderService.cancelReminder(reminder.id, "wp4-owner"), false);
  const reloaded = db.prepare("SELECT attempt_id FROM delivery_attempts WHERE occurrence_id=?").get(occurrenceId);
  assert.ok(reloaded.attempt_id);
});

test("Reminder handoff failure leaves reminder due and creates no outbox attempt", async () => {
  const scheduledAt = new Date(Date.now() - 2000).toISOString();
  const reminder = reminderService.createReminder({ userId: "rollback-owner", message: "rollback", scheduledAt });
  const { ReminderService } = await import("../src/services/reminder/reminderService.js");
  const failingDispatcher = { dispatch: async () => {} };
  const failingService = new ReminderService({ dispatcher: failingDispatcher });
  failingService.deliveryAdapter.enqueueReminderHandoff = () => { throw new Error("simulated handoff failure"); };
  try {
    failingService.checkAndDispatchDueReminders();
    assert.ok(reminderService.getDueReminders().some((row) => row.id === reminder.id));
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(reminder.occurrenceId).n, 0);
  } finally {
    failingService.stopScheduler();
  }
});

test("reminder handoff survives connection restart before and after commit", async () => {
  const Database = (await import("better-sqlite3")).default;
  const { ReminderService } = await import("../src/services/reminder/reminderService.js");
  const { OutboundDeliveryAdapter } = await import("../src/services/ai/outboundDeliveryAdapter.js");
  const file = path.join(tempRoot, "restart.sqlite");
  const dispatched = [];
  let connection = new Database(file);
  try {
    const dispatcher = { dispatch: async (rem) => { dispatched.push(rem.occurrenceId); } };
    let service = new ReminderService({ database: connection, dispatcher });
    const before = service.createReminder({ userId: "restart-owner", message: "before commit", scheduledAt: new Date(Date.now() - 5000).toISOString() });
    const original = service.deliveryAdapter.enqueueReminderHandoff.bind(service.deliveryAdapter);
    service.deliveryAdapter.enqueueReminderHandoff = (options) => connection.transaction(() => { original(options); throw new Error("crash before commit"); })();
    service.checkAndDispatchDueReminders();
    assert.equal(connection.prepare("SELECT status FROM reminders WHERE id=?").get(before.id).status, "pending");
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(before.occurrenceId).n, 0);
    connection.close();

    // Reopen connection after crash before commit: reminder remains due and gets handed off once.
    connection = new Database(file);
    service = new ReminderService({ database: connection, dispatcher });
    assert.ok(service.getDueReminders().some(({ id }) => id === before.id));
    service.checkAndDispatchDueReminders();
    assert.equal(connection.prepare("SELECT status FROM reminders WHERE id=?").get(before.id).status, "handed_off");
    assert.equal(connection.prepare("SELECT status FROM reminder_occurrences WHERE occurrence_id=?").get(before.occurrenceId).status, "handed_off");
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(before.occurrenceId).n, 1);
    assert.ok(dispatched.includes(before.occurrenceId));

    // Crash after handoff commit (before transport delivery finishes).
    const after = service.createReminder({ userId: "restart-owner", message: "after commit", scheduledAt: new Date(Date.now() - 5000).toISOString() });
    const crashDispatcher = { dispatch: async () => {} };
    service = new ReminderService({ database: connection, dispatcher: crashDispatcher });
    service.checkAndDispatchDueReminders();
    assert.equal(connection.prepare("SELECT status FROM reminders WHERE id=?").get(after.id).status, "handed_off");
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(after.occurrenceId).n, 1);
    connection.close();

    // Reopen connection and reinitialize ReminderService: durable outbox survives, no duplicate occurrenceId, delivers exactly once.
    connection = new Database(file);
    service = new ReminderService({ database: connection, dispatcher });
    service.checkAndDispatchDueReminders();
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(after.occurrenceId).n, 1);
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM reminder_occurrences WHERE occurrence_id=?").get(after.occurrenceId).n, 1);

    const persisted = connection.prepare("SELECT attempt_id AS attemptId, permit_id AS permitId, payload_hash AS payloadHash, generation FROM delivery_attempts WHERE occurrence_id=?").get(after.occurrenceId);
    let sendCount = 0;
    const restartedAdapter = new OutboundDeliveryAdapter(connection, { mock: async () => { sendCount += 1; return true; } });
    await restartedAdapter.handoff(persisted, "mock", after.message);
    restartedAdapter.finish(persisted.attemptId, "completed");
    connection.prepare("UPDATE reminder_occurrences SET status='delivered',version=version+1,updated_at=? WHERE occurrence_id=? AND status='handed_off'").run(Date.now(), after.occurrenceId);
    assert.throws(() => restartedAdapter.handoff(persisted, "mock", after.message), /delivery_permit_unavailable/);
    assert.equal(sendCount, 1);
    assert.equal(connection.prepare("SELECT status FROM delivery_attempts WHERE attempt_id=?").get(persisted.attemptId).status, "completed");
    assert.equal(connection.prepare("SELECT status FROM reminder_occurrences WHERE occurrence_id=?").get(after.occurrenceId).status, "delivered");
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM delivery_attempts WHERE occurrence_id=?").get(after.occurrenceId).n, 1);
  } finally {
    if (connection.open) connection.close();
  }
});

test.after(() => { db.close(); fs.rmSync(tempRoot, { recursive: true, force: true }); });
