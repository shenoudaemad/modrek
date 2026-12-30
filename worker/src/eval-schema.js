// The evaluation tables, as the statements the worker runs. Additive only: CREATE TABLE IF NOT EXISTS
// and CREATE INDEX IF NOT EXISTS, nothing that alters, drops or deletes anything that already exists.
// migrations/0003_eval.sql is generated from this list by bench/write-eval-migration.mjs, and a test
// fails if the two ever drift apart.
export const EVAL_DDL = [
  `CREATE TABLE IF NOT EXISTS eval_runs (
  id TEXT PRIMARY KEY,
  tag TEXT NOT NULL DEFAULT 'local',
  started_at TEXT NOT NULL,
  finished_at TEXT,
  cases INTEGER NOT NULL DEFAULT 0,
  passed INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  latency_avg_ms INTEGER NOT NULL DEFAULT 0,
  latency_p95_ms INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT NOT NULL DEFAULT '{}'
)`,
  `CREATE TABLE IF NOT EXISTS eval_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL REFERENCES eval_runs(id),
  case_id TEXT NOT NULL,
  lang TEXT NOT NULL,
  category TEXT NOT NULL,
  score REAL NOT NULL DEFAULT 0,
  passed INTEGER NOT NULL DEFAULT 0,
  criteria_json TEXT NOT NULL DEFAULT '{}',
  latency_ms INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  output TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  err TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`,
  'CREATE INDEX IF NOT EXISTS idx_eval_results_run ON eval_results(run_id)',
  'CREATE INDEX IF NOT EXISTS idx_eval_runs_started ON eval_runs(started_at DESC)',
  'CREATE INDEX IF NOT EXISTS idx_eval_results_case ON eval_results(case_id)',
];

// A guard the endpoint checks before it runs anything: every statement must be additive.
export function isAdditive(sql) {
  const s = String(sql || '');
  if (/\b(ALTER|DROP|DELETE|UPDATE|INSERT|REPLACE|TRUNCATE|ATTACH|PRAGMA)\b/i.test(s)) return false;
  // An FTS5 index is a table of its own; creating one adds, it does not change what exists.
  if (/^\s*CREATE\s+VIRTUAL\s+TABLE\s+IF\s+NOT\s+EXISTS\b/i.test(s)) return /\bUSING\s+fts5\b/i.test(s);
  return /^\s*CREATE\s+(TABLE|INDEX)\s+IF\s+NOT\s+EXISTS\b/i.test(s);
}
