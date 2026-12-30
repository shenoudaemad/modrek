// A greeting answers as a greeting: directly, in the language it was said in, without a model round
// trip or a review. The match must stay narrow — a greeting followed by a real request is a request.
import { readFileSync } from 'node:fs';
import { test, eq, ok } from './tiny.mjs';

const worker = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');
const start = worker.indexOf('const GREETING_WORDS =');
const fnAt = worker.indexOf('function isGreeting(t) {', start);
const end = worker.indexOf('\n}', fnAt);
if (start < 0 || fnAt < 0 || end < 0) throw new Error('greeting code not found in worker/src/index.js');
const src = worker.slice(start, end + 2);
const isGreeting = new Function(`${src}; return isGreeting;`)();

test('plain greetings in egyptian arabic are greetings', () => {
  for (const g of ['ازيك', 'ازيك يا صاحبي، عامل ايه النهاردة؟', 'السلام عليكم', 'صباح الخير', 'مساء الخير يا فندم', 'أهلاً']) {
    ok(isGreeting(g), 'greeting: ' + g);
  }
});

test('plain greetings in english are greetings', () => {
  for (const g of ['hello', 'hi', 'hey!', 'good morning', 'how are you?', "what's up"]) ok(isGreeting(g), 'greeting: ' + g);
});

test('a greeting with a request behind it is a request', () => {
  for (const q of ['ازيك، عايز أعرف أسعار الاشتراك', 'السلام عليكم ممكن تساعدني في كود بايثون', 'hello, what is the price?']) {
    eq(isGreeting(q), false, 'not a greeting: ' + q);
  }
});

test('a real question is never a greeting', () => {
  for (const q of ['انت مين؟', 'عاصمة مصر إيه؟', 'بكام الاشتراك؟', '٢٥٪ من ٨٠ كام؟']) eq(isGreeting(q), false, 'not a greeting: ' + q);
});

test('a long message is never a greeting, even if it opens with one', () => {
  eq(isGreeting('ازيك يا صاحبي عامل ايه النهاردة وانا كنت عايز اسألك على حاجة مهمة جدا'), false, 'too long');
});

test('the greeting answer exists in both languages', () => {
  ok(/GREETING_LINE_AR = '[^']+'/.test(worker), 'arabic line');
  ok(/GREETING_LINE_EN = "[^"]+"/.test(worker), 'english line');
});

test('the greeting is answered before the cache and the reviewer', () => {
  const greetAt = worker.indexOf('if (isGreeting(lastQ))');
  const cacheAt = worker.indexOf('const hit = ck ? GATED_CACHE.get(ck) : null;');
  ok(greetAt > 0 && cacheAt > 0, 'both exist');
  ok(greetAt < cacheAt, 'greeting runs first');
});

test('the reviewer has a deadline and the busy line has a retry', () => {
  ok(/const budgetMs = Math\.max\(1200, Number\(\(opts && opts\.budgetMs\) \|\| 9000\)\);/.test(worker), 'reviewer deadline');
  ok(/reviewArabic\(env, t0, \{ must: true, budgetMs: 3500 \}\)/.test(worker), 'short first attempt');
  ok(/reviewArabic\(env, t0, \{ must: true, budgetMs: 6000 \}\)/.test(worker), 'second attempt');
});
