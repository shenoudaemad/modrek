// The rules that keep a number out of a model's imagination: arithmetic is computed, prices come from
// the product facts, and an invented price never ships. These run the shipped modules directly.
import { test, eq, ok } from './tiny.mjs';
import { arithAnswer } from '../worker/src/arith.js';
import { guardAnswer, PRICE_Q_RE, PLAN_PRICES } from '../worker/src/facts.js';

test('a percentage is computed, not guessed', () => {
  eq(arithAnswer('٢٥٪ من ٨٠ كام؟'), '٢٥٪ من ٨٠ = ٢٠.');
});

test('western digits get the same arabic answer', () => {
  eq(arithAnswer('25% من 80'), '٢٥٪ من ٨٠ = ٢٠.');
});

// Known scope, recorded on purpose: the arithmetic path answers in Arabic, so an English question
// falls through to the model in English rather than getting an Arabic number back.
test('english arithmetic is left to the model by design', () => {
  eq(arithAnswer('25% of 80'), null);
});

test('a plain sum is computed', () => {
  ok(arithAnswer('12 + 30 كام') || arithAnswer('12+30'), 'a sum is answered');
});

test('a non-arithmetic question is left to the model', () => {
  eq(arithAnswer('ازيك يا صاحبي'), null);
});

test('an invented price is caught', () => {
  const out = guardAnswer('الاشتراك 300 جنيه في الشهر', 'بكام الاشتراك؟');
  ok(out && /300/.test(String(out)) === false, 'the invented price does not ship as is');
});

test('a real plan price passes untouched', () => {
  eq(guardAnswer('Pro بـ 100 جنيه في الشهر', 'بكام الاشتراك؟'), null);
});

test('price questions are recognized in both registers', () => {
  ok(PRICE_Q_RE.test('بكام الاشتراك؟'), 'egyptian');
  ok(PRICE_Q_RE.test('كم سعر الخطة'), 'msa');
  ok(!PRICE_Q_RE.test('ازيك'), 'not a price question');
});

test('the plan prices are the four the product sells', () => {
  eq(PLAN_PRICES.slice().sort((a, b) => a - b), [100, 200, 700, 1000]);
});
