const FORBIDDEN_COT_KEYS = new Set([
  "chainOfThought",
  "chain_of_thought",
  "privateThoughts",
  "private_thoughts",
  "reasoningTrace",
  "reasoning_trace",
  "cot",
]);

export const stripPrivateCoT = (value) => {
  if (Array.isArray(value)) return value.map(stripPrivateCoT);
  if (value && typeof value === "object") {
    return Object.entries(value).reduce((acc, [key, child]) => {
      if (!FORBIDDEN_COT_KEYS.has(key)) {
        acc[key] = stripPrivateCoT(child);
      }
      return acc;
    }, {});
  }
  return value;
};

export const ensureCognitiveSchema = (database) => {
  database.exec(`
    CREATE TABLE IF NOT EXISTS cognitive_goals (
      goal_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('active','paused','completed','abandoned','failed')),
      progress INTEGER NOT NULL DEFAULT 0 CHECK(progress BETWEEN 0 AND 100),
      evidence_ids_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cognitive_curiosity_proposals (
      curiosity_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      trace_id TEXT NOT NULL,
      question TEXT NOT NULL,
      knowledge_gap TEXT NOT NULL,
      relevance_score REAL NOT NULL CHECK(relevance_score >= 0 AND relevance_score <= 1),
      status TEXT NOT NULL CHECK(status IN ('proposed','accepted','suppressed','asked')),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cognitive_decisions (
      decision_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      trace_id TEXT NOT NULL,
      goal_id TEXT REFERENCES cognitive_goals(goal_id),
      selected_option TEXT NOT NULL,
      alternatives_json TEXT NOT NULL,
      evidence_ids_json TEXT NOT NULL,
      risk_level TEXT NOT NULL CHECK(risk_level IN ('low','high')),
      expected_outcome_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('proposed','validated','handed_off','rejected')),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cognitive_outcomes (
      outcome_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      decision_id TEXT NOT NULL REFERENCES cognitive_decisions(decision_id),
      operation_id TEXT,
      attempt_id TEXT,
      expected_outcome_json TEXT NOT NULL,
      observed_outcome_json TEXT NOT NULL,
      evaluation_status TEXT NOT NULL CHECK(evaluation_status IN ('matched','mismatched','unknown')),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cognitive_learning_candidates (
      candidate_id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      outcome_id TEXT NOT NULL REFERENCES cognitive_outcomes(outcome_id),
      evidence_ids_json TEXT NOT NULL,
      proposed_update_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending_review','approved','rejected')),
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cog_goals_owner_status ON cognitive_goals(owner_id, status);
    CREATE INDEX IF NOT EXISTS idx_cog_curiosity_owner_created ON cognitive_curiosity_proposals(owner_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_cog_decisions_owner_created ON cognitive_decisions(owner_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_cog_outcomes_owner_decision ON cognitive_outcomes(owner_id, decision_id);
    CREATE INDEX IF NOT EXISTS idx_cog_learning_owner_status ON cognitive_learning_candidates(owner_id, status);
  `);
};
