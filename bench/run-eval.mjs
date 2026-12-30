// Runs the golden set against the real engine and writes two files: a JSON run for the dashboard and a
// .sql file of INSERTs for the eval tables. It spends one reply per case, so it is capped on purpose:
// the free plan is 25 replies a day, and a run must never eat a day of them by accident.
//
//   node bench/run-eval.mjs --token-file /tmp/modrek-session.txt [--limit 6] [--tag nightly]
//
// The token is the session token the app stores (modrek_session.token). Without one the script runs
// the golden set against a local stub so the pipeline can be checked without touching production.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { GOLDEN, runEval, runRows, insertStatements } from '../worker/src/eval.js';

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const HARD_CAP = 10;            // never more than ten replies in one run
const LIMIT = Math.min(Number(arg('limit', 6)) || 6, HARD_CAP);
const TAG = arg('tag', 'manual');
const TOKEN_FILE = arg('token-file', '');
const EP = arg('endpoint', 'https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages');

// Pick a spread of cases rather than the first N: both languages, and every category at least once.
function pick(cases, n) {
  const seen = new Set();
  const first = [];
  for (const c of cases) {
    if (seen.has(c.category)) continue;
    seen.add(c.category);
    first.push(c);
  }
  const rest = cases.filter((c) => !first.includes(c));
  return first.concat(rest).slice(0, n);
}

const token = TOKEN_FILE && existsSync(TOKEN_FILE) ? readFileSync(TOKEN_FILE, 'utf8').trim() : '';

// The stub answers every case with a short, honest line so the pipeline can be exercised for free.
const stub = async (_messages, opts) => ({
  text: opts.case.lang === 'en' ? 'Stub answer.' : 'إجابة تجريبية.',
  tokens: 12,
});

const live = async (messages) => {
  const t0 = Date.now();
  const r = await fetch(EP, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ model: 'modrek-ai', max_tokens: 600, messages }),
  });
  const j = await r.json().catch(() => ({}));
  const text = j && j.content && j.content[0] ? j.content[0].text : '';
  // Cost is scored on output tokens: the prompt is the product's own system block, not the answer's price.
  const tokens = (j && j.usage && (j.usage.output_tokens || 0)) || 0;
  return { text: text || (j.error && j.error.message) || '', tokens, ms: Date.now() - t0, model: j.model || '' };
};

const cases = pick(GOLDEN, LIMIT);
console.log(`running ${cases.length} of ${GOLDEN.length} cases against ${token ? 'the live engine' : 'a local stub'} (cap ${HARD_CAP})`);

const run = await runEval({
  chat: token ? live : stub,
  cases,
  tag: TAG,
  onResult: (r) => console.log(`  ${r.passed ? 'pass' : 'FAIL'}  ${r.caseId.padEnd(16)} ${Math.round(r.score * 100)}  ${r.latencyMs}ms`),
});

const rows = runRows(run);
writeFileSync(new URL('./last-run.json', import.meta.url), JSON.stringify({ run, rows }, null, 2));
const stmts = insertStatements(rows);
const sql = stmts.map((s) => {
  const vals = s.params.map((v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`));
  let i = 0;
  return s.sql.replace(/\?/g, () => vals[i++]) + ';';
}).join('\n');
writeFileSync(new URL('./last-run.sql', import.meta.url), sql + '\n');

const s = run.summary;
console.log(`\n${s.passed}/${s.cases} passed · score ${Math.round(s.score * 100)} · p95 ${s.latencyP95Ms}ms · ${s.tokens} tokens`);
console.log('wrote bench/last-run.json and bench/last-run.sql');
if (!token) console.log('no --token-file given: this was a stub run, not a real measurement');
process.exit(s.passed === s.cases ? 0 : 1);
