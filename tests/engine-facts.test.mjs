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

// Regression: an English arithmetic question must be computed here, not handed to a model. This is the
// test that was recording the gap; it now records the fix, so the gap cannot come back quietly.
test('english percentage is computed, not left to the model', () => {
  eq(arithAnswer('25% of 80'), '25% of 80 = 20.');
  eq(arithAnswer('what is 25 percent of 80?'), '25% of 80 = 20.');
});

test('english sum is computed in latin digits', () => {
  eq(arithAnswer('12 + 30', undefined, 'en'), '12 + 30 = 42.');
  eq(arithAnswer('12 + 30', undefined, 'ar'), '١٢ + ٣٠ = ٤٢.');
});

test('english days-in-month is computed with the leap year', () => {
  ok(/February 2028 has 29 days/.test(arithAnswer('how many days in february 2028')), 'leap february');
});

test('english age question is computed', () => {
  const a = arithAnswer('how old am i if i was born in 1995');
  ok(a && /1995/.test(a) && /years?|you are/.test(a), 'age answered: ' + a);
});

test('an english question that is not arithmetic is still left to the model', () => {
  eq(arithAnswer('what is the capital of japan'), null);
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
