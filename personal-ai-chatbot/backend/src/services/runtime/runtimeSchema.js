import { createHash } from "crypto";

export const OPERATION_STATUSES = [
  "created",
  "queued",
  "running",
  "awaiting_approval",
  "completed",
  "failed",
  "cancelled",
  "expired",
];

export const APPROVAL_STATUSES = [
  "not_required",
  "pending",
  "approved",
  "rejected",
  "expired",
  "cancelled",
];

export const ACTION_STATUSES = [
  "prepared",
  "authorized",
  "running",
  "succeeded",
  "failed",
  "unknown",
  "cancelled",
];

const canonicalize = (value) => {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        if (value[key] !== undefined) acc[key] = canonicalize(value[key]);
        return acc;
      }, {});
  }
  return value;
};

export const canonicalHash = (value) =>
  createHash("sha256").update(JSON.stringify(canonicalize(value))).digest("hex");

export const ensureRuntimeSchema = (database) => {
  database.exec(`
    CREATE TABLE IF NOT EXISTS runtime_operations (
      operation_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      resource_key TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('created','queued','running','awaiting_approval','completed','failed','cancelled','expired')),
      proposal_id TEXT,
      proposal_hash TEXT NOT NULL,
      proposal_authority TEXT NOT NULL DEFAULT 'non-authoritative' CHECK(proposal_authority = 'non-authoritative'),
      proposal_json TEXT NOT NULL,
      reason TEXT,
      lease_owner TEXT,
      lease_expires_at INTEGER,
      fencing_token INTEGER NOT NULL DEFAULT 0,
      operational_hold INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS runtime_approvals (
      approval_id TEXT PRIMARY KEY,
      operation_id TEXT NOT NULL REFERENCES runtime_operations(operation_id),
      owner_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      risk_level TEXT NOT NULL CHECK(risk_level IN ('low','high')),
      status TEXT NOT NULL CHECK(status IN ('not_required','pending','approved','rejected','expired','cancelled')),
      proposal_hash TEXT NOT NULL,
      resource_key TEXT NOT NULL,
      requested_scope TEXT,
      expires_at INTEGER,
      decided_by TEXT,
      decided_at INTEGER,
      decision_reason TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS runtime_actions (
      action_id TEXT PRIMARY KEY,
      operation_id TEXT NOT NULL REFERENCES runtime_operations(operation_id),
      approval_id TEXT REFERENCES runtime_approvals(approval_id),
      owner_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      target_scope TEXT NOT NULL,
      resource_key TEXT NOT NULL,
      idempotency_key TEXT,
      is_idempotent INTEGER NOT NULL DEFAULT 0,
      payload_hash TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('prepared','authorized','running','succeeded','failed','unknown','cancelled')),
      operational_hold INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS runtime_action_attempts (
      attempt_id TEXT PRIMARY KEY,
      action_id TEXT NOT NULL REFERENCES runtime_actions(action_id),
      operation_id TEXT NOT NULL REFERENCES runtime_operations(operation_id),
      owner_id TEXT NOT NULL,
      attempt_number INTEGER NOT NULL,
      fencing_token INTEGER NOT NULL,
      adapter_attempt_id TEXT,
      status TEXT NOT NULL CHECK(status IN ('prepared','authorized','running','succeeded','failed','unknown','cancelled')),
      result_json TEXT,
      error_code TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(action_id, attempt_number)
    );

    CREATE INDEX IF NOT EXISTS idx_runtime_ops_owner_status ON runtime_operations(owner_id, status);
    CREATE INDEX IF NOT EXISTS idx_runtime_ops_resource ON runtime_operations(resource_key, status);
    CREATE INDEX IF NOT EXISTS idx_runtime_approvals_owner_status ON runtime_approvals(owner_id, status);
    CREATE INDEX IF NOT EXISTS idx_runtime_actions_op ON runtime_actions(operation_id);
    CREATE INDEX IF NOT EXISTS idx_runtime_attempts_action ON runtime_action_attempts(action_id, attempt_number);
  `);
};
