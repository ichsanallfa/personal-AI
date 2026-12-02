import { REMINDERS_FILE } from "../../config/paths.js";
import { loadJsonFile, saveJsonFileQueued } from "../../storage/jsonStorage.js";
import { db } from "../../storage/sqliteStorage.js";
import { OutboundDeliveryAdapter } from "../ai/outboundDeliveryAdapter.js";
import { parseReminderTime, extractReminderDetails } from "./reminderParser.js";
import { reminderDispatcher } from "./reminderDispatcher.js";
import { logger } from "../../utils/logger.js";

class ReminderService {
  constructor({ database = db, dispatcher = reminderDispatcher } = {}) {
    this.intervalHandle = null;
    this.db = database;
    this.dispatcher = dispatcher;
    this.deliveryAdapter = new OutboundDeliveryAdapter(this.db);
    this.db.exec(`CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, platform TEXT NOT NULL, platform_user_id TEXT,
      message TEXT NOT NULL, scheduled_at TEXT NOT NULL, created_at TEXT NOT NULL,
      occurrence_id TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','handed_off','cancelled')),
      version INTEGER NOT NULL DEFAULT 0, claimed_by TEXT
    )`);
    const legacy = loadJsonFile(REMINDERS_FILE, []);
    const migrate = this.db.transaction(() => legacy.forEach((row) => this.db.prepare(`INSERT OR IGNORE INTO reminders
      (id,user_id,platform,platform_user_id,message,scheduled_at,created_at,occurrence_id) VALUES(?,?,?,?,?,?,?,?)`)
      .run(row.id,row.userId,row.platform || 'web',row.platformUserId || row.userId,row.message,row.scheduledAt,row.createdAt || new Date().toISOString(),`${row.id}:${row.scheduledAt}`)));
    migrate();
  }

  loadReminders() {
    return this.db.prepare("SELECT id,user_id AS userId,platform,platform_user_id AS platformUserId,message,scheduled_at AS scheduledAt,created_at AS createdAt,occurrence_id AS occurrenceId FROM reminders WHERE status='pending' ORDER BY scheduled_at").all();
  }

  saveReminders(reminders) {
    const keep = new Set(reminders.map((row) => row.id));
    const tx = this.db.transaction(() => {
      const existing = this.db.prepare("SELECT id FROM reminders WHERE status='pending'").all();
      for (const row of existing) if (!keep.has(row.id)) this.db.prepare("UPDATE reminders SET status='cancelled',version=version+1 WHERE id=? AND status='pending'").run(row.id);
      for (const row of reminders) this.db.prepare(`INSERT INTO reminders(id,user_id,platform,platform_user_id,message,scheduled_at,created_at,occurrence_id)
        VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET message=excluded.message,scheduled_at=excluded.scheduled_at
        WHERE reminders.status='pending'`).run(row.id,row.userId,row.platform || 'web',row.platformUserId || row.userId,row.message,row.scheduledAt,row.createdAt || new Date().toISOString(),row.occurrenceId || `${row.id}:${row.scheduledAt}`);
    });
    tx();
  }

  createReminder({ userId, platform = "web", platformUserId = null, message, scheduledAt }) {
    const reminders = this.loadReminders();
    const newReminder = {
      id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId,
      platform,
      platformUserId: platformUserId || userId,
      message,
      scheduledAt: typeof scheduledAt === "string" ? scheduledAt : scheduledAt.toISOString(),
      createdAt: new Date().toISOString(),
    };

    newReminder.occurrenceId = `${newReminder.id}:${newReminder.scheduledAt}`;
    const insert = this.db.prepare(`INSERT INTO reminders(id,user_id,platform,platform_user_id,message,scheduled_at,created_at,occurrence_id)
      VALUES(?,?,?,?,?,?,?,?)`);
    insert.run(newReminder.id,newReminder.userId,newReminder.platform,newReminder.platformUserId,newReminder.message,newReminder.scheduledAt,newReminder.createdAt,newReminder.occurrenceId);
    logger.info(`Created reminder: "${message}" for ${scheduledAt}`);
    return newReminder;
  }

  claimDueReminder(occurrenceId, expectedVersion, workerId = "reminder-worker") {
    return this.db.prepare(`UPDATE reminders SET status='handed_off',claimed_by=?,version=version+1
      WHERE occurrence_id=? AND status='pending' AND version=? AND scheduled_at<=?`).run(workerId,occurrenceId,expectedVersion,new Date().toISOString()).changes === 1;
  }

  getDueReminders(now = new Date()) {
    const reminders = this.loadReminders();
    return reminders.filter((r) => new Date(r.scheduledAt) <= now);
  }

  cancelReminder(id, userId = null, isOwner = false, expectedVersion = null) {
    const row = this.db.prepare("SELECT version FROM reminders WHERE id=? AND status='pending' AND (?=1 OR user_id=?)").get(id, isOwner ? 1 : 0, userId);
    if (!row || (expectedVersion !== null && row.version !== expectedVersion)) return false;
    const tx = this.db.transaction(() => {
      const cancelled = this.db.prepare("UPDATE reminders SET status='cancelled',version=version+1 WHERE id=? AND status='pending' AND version=? AND (?=1 OR user_id=?)")
        .run(id, row.version, isOwner ? 1 : 0, userId);
      if (cancelled.changes !== 1) return false;
      this.db.prepare("UPDATE reminder_occurrences SET status='cancelled',version=version+1,updated_at=? WHERE occurrence_id=? AND status='pending'")
        .run(Date.now(), `${id}:${this.db.prepare("SELECT scheduled_at FROM reminders WHERE id=?").get(id).scheduled_at}`);
      return true;
    });
    return tx();
  }

  deleteReminder(id, userId = null, isOwner = false) {
    this.cancelReminder(id,userId,isOwner);
    return this.loadReminders();
  }

  clearAllReminders() {
    this.saveReminders([]);
    return [];
  }

  checkAndDispatchDueReminders() {
    const now = new Date();
    const due = this.db.prepare(`SELECT id,user_id AS userId,platform,platform_user_id AS platformUserId,
      message,scheduled_at AS scheduledAt,created_at AS createdAt,occurrence_id AS occurrenceId,version
      FROM reminders WHERE status='pending' AND scheduled_at<=? ORDER BY scheduled_at`).all(now.toISOString());
    for (const reminder of due) {
      try {
        const occurrence = this.db.prepare("SELECT status FROM reminder_occurrences WHERE occurrence_id=?").get(reminder.occurrenceId);
        const deliveryAttempt = this.deliveryAdapter.enqueueReminderHandoff({
          occurrenceId: reminder.occurrenceId, reminderId: reminder.id, scheduledFor: reminder.scheduledAt,
          userId: reminder.userId, message: reminder.message, now: Date.now(),
          claimReminder: () => this.db.prepare(`UPDATE reminders SET status='handed_off',claimed_by='reminder-worker',version=version+1
            WHERE id=? AND status='pending' AND version=?`).run(reminder.id,reminder.version).changes === 1,
        });
        if (!deliveryAttempt) continue;
        this.db.prepare("UPDATE reminders SET claimed_by=? WHERE id=? AND status='handed_off'")
          .run(deliveryAttempt.attemptId, reminder.id);
        this.dispatcher.dispatch({ ...reminder, occurrenceId: reminder.occurrenceId, deliveryAttempt }).catch((err) => logger.error(`Error in reminder dispatch: ${err.message}`));
      } catch (err) {
        logger.error(`Error in reminder handoff: ${err.message}`);
      }
    }
  }

  startScheduler(intervalMs = 15000) {
    if (this.intervalHandle) return;
    this.intervalHandle = setInterval(() => {
      this.checkAndDispatchDueReminders();
    }, intervalMs);
    this.intervalHandle.unref();
    logger.info("Standalone Reminder Scheduler started.");
  }

  stopScheduler() {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }
}

export { ReminderService };
export const reminderService = new ReminderService();
