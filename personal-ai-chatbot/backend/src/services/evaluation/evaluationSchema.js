const REDACTED_KEYS = new Set([
  "chainOfThought",
  "chain_of_thought",
  "privateThoughts",
  "private_thoughts",
  "reasoningTrace",
  "reasoning_trace",
  "cot",
  "rawPrompt",
  "raw_prompt",
  "secret",
  "password",
  "token",
  "apiKey",
  "api_key",
  "authorization",
]);

export const redactTracePayload = (value) => {
  if (Array.isArray(value)) return value.map(redactTracePayload);
  if (value && typeof value === "object") {
    return Object.entries(value).reduce((acc, [key, child]) => {
      if (!REDACTED_KEYS.has(key)) {
        acc[key] = redactTracePayload(child);
      }
      return acc;
    }, {});
  }
  return value;
};

export const containsForbiddenTraceKeys = (value) => {
  if (Array.isArray(value)) return value.some(containsForbiddenTraceKeys);
  if (value && typeof value === "object") {
    return Object.entries(value).some(
      ([key, child]) => REDACTED_KEYS.has(key) || containsForbiddenTraceKeys(child)
    );
  }
  return false;
};

export const ensureEvaluationSchema = (database) => {
  database.exec(`
    CREATE TABLE IF NOT EXISTS active_behavior_config (
      config_key TEXT PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cognitive_traces (
      trace_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      operation_type TEXT NOT NULL,
      metrics_json TEXT NOT NULL,
      evidence_ids_json TEXT NOT NULL DEFAULT '[]',
      decision_id TEXT,
      outcome_id TEXT,
      consistency_score REAL NOT NULL CHECK(consistency_score >= 0 AND consistency_score <= 1),
      regression_passed INTEGER NOT NULL CHECK(regression_passed IN (0, 1)),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cognitive_reflections (
      reflection_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      trace_id TEXT NOT NULL REFERENCES cognitive_traces(trace_id),
      decision_id TEXT,
      outcome_id TEXT,
      evidence_ids_json TEXT NOT NULL DEFAULT '[]',
      finding_summary TEXT NOT NULL,
      consistency_status TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS self_improvement_proposals (
      proposal_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      reflection_id TEXT NOT NULL REFERENCES cognitive_reflections(reflection_id),
      target_scope TEXT NOT NULL,
      proposed_params_json TEXT NOT NULL,
      baseline_snapshot_json TEXT,
      sandbox_report_json TEXT,
      approval_id TEXT,
      status TEXT NOT NULL CHECK(status IN ('draft','sandbox_tested','awaiting_approval','approved','applied','rolled_back','rejected')),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_eval_traces_owner_created ON cognitive_traces(owner_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_eval_reflections_owner_created ON cognitive_reflections(owner_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_eval_proposals_owner_status ON self_improvement_proposals(owner_id, status);
  `);
};
