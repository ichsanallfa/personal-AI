import { createHash, randomUUID } from "crypto";

export const ensureDeliverySchema = (db) => db.exec(`
  CREATE TABLE IF NOT EXISTS delivery_attempts (
    attempt_id TEXT PRIMARY KEY, occurrence_id TEXT NOT NULL, generation INTEGER NOT NULL,
    permit_id TEXT NOT NULL UNIQUE, payload_hash TEXT NOT NULL, status TEXT NOT NULL,
    transport_handoff_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS adapter_latches (
    attempt_id TEXT PRIMARY KEY REFERENCES delivery_attempts(attempt_id), state TEXT NOT NULL CHECK(state IN ('armed','invoked','completed','voided')),
    fencing_token INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS retry_reservations (
    reservation_id TEXT PRIMARY KEY, parent_attempt_id TEXT NOT NULL, permit_id TEXT NOT NULL,
    generation INTEGER NOT NULL, payload_hash TEXT NOT NULL, attempt_number INTEGER NOT NULL, next_attempt_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS durable_notifications (
    notification_id TEXT PRIMARY KEY, occurrence_id TEXT NOT NULL, user_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','delivered','unknown','failed')), message TEXT NOT NULL,
    updated_at INTEGER NOT NULL, UNIQUE(occurrence_id,user_id)
  );
  CREATE TABLE IF NOT EXISTS reminder_occurrences (
    occurrence_id TEXT PRIMARY KEY, reminder_id TEXT NOT NULL, scheduled_for TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','handed_off','cancelled','delivered','unknown','failed')),
    version INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
`);

export class OutboundDeliveryAdapter {
  constructor(database, transports = {}) { this.db = database; this.transports = transports; ensureDeliverySchema(database); }

  armAndStart({ occurrenceId, generation = 0, payload }) {
    const attemptId = randomUUID();
    const permitId = randomUUID();
    const payloadHash = createHash("sha256").update(String(payload)).digest("hex");
    const now = Date.now();
    const tx = this.db.transaction(() => {
      this.db.prepare("INSERT INTO delivery_attempts VALUES(?,?,?,?,?,'sending',0,?,?)").run(attemptId, occurrenceId, generation, permitId, payloadHash, now, now);
      this.db.prepare("INSERT INTO adapter_latches VALUES(?,'armed',?,?)").run(attemptId, generation, now);
    });
    tx();
    return { attemptId, permitId, payloadHash, generation };
  }

  handoff(attempt, channel, payload) {
    const transport = this.transports[channel];
    if (typeof transport !== "function") throw Object.assign(new Error("transport_unavailable_before_handoff"), { handedOff: false });
    const now = Date.now();
    const invoke = this.db.transaction(() => {
      const permit = this.db.prepare("SELECT permit_id,payload_hash,generation,status,transport_handoff_count FROM delivery_attempts WHERE attempt_id=?").get(attempt.attemptId);
      const validStatus = permit?.status === "sending" || (permit?.status === "failed" && permit.transport_handoff_count === 0);
      if (!permit || permit.permit_id !== attempt.permitId || permit.payload_hash !== attempt.payloadHash || permit.generation !== attempt.generation || !validStatus) throw new Error("delivery_permit_unavailable");
      const result = this.db.prepare("UPDATE adapter_latches SET state='invoked',updated_at=? WHERE attempt_id=? AND state='armed' AND fencing_token=?")
        .run(now, attempt.attemptId, attempt.generation);
      if (result.changes !== 1) throw new Error("delivery_permit_unavailable");
      this.db.prepare("UPDATE delivery_attempts SET transport_handoff_count=transport_handoff_count+1,updated_at=? WHERE attempt_id=? AND generation=?")
        .run(now, attempt.attemptId, attempt.generation);
    });
    invoke();
    try {
      return Promise.resolve(transport(payload));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  rejectBeforeHandoff(attemptId, error) {
    if (error?.handedOff !== false) throw new TypeError("pre-handoff rejection must be explicit");
    const tx = this.db.transaction(() => {
      const row = this.db.prepare("SELECT status,transport_handoff_count FROM delivery_attempts WHERE attempt_id=?").get(attemptId);
      if (!row || row.transport_handoff_count !== 0 || !['sending','failed'].includes(row.status)) return false;
      return this.db.prepare("UPDATE adapter_latches SET state='armed',updated_at=? WHERE attempt_id=? AND state='armed'").run(Date.now(), attemptId).changes === 1;
    });
    return tx();
  }

  upsertNotification({ occurrenceId, userId, message, status }) {
    this.db.prepare(`INSERT INTO durable_notifications(notification_id,occurrence_id,user_id,status,message,updated_at)
      VALUES(?,?,?,?,?,?) ON CONFLICT(occurrence_id,user_id) DO UPDATE SET status=excluded.status,message=excluded.message,updated_at=excluded.updated_at`)
      .run(randomUUID(), occurrenceId, userId, status, message, Date.now());
  }

  getNotifications(userId) {
    return this.db.prepare("SELECT * FROM durable_notifications WHERE user_id=? ORDER BY updated_at").all(userId);
  }

  clearNotifications(userId) {
    return this.db.prepare("DELETE FROM durable_notifications WHERE user_id=?").run(userId).changes;
  }

  enqueueReminderHandoff({ occurrenceId, reminderId, scheduledFor, userId, message, now = Date.now(), claimReminder = null }) {
    const attemptId = randomUUID();
    const permitId = randomUUID();
    const payloadHash = createHash("sha256").update(String(message)).digest("hex");
    const tx = this.db.transaction(() => {
      if (claimReminder && claimReminder() !== true) return null;
      this.db.prepare(`INSERT OR IGNORE INTO reminder_occurrences(occurrence_id,reminder_id,scheduled_for,status,version,created_at,updated_at)
        VALUES(?,?,?,'pending',0,?,?)`).run(occurrenceId, reminderId, scheduledFor, now, now);
      const occurrence = this.db.prepare("SELECT status,version FROM reminder_occurrences WHERE occurrence_id=?").get(occurrenceId);
      if (!occurrence || ['cancelled','delivered','unknown'].includes(occurrence.status)) return null;
      const inserted = this.db.prepare(`INSERT INTO delivery_attempts(attempt_id,occurrence_id,generation,permit_id,payload_hash,status,created_at,updated_at)
        VALUES(?,?,?,?,?,'sending',?,?)`).run(attemptId, occurrenceId, occurrence.version, permitId, payloadHash, now, now);
      this.db.prepare("INSERT INTO adapter_latches(attempt_id,state,fencing_token,updated_at) VALUES(?,'armed',?,?)").run(attemptId, occurrence.version, now);
      const changed = this.db.prepare(`UPDATE reminder_occurrences SET status='handed_off',version=version+1,updated_at=?
        WHERE occurrence_id=? AND status='pending' AND version=?`).run(now, occurrenceId, occurrence.version);
      if (changed.changes !== 1) throw new Error("reminder_occurrence_cas_failed");
      this.db.prepare(`INSERT INTO durable_notifications(notification_id,occurrence_id,user_id,status,message,updated_at)
        VALUES(?,?,?,'pending',?,?) ON CONFLICT(occurrence_id,user_id) DO UPDATE SET status='pending',message=excluded.message,updated_at=excluded.updated_at`)
        .run(randomUUID(), occurrenceId, userId, message, now);
      return { attemptId, permitId, payloadHash, generation: occurrence.version, occurrenceVersion: occurrence.version + 1 };
    });
    return tx();
  }

  claimReminderOccurrence({ occurrenceId, now = Date.now() }) {
    const claim = this.db.transaction(() => {
      const row = this.db.prepare("SELECT status,version FROM reminder_occurrences WHERE occurrence_id=?").get(occurrenceId);
      if (!row || row.status !== 'pending') return null;
      const result = this.db.prepare("UPDATE reminder_occurrences SET status='handed_off',version=version+1,updated_at=? WHERE occurrence_id=? AND status='pending' AND version=?")
        .run(now, occurrenceId, row.version);
      return result.changes === 1 ? row.version : null;
    });
    return claim();
  }

  cancelReminderOccurrence({ occurrenceId, expectedVersion, now = Date.now() }) {
    return this.db.prepare("UPDATE reminder_occurrences SET status='cancelled',version=version+1,updated_at=? WHERE occurrence_id=? AND status='pending' AND version=?")
      .run(now, occurrenceId, expectedVersion).changes === 1;
  }

  finish(attemptId, status) {
    if (!['completed','unknown','failed'].includes(status)) throw new TypeError("invalid delivery status");
    const tx = this.db.transaction(() => {
      this.db.prepare("UPDATE delivery_attempts SET status=?,updated_at=? WHERE attempt_id=? AND (status='sending' OR (?='failed' AND status='failed'))").run(status, Date.now(), attemptId, status);
      this.db.prepare("UPDATE adapter_latches SET state=?,updated_at=? WHERE attempt_id=? AND state IN ('armed','invoked')").run(status === 'completed' ? 'completed' : 'voided', Date.now(), attemptId);
    });
    tx();
  }

  recoverExpired(attemptId, nextGeneration) {
    const tx = this.db.transaction(() => {
      const row = this.db.prepare("SELECT a.transport_handoff_count,a.generation,l.state FROM delivery_attempts a JOIN adapter_latches l USING(attempt_id) WHERE attempt_id=?").get(attemptId);
      if (!row || !['armed','invoked'].includes(row.state)) return null;
      const unknown = row.transport_handoff_count > 0 || row.state === 'invoked';
      this.db.prepare("UPDATE adapter_latches SET state='voided',fencing_token=?,updated_at=? WHERE attempt_id=? AND state IN ('armed','invoked')").run(nextGeneration, Date.now(), attemptId);
      this.db.prepare("UPDATE delivery_attempts SET status=?,generation=?,updated_at=? WHERE attempt_id=? AND generation=?")
        .run(unknown ? 'unknown' : 'failed', nextGeneration, Date.now(), attemptId, row.generation);
      return unknown ? 'unknown' : 'failed';
    });
    return tx();
  }

  reserveSafeRetry({ attempt, attemptNumber, retryAfterMs = 0, baseDelayMs = 1000, maxAttempts = 3 }) {
    if (attemptNumber >= maxAttempts) return null;
    const exp = baseDelayMs * (2 ** Math.max(0, attemptNumber - 1));
    const jittered = Math.round(exp * (0.75 + Math.random() * 0.5));
    const id = randomUUID();
    const tx = this.db.transaction(() => {
      const row = this.db.prepare("SELECT transport_handoff_count,status,permit_id,payload_hash,generation FROM delivery_attempts WHERE attempt_id=?").get(attempt.attemptId);
      const latch = this.db.prepare("SELECT state FROM adapter_latches WHERE attempt_id=?").get(attempt.attemptId);
      const preHandoff = row?.transport_handoff_count === 0 && row?.status === 'sending' && latch?.state === 'armed';
      const confirmedFailed = row?.status === 'failed' && ['voided', 'invoked'].includes(latch?.state);
      if (!row || (!preHandoff && !confirmedFailed) || row.permit_id !== attempt.permitId || row.payload_hash !== attempt.payloadHash || row.generation !== attempt.generation) return null;
      this.db.prepare("INSERT INTO retry_reservations VALUES(?,?,?,?,?,?,?)").run(id, attempt.attemptId, attempt.permitId, attempt.generation, attempt.payloadHash, attemptNumber, Date.now() + Math.max(retryAfterMs, jittered));
      return id;
    });
    return tx();
  }
}
