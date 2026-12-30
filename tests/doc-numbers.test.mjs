// Regression: a number that comes from a file the user attached must survive to the answer exactly as
// the file writes it, in Arabic and in English, with separators and with a long digit run.
import { test, ok, eq } from './tiny.mjs';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');
const start = src.indexOf('function docVerbatimNumbers');
const end = src.indexOf('function latinDigitsInCode');
const docVerbatimNumbers = new Function(src.slice(start, end) + '; return docVerbatimNumbers;')();

const DOC = 'تمت الموافقة على ميزانية تسويق شهر يناير بمبلغ 45,000 جنيه، بزيادة 12% عن ديسمبر. رقم الدعم الفني هو 19555، ومواعيد العمل من 9 صباحاً إلى 5 مساءً.';

test('a number written in Arabic-Indic digits comes back as the file writes it', () => {
  eq(docVerbatimNumbers('الميزانية ٤٥٬٠٠٠ جنيه والرقم ١٩٥٥٥.', DOC), 'الميزانية 45,000 جنيه والرقم 19555.');
});

test('an English answer keeps the same numbers', () => {
  eq(docVerbatimNumbers('The budget is 45,000 EGP and support is 19555.', DOC), 'The budget is 45,000 EGP and support is 19555.');
});

test('the separator the file uses is the separator that comes back', () => {
  ok(docVerbatimNumbers('الميزانية ٤٥٠٠٠ جنيه', DOC).includes('45,000'), 'comma kept');
  ok(docVerbatimNumbers('النسبة ١٢ بالمئة', DOC).includes('12'), 'percent value kept');
});

test('a number the file does not contain is not rewritten', () => {
  eq(docVerbatimNumbers('الميزانية ٩٩٩٩٩ جنيه', DOC), 'الميزانية ٩٩٩٩٩ جنيه');
});

// The reply carries neither the model's suggestion markers nor the plan list unless the question was
// about paying, and an English question is answered in English even when the file is in Arabic.
import { cleanAnswerTail } from '../worker/src/facts.js';

test('suggestion markers never reach the reader', () => {
  const out = cleanAnswerTail('الميزانية 45,000 جنيه.\n\n<<الميزانية زادت قد إيه؟ | مين المسؤول؟>>', 'الميزانية كام؟');
  eq(out, 'الميزانية 45,000 جنيه.');
});

test('a multi-line marker run is removed whole', () => {
  const out = cleanAnswerTail('الرد.\n<<سؤال 1 | سؤال 2 |\nسؤال 3>>\nآخر سطر.', 'اسألني');
  eq(out, 'الرد.\nآخر سطر.');
});

test('the plan list is dropped from an answer that was not about paying', () => {
  const out = cleanAnswerTail('الميزانية 45,000 جنيه.\nأسعار مُدرِك: Pro بـ 100 جنيه في الشهر.\nالمجاني 25 رد في اليوم.', 'الميزانية كام في الملف؟');
  eq(out, 'الميزانية 45,000 جنيه.');
});

test('a real pricing question keeps the plan list', () => {
  const line = 'أسعار مُدرِك: Pro بـ 100 جنيه في الشهر أو 700 في السنة.';
  eq(cleanAnswerTail(line, 'بكام اشتراك مُدرِك؟'), line);
});
