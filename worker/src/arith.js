// Arithmetic he can check on a calculator is computed here, never guessed by a model.
// A count, a duration, a percentage, a sum or an age has exactly one right answer; a model that
// sounds plausible and is wrong is the worst thing this product can send. So the engine answers
// these itself, before any provider is called, and the reviewer never sees them.
const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => String.fromCharCode(0x660 + Number(d)));
const latDigits = (s) => String(s).replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660));

// The same engine answers in the language it was asked in. An English arithmetic question used to fall
// through to the model, which is exactly where a plausible wrong number comes from, so the answer is
// computed here and written back in English.
const isEnglish = (t) => /[a-z]{2,}/i.test(t) && !/[\u0621-\u064a]/.test(t);
const show = (n, en) => (en ? String(n) : arDigits(String(n)));

const EN_MONTHS = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5, june: 6, jun: 6,
  july: 7, jul: 7, august: 8, aug: 8, september: 9, sep: 9, sept: 9, october: 10, oct: 10,
  november: 11, nov: 11, december: 12, dec: 12,
};
const EN_MONTH_KEYS = Object.keys(EN_MONTHS).join('|');
const EN_MONTH_NAME = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];

const MONTHS = {
  'يناير': 1, 'فبراير': 2, 'مارس': 3, 'أبريل': 4, 'ابريل': 4, 'إبريل': 4, 'مايو': 5,
  'يونيو': 6, 'يونيه': 6, 'يوليو': 7, 'يوليه': 7, 'أغسطس': 8, 'اغسطس': 8,
  'سبتمبر': 9, 'أكتوبر': 10, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12,
};
const MONTH_KEYS = Object.keys(MONTHS).join('|');
const ASK_COUNT = /(كام|كم)\s*(يوم|أيام|ايام)|عدد\s*(أيام|ايام|يوم)/;

function daysInMonthAnswer(t, now, en) {
  if (en) {
    const em = t.toLowerCase().match(new RegExp('\\b(' + EN_MONTH_KEYS + ')\\b'));
    if (!em || !/how many days|days in/i.test(t)) return null;
    const month = EN_MONTHS[em[1]];
    const ym = t.match(/(1[89]\d{2}|20\d{2}|21\d{2})/);
    const year = ym ? Number(ym[1]) : now.getFullYear();
    if (year < 1900 || year > 2200) return null;
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const leap = month === 2 ? (days === 29 ? ' It is a leap year.' : ' It is not a leap year.') : '';
    return EN_MONTH_NAME[month] + ' ' + year + ' has ' + days + ' days.' + leap;
  }
  const m = t.match(new RegExp('(' + MONTH_KEYS + ')'));
  if (!m) return null;
  if (!ASK_COUNT.test(t)) return null;
  const month = MONTHS[m[1]];
  const ym = t.match(/(1[89]\d{2}|20\d{2}|21\d{2})/);
  const year = ym ? Number(ym[1]) : now.getFullYear();
  if (year < 1900 || year > 2200) return null;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const name = m[1];
  const leap = days === 29 ? ' والسنة دي كبيسة.' : (month === 2 ? ' والسنة دي مش كبيسة.' : '.');
  return 'شهر ' + name + ' سنة ' + arDigits(String(year)) + ' فيه ' + arDigits(String(days)) + ' يوم' + leap;
}

function percentOfAnswer(t, en) {
  const pctWord = /٪|%|في المية|في المئه/.test(t) || /percent|per cent|%/i.test(t);
  if (!pctWord) return null;
  if (!(en ? /\bof\b/i.test(t) : /من/.test(t))) return null;
  const nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (nums.length !== 2) return null;
  const pct = nums[0], base = nums[1];
  if (!(pct >= 0 && pct <= 100) || !(base > 0)) return null;
  const val = Math.round((pct / 100) * base * 1000) / 1000;
  if (en) {
    const v = Number.isInteger(val) ? String(val) : String(val);
    return pct + '% of ' + base + ' = ' + v + '.';
  }
  const shown = Number.isInteger(val) ? String(val) : String(val).replace('.', '٫');
  return arDigits(String(pct)) + '٪ من ' + arDigits(String(base)) + ' = ' + arDigits(shown) + '.';
}

function sumAnswer(t, en) {
  const m = t.match(/(\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const val = Math.round((a + b) * 1000) / 1000;
  return show(a, en) + ' + ' + show(b, en) + ' = ' + show(val, en) + '.';
}

function ageAnswer(t, now, en) {
  const enM = en ? t.match(/born\D{0,20}(1[89]\d{2}|20\d{2})/i) : null;
  const m = enM ? [enM[0], 'born', enM[1]] : t.match(/(اتولدت|اتولد|مواليد|اتولدو|ولدت)\D{0,12}(1[89]\d{2}|20\d{2})/);
  if (!m) return null;
  const year = Number(m[2]);
  const y = now.getFullYear();
  if (year > y || y - year > 120) return null;
  const age = y - year;
  if (en) return 'If you were born in ' + year + ", you are " + age + ' in ' + y + ', or ' + (age - 1) + ' if your birthday has not come yet this year.';
  return 'لو اتولدت سنة ' + arDigits(String(year)) + '، يبقى عندك ' + arDigits(String(age)) + ' سنة في ' + arDigits(String(y))
    + '، أو ' + arDigits(String(age - 1)) + ' لو عيد ميلادك لسه مجاش السنة دي.';
}

// `lang` is the language the conversation is in, so a bare "12 + 30" typed in an English thread comes
// back in English digits instead of Arabic ones.
export function arithAnswer(q, now, lang) {
  const t = latDigits(String(q || '')).replace(/\s+/g, ' ').trim();
  if (!t || t.length > 240) return null;
  const at = now || new Date();
  const en = isEnglish(t) || (lang === 'en' && !/[\u0621-\u064a]/.test(t));
  try {
    return daysInMonthAnswer(t, at, en) || percentOfAnswer(t, en) || sumAnswer(t, en) || ageAnswer(t, at, en);
  } catch (e) {
    return null;
  }
}
