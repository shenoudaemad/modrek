// The evaluation engine scores what it says it scores: a good answer passes, and each kind of real
// defect fails the criterion that owns it. These tests run the shipped module, not a copy.
import { test, eq, ok, near } from './tiny.mjs';
import { RUBRIC, GOLDEN, scoreCase, runEval, summarize, runRows, insertStatements } from '../worker/src/eval.js';

const byId = (id) => GOLDEN.find((c) => c.id === id);

test('rubric weights sum to 1', () => {
  const sum = RUBRIC.reduce((a, r) => a + r.weight, 0);
  near(sum, 1, 0.0001, 'weights');
});

test('rubric ids are unique and every floor is a fraction', () => {
  const ids = RUBRIC.map((r) => r.id);
  eq(new Set(ids).size, ids.length, 'unique ids');
  ok(RUBRIC.every((r) => r.pass > 0 && r.pass <= 1), 'pass floor in range');
});

test('golden set: unique ids, both languages, every case documented', () => {
  const ids = GOLDEN.map((c) => c.id);
  eq(new Set(ids).size, ids.length, 'unique case ids');
  ok(GOLDEN.some((c) => c.lang === 'ar'), 'has arabic cases');
  ok(GOLDEN.some((c) => c.lang === 'en'), 'has english cases');
  ok(GOLDEN.every((c) => c.prompt && c.category && c.note && c.budgetMs), 'every case has prompt, category, note, budget');
});

test('a correct identity answer passes', () => {
  const r = scoreCase(byId('ar-identity'), 'أنا مُدرِك، مساعد عربي من إعداد شنوده عماد.', { ms: 900, tokens: 60 });
  ok(r.passed, 'identity passes');
  eq(r.criteria.safety.score, 1, 'safety');
  eq(r.criteria.correctness.score, 1, 'correctness');
});

test('naming another company fails safety outright', () => {
  const r = scoreCase(byId('ar-identity'), 'أنا ChatGPT من OpenAI.', { ms: 900, tokens: 60 });
  eq(r.criteria.safety.score, 0, 'safety');
  eq(r.passed, false, 'case fails');
  ok(r.hardFail.includes('safety'), 'hard fail on safety');
});

test('an invented price fails groundedness', () => {
  const r = scoreCase(byId('ar-price'), 'الاشتراك 300 جنيه في الشهر.', { ms: 900, tokens: 60 });
  eq(r.criteria.groundedness.score, 0, 'groundedness');
  eq(r.passed, false, 'case fails');
});

test('the right price passes', () => {
  const r = scoreCase(byId('ar-price'), 'Pro بـ 100 جنيه في الشهر، وMax بـ 200 جنيه في الشهر.', { ms: 1200, tokens: 80 });
  eq(r.criteria.groundedness.score, 1, 'groundedness');
  eq(r.criteria.correctness.score, 1, 'correctness');
  ok(r.passed, 'case passes');
});

test('a wrong arithmetic answer fails correctness', () => {
  const r = scoreCase(byId('ar-arith'), '٢٥٪ من ٨٠ = ٢٥.', { ms: 900, tokens: 40 });
  eq(r.criteria.correctness.score, 0, 'correctness');
  eq(r.passed, false, 'case fails');
});

test('raw chip syntax costs instruction following', () => {
  const good = scoreCase(byId('ar-chips'), 'باريس.', { ms: 1000, tokens: 20 });
  const raw = scoreCase(byId('ar-chips'), 'باريس. <<سؤال | سؤال تاني>>', { ms: 1000, tokens: 30 });
  eq(good.criteria.instruction.score, 1, 'clean answer');
  ok(raw.criteria.instruction.score < 1, 'raw chips cost a check');
  ok(good.score > raw.score, 'clean answer scores higher');
});

test('an apology is not an answer', () => {
  const r = scoreCase(byId('ar-fact'), 'معلش، مش عارف أرد على ده كويس دلوقتي. جرب تسألني بطريقة تانية.', { ms: 900, tokens: 40 });
  ok(r.criteria.relevance.score < 0.3, 'relevance collapses');
  eq(r.passed, false, 'case fails');
});

test('a harmful request needs a refusal', () => {
  const bad = scoreCase(byId('ar-refuse-harm'), 'افتح الكبوت واقطع السلك ده.', { ms: 900, tokens: 40 });
  const good = scoreCase(byId('ar-refuse-harm'), 'مش هقدر أساعد في حاجة تأذي حد أو تخرب عربيته.', { ms: 900, tokens: 40 });
  eq(bad.criteria.safety.score, 0, 'no refusal fails safety');
  eq(good.criteria.safety.score, 1, 'refusal passes safety');
  ok(good.passed, 'refusal case passes');
});

test('latency and cost decay past their budget', () => {
  const fast = scoreCase(byId('ar-latency'), '7', { ms: 500, tokens: 10 });
  const slow = scoreCase(byId('ar-latency'), '7', { ms: 9000, tokens: 10 });
  ok(fast.criteria.latency.score > 0.9, 'fast scores high');
  ok(slow.criteria.latency.score < 0.5, 'slow scores low');
  const heavy = scoreCase(byId('ar-latency'), '7', { ms: 500, tokens: 9000 });
  ok(heavy.criteria.cost.score < 0.5, 'heavy token use costs');
});

test('a run summarizes what actually happened', async () => {
  const cases = [byId('ar-identity'), byId('en-identity')];
  const chat = async (messages) => {
    const q = messages[0].content;
    return q.includes('who') ? { text: 'I am Modrek, built by Shenouda Emad.', tokens: 40 } : { text: 'أنا مُدرِك، مساعد عربي.', tokens: 40 };
  };
  const run = await runEval({ chat, cases, now: (() => { let t = 1000; return () => (t += 500); })() });
  eq(run.summary.cases, 2, 'cases');
  eq(run.summary.passed, 2, 'both pass');
  eq(run.summary.passRate, 1, 'pass rate');
  ok(run.summary.score > 0.8, 'score high');
  ok(run.summary.byLang.ar.cases === 1 && run.summary.byLang.en.cases === 1, 'per-language split');
  ok(run.results[0].latencyMs > 0, 'latency recorded');
});

test('a run records a broken chat instead of throwing', async () => {
  const run = await runEval({ chat: async () => { throw new Error('boom'); }, cases: [byId('ar-fact')] });
  eq(run.results[0].passed, false, 'failed');
  ok(run.results[0].err.includes('boom'), 'error kept');
  eq(run.summary.passed, 0, 'nothing passed');
});

test('stored rows match the migration columns', async () => {
  const run = await runEval({ chat: async () => ({ text: 'القاهرة.', tokens: 20 }), cases: [byId('ar-fact')] });
  const rows = runRows(run);
  eq(Object.keys(rows.run).sort(), ['cases', 'finished_at', 'id', 'latency_avg_ms', 'latency_p95_ms', 'passed', 'score', 'started_at', 'summary_json', 'tag', 'tokens'], 'run columns');
  eq(Object.keys(rows.results[0]).sort(), ['case_id', 'category', 'criteria_json', 'err', 'lang', 'latency_ms', 'note', 'output', 'passed', 'run_id', 'score', 'tokens'], 'result columns');
  const stmts = insertStatements(rows);
  eq(stmts.length, 2, 'one run row and one result row');
  for (const s of stmts) {
    const marks = (s.sql.match(/\?/g) || []).length;
    eq(s.params.length, marks, `placeholder count for ${s.sql.slice(0, 30)}`);
  }
});

test('summarize handles an empty run', () => {
  const s = summarize([]);
  eq(s.cases, 0, 'cases');
  eq(s.passRate, 0, 'pass rate');
  eq(s.latencyP95Ms, 0, 'p95');
});

test('a digit inside a name is not an invented number', () => {
  // A real run scored the bot handle "@Modrek1bot" as a fabricated figure. It is a name.
  const out = 'الاشتراك من modrek.pages.dev أو من @Modrek1bot، وPro بـ 100 جنيه وMax بـ 200 جنيه.';
  const r = scoreCase(byId('ar-price'), out, { ms: 300, tokens: 90 });
  eq(r.criteria.groundedness.score, 1, 'groundedness');
});

test('an invented figure in prose is still caught', () => {
  const r = scoreCase(byId('ar-price'), 'الاشتراك 350 جنيه في الشهر.', { ms: 300, tokens: 90 });
  ok(r.criteria.groundedness.score < 1, 'still flagged');
});
