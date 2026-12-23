// Arithmetic he can check on a calculator is computed here, never guessed by a model.
// A count, a duration, a percentage, a sum or an age has exactly one right answer; a model that
// sounds plausible and is wrong is the worst thing this product can send. So the engine answers
// these itself, before any provider is called, and the reviewer never sees them.
const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => String.fromCharCode(0x660 + Number(d)));
const latDigits = (s) => String(s).replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660));

const MONTHS = {
  'يناير': 1, 'فبراير': 2, 'مارس': 3, 'أبريل': 4, 'ابريل': 4, 'إبريل': 4, 'مايو': 5,
  'يونيو': 6, 'يونيه': 6, 'يوليو': 7, 'يوليه': 7, 'أغسطس': 8, 'اغسطس': 8,
  'سبتمبر': 9, 'أكتوبر': 10, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12,
};
const MONTH_KEYS = Object.keys(MONTHS).join('|');
const ASK_COUNT = /(كام|كم)\s*(يوم|أيام|ايام)|عدد\s*(أيام|ايام|يوم)/;

function daysInMonthAnswer(t, now) {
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

function percentOfAnswer(t) {
  if (!/٪|%|في المية|في المئه|في المية/.test(t)) return null;
  if (!/من/.test(t)) return null;
  const nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (nums.length !== 2) return null;
  const pct = nums[0], base = nums[1];
  if (!(pct >= 0 && pct <= 100) || !(base > 0)) return null;
  const val = Math.round((pct / 100) * base * 1000) / 1000;
  const show = Number.isInteger(val) ? String(val) : String(val).replace('.', '٫');
  return arDigits(String(pct)) + '٪ من ' + arDigits(String(base)) + ' = ' + arDigits(show) + '.';
}

function sumAnswer(t) {
  const m = t.match(/(\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const val = Math.round((a + b) * 1000) / 1000;
  return arDigits(String(a)) + ' + ' + arDigits(String(b)) + ' = ' + arDigits(String(val)) + '.';
}

function ageAnswer(t, now) {
  const m = t.match(/(اتولدت|اتولد|مواليد|اتولدو|ولدت)\D{0,12}(1[89]\d{2}|20\d{2})/);
  if (!m) return null;
  const year = Number(m[2]);
  const y = now.getFullYear();
  if (year > y || y - year > 120) return null;
  const age = y - year;
  return 'لو اتولدت سنة ' + arDigits(String(year)) + '، يبقى عندك ' + arDigits(String(age)) + ' سنة في ' + arDigits(String(y))
    + '، أو ' + arDigits(String(age - 1)) + ' لو عيد ميلادك لسه مجاش السنة دي.';
}

export function arithAnswer(q, now) {
  const t = latDigits(String(q || '')).replace(/\s+/g, ' ').trim();
  if (!t || t.length > 240) return null;
  const at = now || new Date();
  try {
    return daysInMonthAnswer(t, at) || percentOfAnswer(t) || sumAnswer(t) || ageAnswer(t, at);
  } catch (e) {
    return null;
  }
}
