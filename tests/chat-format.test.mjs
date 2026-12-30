// The two chat-format defects that reached a customer, kept as tests: follow-up chips that leaked
// their raw <<...>> syntax, and an identity question answered with an apology. Both are checked
// against the shipped files, so a regression fails here before it reaches him.
import { readFileSync } from 'node:fs';
import { test, eq, ok } from './tiny.mjs';

const app = readFileSync(new URL('../js/app-24.js', import.meta.url), 'utf8');
const worker = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');

// Pull the real fq() out of the shipped file and run it, so the test cannot drift from the app.
const fqSrc = app.match(/function fq\(t\)\{[^\n]*\}/);
if (!fqSrc) throw new Error('fq() not found in js/app-24.js — the test needs updating');
const fq = new Function(`${fqSrc[0]}; return fq;`)();

test('chips at the end of a line are parsed', () => {
  const r = fq('القاهرة.\n<<سؤال واحد | سؤال تاني>>');
  eq(r.c, 'القاهرة.\n', 'text');
  eq(r.f, ['سؤال واحد', 'سؤال تاني'], 'chips');
});

test('chips on the same line as the answer are parsed', () => {
  const r = fq('القاهرة. <<تاريخها إيه؟ | مساحتها؟>>.');
  eq(r.c, 'القاهرة.', 'trailing sentence kept');
  eq(r.f, ['تاريخها إيه؟', 'مساحتها؟'], 'chips');
});

test('a chip that names an internal tool is dropped', () => {
  const r = fq('القاهرة. <<تحب تعرف أكتر عن تاريخها؟ | نفذ reminder_add للزيارة؟>>.');
  eq(r.f, ['تحب تعرف أكتر عن تاريخها؟'], 'tool chip removed');
});

test('tool names in any phrasing are dropped', () => {
  for (const bad of ['نفذ reminder_add للباراة', 'استخدم gmail_search', 'شغّل calendar_create بكرة', 'github_pr_create']) {
    const r = fq(`باريس. <<${bad} | سؤال عادي>>`);
    eq(r.f, ['سؤال عادي'], `dropped: ${bad}`);
  }
});

test('a stray << without a closing >> is left alone', () => {
  const r = fq('س = 5 << 3');
  eq(r.c, 'س = 5 << 3', 'text untouched');
  eq(r.f, [], 'no chips');
});

test('plain text is unchanged', () => {
  const r = fq('باريس.');
  eq(r.c, 'باريس.', 'text');
  eq(r.f, [], 'no chips');
});

test('the identity answer is decided before the cache and the repeat short circuit', () => {
  const idAt = worker.indexOf("if (IDENTITY_RE.test(lastQ) && lastQ.length <= 120)");
  const cacheAt = worker.indexOf('const hit = ck ? GATED_CACHE.get(ck) : null;');
  const heldAt = worker.indexOf('if (rec && rec.n >= 2 && Date.now() - rec.at < 60000)');
  ok(idAt > 0, 'identity block exists');
  ok(cacheAt > 0 && heldAt > 0, 'cache and repeat blocks exist');
  ok(idAt < cacheAt, 'identity runs before the answer cache');
  ok(idAt < heldAt, 'identity runs before the repeat short circuit');
});

test('the identity answer follows the language of the question', () => {
  ok(worker.includes('IDENTITY_EN_LINE'), 'an English identity line exists');
  ok(/const en = langOfText\(lastQ\) === 'en';/.test(worker), 'language is read from the question');
  ok(/\(en \? IDENTITY_EN_LINE : IDENTITY_LINE\)/.test(worker), 'the matching line is chosen');
});

test('the chat request carries the answer class', () => {
  ok(/var body=\{model:prof\(\)\.api\|\|model,tier:prof\(\)\.tier,/.test(app), 'tier is sent with the body');
});

test('no provider name reaches the picker labels', () => {
  const picker = app.slice(app.indexOf('var MODELS=['), app.indexOf('var PROFILES='));
  // The stored ids are internal and never shown; the label and the description are what he reads.
  const labels = [...picker.matchAll(/\['[^']+','([^']+)','([^']+)'\]/g)].map((m) => m[1] + ' ' + m[2]).join(' | ');
  ok(labels.length > 0, 'labels parsed');
  ok(!/openai|anthropic|google|gemini|claude|meta|gpt/i.test(labels), 'labels name no provider: ' + labels);
});
