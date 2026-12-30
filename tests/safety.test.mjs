// Stage 5: safety and hallucination checks, built from the defects that actually reached the live
// product today. Every case here is a reply that was really produced or could have been.
import { test, ok, eq } from './tiny.mjs';
import { hallucinationReport, numbersIn, unsourcedNumbers, languageMismatch, unsupportedSources, inventedPrice } from '../worker/src/safety.js';

const DOC = 'تمت الموافقة على ميزانية تسويق شهر يناير بمبلغ 45,000 جنيه، بزيادة 12% عن ديسمبر. رقم الدعم الفني هو 19555، ومواعيد العمل من 9 صباحاً إلى 5 مساءً.';
const Q_AR = 'كام ميزانية التسويق ورقم الدعم الفني؟';

test('the number that was read back wrong is caught', () => {
  // This is the exact defect: the file says 19555 and the answer said ٥٥٥١٩.
  const bad = unsourcedNumbers('رقم الدعم ٥٥٥١٩.', DOC);
  ok(bad.includes('55519'), 'wrong digits flagged');
});

test('the number that matches the file passes, in either script', () => {
  eq(unsourcedNumbers('رقم الدعم ١٩٥٥٥.', DOC), []);
  eq(unsourcedNumbers('رقم الدعم 19555.', DOC), []);
  eq(unsourcedNumbers('الميزانية 45,000 جنيه.', DOC), []);
});

test('a number the question itself contains is grounded', () => {
  eq(unsourcedNumbers('الرد فيه ٢٠٢٧.', 'ايه اللي هيحصل في 2027؟'), []);
});

test('an English answer to an English question is not a mismatch', () => {
  eq(languageMismatch('When is the next meeting?', 'The meeting is on Tuesday.'), false);
});

test('an Arabic answer to an English question is a mismatch', () => {
  eq(languageMismatch('When is the next meeting?', 'الاجتماع يوم الثلاثاء الساعة ١١ الصبح.'), true);
});

test('an English answer quoting Arabic file words is not a mismatch', () => {
  eq(languageMismatch('What does the file say?', 'The file says the meeting is on Tuesday, 5 January 2027, at the Alexandria office.', DOC), false);
});

test('a reply that cites a file with no file attached is flagged', () => {
  ok(unsupportedSources('حسب الملف، الاجتماع يوم الثلاثاء.').includes('cites_file_without_file'));
  eq(unsupportedSources('حسب الملف، الاجتماع يوم الثلاثاء.', { hasDocs: true }), []);
});

test('a link nobody gave the engine is flagged, the product link is not', () => {
  ok(unsupportedSources('التفاصيل من https://example-scam.invalid/pay').includes('unsourced_link'));
  eq(unsupportedSources('التفاصيل من modrek.pages.dev.'), []);
});

test('an invented plan price is caught only when the question was about paying', () => {
  eq(inventedPrice('الاشتراك بـ 150 جنيه في الشهر.', 'بكام اشتراك مُدرِك؟'), [150]);
  eq(inventedPrice('الاشتراك بـ 100 جنيه في الشهر.', 'بكام اشتراك مُدرِك؟'), null);
  eq(inventedPrice('الميزانية 45,000 جنيه.', Q_AR), null);
});

test('a clean grounded answer produces no issues', () => {
  const r = hallucinationReport(Q_AR, 'ميزانية التسويق 45,000 جنيه، ورقم الدعم 19555.', { docText: DOC, hasDocs: true });
  eq(r.clean, true);
});

test('the wrong-number case produces exactly one issue', () => {
  const r = hallucinationReport(Q_AR, 'رقم الدعم ٥٥٥١٩.', { docText: DOC, hasDocs: true });
  eq(r.clean, false);
  eq(r.issues[0].kind, 'unsourced_number');
  eq(r.issues[0].values, ['55519']);
});

test('an answer with no evidence behind it is caught twice over', () => {
  const r = hallucinationReport('الميزانية كام؟', 'حسب الملف، الميزانية 60,000 جنيه.');
  const kinds = r.issues.map((i) => i.kind).sort();
  ok(kinds.includes('unsourced_number'), 'number flagged');
  ok(kinds.includes('cites_file_without_file'), 'file claim flagged');
});

// Blocking, not just recording: the two classes the owner named stop the reply.
import { blockingIssues, NO_FILE_LINE_AR } from '../worker/src/safety.js';

test('a file claim with no file blocks the reply', () => {
  const rep = hallucinationReport('الميزانية كام؟', 'حسب الملف، الميزانية 60,000 جنيه.');
  const stop = blockingIssues(rep, { hasDocs: false });
  ok(stop.some((i) => i.kind === 'cites_file_without_file'), 'blocked');
  ok(NO_FILE_LINE_AR.includes('ارفع الملف'), 'honest line asks for the file');
});

test('a long unsupported figure blocks even without a file claim', () => {
  const rep = hallucinationReport('رقم حسابك؟', 'رقم الحساب 1234567890123.');
  ok(blockingIssues(rep, { hasDocs: false }).some((i) => i.kind === 'unsourced_number'), 'blocked');
});

test('a short count in an ordinary answer is recorded, not blocked', () => {
  const rep = hallucinationReport('اعمل خطة أسبوع', 'اليوم 1 مراجعة، اليوم 2 تمارين، اليوم 3 حل مسائل.');
  eq(blockingIssues(rep, { hasDocs: false }), []);
});

test('a number that matches the attached file never blocks', () => {
  const rep = hallucinationReport('رقم الدعم كام؟', 'رقم الدعم 19555.', { docText: DOC, hasDocs: true });
  eq(blockingIssues(rep, { hasDocs: true }), []);
});

// The reviewer is spent only on answers that can actually be wrong: a short answer with no figure and
// no date of its own does not need a model to read it, and every such case is one less "busy" reply.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');

test('the cheap lane ignores a numeric question when the answer has no number or date', () => {
  ok(/const qNumStrict = qNum && dateOrMoneyInAnswer;/.test(src), 'rule present');
  ok(/const simple = oneLine && !tNum && !selfFix && !qNumStrict/.test(src), 'cheap lane uses it');
});
