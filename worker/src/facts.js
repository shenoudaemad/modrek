// One source for every number the product may quote. The model gets this block with each answer, price
// questions are answered here instead of by the model, and any price-shaped number outside PLAN_PRICES
// is replaced before the reply leaves the engine.
export const PLAN_PRICES = [100, 200, 700, 1000];

export const SITE_LINK = 'modrek.pages.dev';
export const BOT_LINK = '@Modrek1bot';

export const PRICING_ANSWER =
  'أسعار مُدرِك: Pro بـ 100 جنيه في الشهر أو 700 في السنة (50 رد في اليوم)، وMax بـ 200 جنيه في الشهر أو 1,000 في السنة ' +
  '(من غير حد يومي وأقوى موديل). المجاني 25 رد في اليوم بدون كارت. الدفع فودافون كاش والمراجعة يدوية، ' +
  'ولو الطلب اترفض تقدر تبعت تاني بعد 10 أيام. التفاصيل والاشتراك من ' + SITE_LINK + '، والبوت ' + BOT_LINK + '.';

export const PRODUCT_FACTS = [
  'حقائق المنتج — استخدم الأرقام دي حرفياً. ممنوع تألّف سعر أو حد أو رقم من عندك، ولو حاجة مش موجودة هنا قول إنك هتتأكد مع صاحب مُدرِك.',
  '- الاسم الرسمي بالظبط: مُدرِك (Modrek). اكتبه دايماً مُدرِك بالشكل ده، وممنوع تكتبه مودرك أو مدرك. الموقع: ' + SITE_LINK + '. البوت على تيليجرام: ' + BOT_LINK + '.',
  '- المجاني: 25 رد في اليوم، بدون كارت، وطابور أبطأ وقت الضغط.',
  '- Pro: 100 جنيه في الشهر أو 700 جنيه في السنة. 50 رد في اليوم، قراءة الصور والمستندات، صور بجودة أعلى، ردود صوتية، وذاكرة أطول.',
  '- Max: 200 جنيه في الشهر أو 1,000 جنيه في السنة. ردود من غير حد يومي، أقوى موديل، وأطول ذاكرة.',
  '- الدفع: فودافون كاش، والمراجعة يدوية. رقم المحفظة بيظهر في صفحة الاشتراك جوه الموقع — متقولوش في الرد.',
  '- لو طلب اشتراك اترفض: تقدر تبعت طلب جديد بعد 10 أيام، والرفض المتكرر بيقفل الطلبات نهائي.',
  '- مفيش أسعار ولا خطط تانية غير اللي فوق. لو حد قال سعر مختلف، صحّحه بالأرقام دي.',
].join('\n');

// A number followed by a currency word that is not a real plan price means the reply invented one.
const MONEY_RE = /(\d[\d,\.]*)\s*(جنيه|جنية|جنيهًا|جنيهات|ج\.م|EGP)/gi;

// Numbers that are limits or durations rather than prices: allowed when the question is about paying.
const LIMIT_NUMBERS = [25, 50, 10, 30, 365];
const PRICE_SOFT_RE = /(أدفع|ادفع|هيدفع|دفع|فلوس|جنيه|سعر|بكام|تكلفة|اشتراك|أشترك|اشترك|price|cost|pay|subscri)/i;

export function guardAnswer(text, userText) {
  const s = String(text || '');
  let invented = false;
  for (const m of s.matchAll(MONEY_RE)) {
    const n = Number(String(m[1]).replace(/[,\.]/g, ''));
    if (!PLAN_PRICES.includes(n)) { invented = true; break; }
  }
  // A bare number with no currency word is still a price when the person asked about paying for the product.
  if (!invented && userText && PRICE_SOFT_RE.test(String(userText))) {
    const nums = [...s.replace(/[,\.]/g, '').matchAll(/\d+/g)].map((m) => Number(m[0]));
    if (nums.some((n) => !PLAN_PRICES.includes(n) && !LIMIT_NUMBERS.includes(n))) invented = true;
  }
  return invented ? PRICING_ANSWER : null;
}

// A pricing question is answered from the facts, not by the model, so the numbers cannot drift.
const PRICE_WORD = '(سعر|أسعار|اسعار|بكام|تكلفة|أدفع|ادفع|هيدفع|دفع|أشترك|اشترك|price|pricing|plans?)';
const PLAN_WORD = '(مُدرِك|modrek|pro|max|برو|ماكس|اشتراك|باقة|باقات|خطة|خطط|plans?)';
export const PRICE_Q_RE = new RegExp(
  PRICE_WORD + '[\\s\\S]{0,40}' + PLAN_WORD + '|' + PLAN_WORD + '[\\s\\S]{0,40}' + PRICE_WORD,
  'i'
);

// How the product talks. Words matter as much as the voice: Egyptian colloquial, Alexandria everyday speech.
export const COLLOQUIAL_RULE = [
  '',
  'قاعدة إلزامية في الكلام: اتكلم عامية مصرية زي ناس إسكندرية بالظبط. جمل قصيرة على قد الرد.',
  'ممنوع فصحى وممنوع أسلوب قارئ الأخبار. ممنوع: سوف، إنّ، قد، ليس، حيث، بالإضافة إلى، يجب عليك، من أجل، علاوة على، كذلك.',
  'استخدم بدالها: هـ (هروح، هعمل)، مش، لسه، خلي بالك، بص، عايز، إيه، ليه، إزاي، خلاص، طيب.',
  'لو الكلام طلع فصيح، اكتبه تاني بالعامية قبل ما ترسله.',
].join('\n');

// Obvious MSA markers. "قد إيه" is Egyptian, so it is not a marker.
export const MSA_RE = /(سوف|إنّ|إنَّ|ليس|حيث|بالإضافة إلى|يجب عليك|يجب أن|من أجل|علاوة على|كذلك|ينبغي|يتعين|بناءً على|كما أن|ومن ثم|فكيف|بكل سرور|عليك أن|(?<![\u0600-\u06FF])قد(?![\u0600-\u06FF]|\s?(إيه|ايه)))/;
