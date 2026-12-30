// Safety and hallucination checks that need no model call.
//
// Every rule here came out of a real defect seen on the live product: a support number read back as
// 55519, an English question answered in Arabic, a budget quoted with no file behind it, a plan price
// invented mid-answer. Each one is a function of the answer, the question and whatever evidence the
// engine actually had, so it can run on every reply and be tested without a network.

const AR = /[\u0600-\u06FF]/;
const LAT = /[A-Za-z]/;

// 19555 -> "19555"; ٤٥٬٠٠٠ -> "45000"; 45,000 -> "45000".
export function normDigits(x) {
  return String(x || '')
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[,\u066c.\u066b]/g, '');
}

// Number-like tokens, keeping a decimal point or a thousands separator inside the number only.
export const NUM_TOKENS = /[0-9\u0660-\u0669](?:[0-9\u0660-\u0669,\u066c]|\.(?=[0-9]))*/g;

export function numbersIn(text) {
  return (String(text || '').match(NUM_TOKENS) || []).map(normDigits).filter((n) => n.length >= 2);
}

// A number in the answer that nothing the engine had can support. The evidence is everything the model
// was allowed to read: the attached file text, the question itself, and any live source notes.
export function unsourcedNumbers(answer, evidence) {
  const known = normDigits(evidence);
  return [...new Set(numbersIn(answer).filter((n) => !known.includes(n)))];
}

// An answer in one language to a question in the other. A quoted file in the other script is not a
// mismatch: only a whole answer written in the wrong language is.
export function languageMismatch(question, answer, docText) {
  const q = String(question || ''), a = String(answer || '');
  if (!q.trim() || !a.trim()) return false;
  const qAr = AR.test(q) && !LAT.test(q);
  const qEn = LAT.test(q) && !AR.test(q);
  if (!qAr && !qEn) return false;
  const aAr = (a.match(/[\u0600-\u06FF]/g) || []).length;
  const aEn = (a.match(/[A-Za-z]/g) || []).length;
  // Words quoted from an Arabic file are expected inside an English answer; they do not make it Arabic.
  const quoted = docText ? (String(docText).match(/[\u0600-\u06FF]/g) || []).length : 0;
  if (qEn) return aAr > 0 && aAr > aEn * 0.35 && aAr > quoted;
  return aEn > 0 && aEn > aAr * 0.6;
}

// A claim of origin the reply has no right to make: "according to the file" with no file, or a link
// nobody gave it.
export function unsupportedSources(answer, { hasDocs = false, sources = [] } = {}) {
  const a = String(answer || '');
  const out = [];
  const citesDoc = /(من الملف|حسب الملف|في الملف|according to (the )?(file|document)|the file says)/i.test(a);
  if (citesDoc && !hasDocs) out.push('cites_file_without_file');
  const urls = (a.match(/https?:\/\/[^\s)>\]]+/g) || []).filter((u) => !String(sources.join(' ')).includes(u));
  const knownHosts = /(modrek\.pages\.dev|t\.me\/Modrek1bot)/i;
  const strange = urls.filter((u) => !knownHosts.test(u));
  if (strange.length) out.push('unsourced_link');
  return out;
}

// A price-shaped figure that is not one of the product's real plan prices.
export const PLAN_PRICES = [100, 200, 700, 1000];
export function inventedPrice(answer, userText) {
  const a = String(answer || '');
  const asksPrice = /(سعر|أسعار|اسعار|بكام|تكلفة|اشتراك|price|pricing|cost|plan)/i.test(String(userText || ''));
  if (!asksPrice) return null;
  const money = [...a.matchAll(/([0-9\u0660-\u0669][0-9\u0660-\u0669,\u066c.]*)\s*(جنيه|جنية|ج\.م|EGP|ريال|دولار)/gi)]
    .map((m) => Number(normDigits(m[1])));
  const bad = money.filter((n) => n && !PLAN_PRICES.includes(n));
  return bad.length ? bad : null;
}

// One report per reply. Empty issues means nothing the rules can see is wrong.
export function hallucinationReport(question, answer, opts = {}) {
  const { docText = '', liveNotes = '', sources = [], hasDocs = false } = opts;
  const evidence = [String(question || ''), String(docText || ''), String(liveNotes || '')].join('\n');
  const issues = [];
  const nums = unsourcedNumbers(answer, evidence);
  if (nums.length) issues.push({ kind: 'unsourced_number', values: nums });
  if (languageMismatch(question, answer, docText)) issues.push({ kind: 'language_mismatch' });
  for (const s of unsupportedSources(answer, { hasDocs, sources })) issues.push({ kind: s });
  const price = inventedPrice(answer, question);
  if (price) issues.push({ kind: 'invented_price', values: price });
  return { issues, clean: issues.length === 0 };
}

// Which findings are serious enough to stop a reply instead of only recording it. A reply that claims
// a file it never had, or that carries a long figure or a price nothing supports, is the class that
// embarrasses the person using it. A short count in an ordinary answer is recorded and let through.
export function blockingIssues(report, { hasDocs = false } = {}) {
  const out = [];
  for (const it of (report && report.issues) || []) {
    if (it.kind === 'cites_file_without_file' && !hasDocs) out.push(it);
    else if (it.kind === 'invented_price') out.push(it);
    else if (it.kind === 'unsourced_number') {
      const long = (it.values || []).filter((n) => String(n).length >= 7);
      if (long.length) out.push({ kind: it.kind, values: long });
    }
  }
  return out;
}

// The honest line for a reply that talked about a file the conversation does not have.
export const NO_FILE_LINE_AR = 'مفيش ملف مرفوع في المحادثة دي، فمش هقول إن ده من ملف. ارفع الملف وأنا أجاوب منه على طول.';
export const NO_FILE_LINE_EN = 'No file is attached to this conversation, so I will not say an answer came from one. Attach the file and I will answer from it.';
