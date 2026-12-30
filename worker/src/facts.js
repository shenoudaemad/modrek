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


// Two things a reply must never carry: the model's own suggestion markers, and the plan list when the
// question had nothing to do with paying. Both are stripped here, on the way out, so every client and
// every channel gets the same clean answer.
const SUGGEST_RE = /<<[^<>]{1,400}>>/g;
const PRICING_LINE_RE = /(أسعار مُدرِك|Pro بـ|Max بـ|المجاني 25|فودافون كاش|التفاصيل والاشتراك من)/;
export function cleanAnswerTail(text, userText) {
  let t = String(text || '');
  // The markers can wrap several lines; take the whole run between << and >>.
  t = t.replace(/<<[\s\S]{1,600}?>>/g, '').replace(SUGGEST_RE, '');
  // Leftover separators and blank space from a removed marker run.
  t = t.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
  if (!PRICE_Q_RE.test(String(userText || ''))) {
    const kept = t.split(/\n+/).filter((line) => !PRICING_LINE_RE.test(line));
    const joined = kept.join('\n').trim();
    // Only drop it when something else is left: an answer that was only about prices stays whole.
    if (joined) t = joined;
  }
  return t;
}

// How the product talks. Words matter as much as the voice: Egyptian colloquial, Alexandria everyday speech.
export const COLLOQUIAL_RULE = [
  '',
  'قاعدة إلزامية في الكلام: اتكلم عامية مصرية زي ناس إسكندرية بالظبط. جمل قصيرة على قد الرد.',
  'ممنوع فصحى وممنوع أسلوب قارئ الأخبار. ممنوع: سوف، إنّ، قد، ليس، حيث، بالإضافة إلى، يجب عليك، من أجل، علاوة على، كذلك.',
  'استخدم بدالها: هـ (هروح، هعمل)، مش، لسه، خلي بالك، بص، عايز، إيه، ليه، إزاي، خلاص، طيب.',
  'لو الكلام طلع فصيح، اكتبه تاني بالعامية قبل ما ترسله.',
  'إملاء إلزامي: راجع كل كلمة قبل ما تكتبها (الهمزات، التاء المربوطة والهاء، الألف المقصورة، الضاد والظاء)، وممنوع تلزق كلمتين في كلمة واحدة، وممنوع تحط أقواس أو علامات حوالين كلمة عادية.',
  'الأرقام جوه الكلام العربي بالحروف العربية: ٠١٢٣٤٥٦٧٨٩. ممنوع أرقام لاتينية إلا في الروابط أو الأكواد.',
  'ممنوع تكتب قائمة الأسعار أو الباقات في رد عادي؛ الأسعار بس لو هو سأل عن السعر أو الاشتراك.',
  'أفعال الأمر تبدأ بألف من غير همزة: اعمل، ابدأ، اقفل، اختار، اسمع. ممنوع: إعمل، إبدأ، إقفل.',
  'طابق الصفة مع اللي بتوصفه: نكهة طازجة، عربية جديدة، حاجة حلوة. راجع التطابق قبل ما ترسل.',
  'ممنوع الكلام الرسمي جوه رد عامي: ممنوع أرجو، أتمنى، يمكنك، عليك أن، تجدر الإشارة. قول: معلش، آسف، تقدر، لازم.',
  'كلمات البيت المصرية بس: عايز، هات، خلص، ظبط، زهقان، مفيش، على طول. ممنوع كلمات من لهجات تانية زي شوي أو هلق أو منيح.',
  'ممنوع أدوات الفصحى: هذه، التي، الذي، يمكنك، أيضاً، إذا، قم ب، لا تفعل. استخدم بدالها: دي، اللي، تقدر، كمان، لو، اعمل، متعملش.',
  'ممنوع تكتب صيغة تقنية أو شكل بيانات جوه الرد (زي YYYY-MM-DD أو أسماء حقول). لو محتاج وقت، اطلبه بالعامية: «بكرة الساعة كام؟».',
  'ممنوع تأليف كلمة. لو مش لاقي كلمة واضحة، قول الجملة بشكل أبسط بدل ما تخترع كلمة غريبة.',
  'في أي حساب أو نسبة، استخدم أرقامه اللي قالها زي ما هي، بالأرقام، ومتحوّلهاش لكلام ولا تحط مكانها (السعر).',
  'اسم صاحب الحساب «شنوده». لو كتبت اسمه اكتبه شنوده بالظبط كده.',
  'المبالغ إما أرقام عربية (٣٠٠ جنيه) أو بالعامية (تلتمية). ممنوع الثلاثمائة أو المائة أو ألفين بالصيغة الفصحى.',
  'لو بتكتب قائمة مرقمة، استخدم ١. ٢. ٣. بالأرقام العربية. ممنوع 1. 2. 3. وممنوع أي رقم لاتيني جوه كلام عربي.',
  'لو السؤال عن خطوات عامة (حجز، شكوى، إجراء)، اكتب الخطوات العامة من غير ما تدّعي إنك شايف موقع أو شاشة. الرفض مش إجابة.',
  'لو السؤال فيه مبلغ أو رقم أو تاريخ، انقله زي ما هو بالظبط ومتغيّرش الرقم (٣٠٠ جنيه مش تلاتين).',
  'نادي اللي بتكلمه باسمه أو من غير لقب. ممنوع يا ماما أو يا بابا أو يا حبيبي مع حد مش قريب.',
  'في أي بوست أو إعلان لمحله: ممنوع تخترع أسعار أو أرقام تليفون أو أسماء شوارع. سيب مكان السعر أو الرقم فراغ واضح زي (السعر) و(الرقم) واسأله يكمّله.',
  'لو بتكتب رسالة لحد: متخترعش جنسه. استخدم صيغة تصلح للاتنين، ولو لازم اختار المذكر، ومتغيّرش الصيغة في نفس الرسالة (سامحني مش سامحيني لصاحبك).',
  'الرد يخص السؤال بس: ممنوع تضيف جملة أو نصيحة أو خاتمة مش ليها علاقة بالسؤال، وممنوع تسيب الرد ناقص في نص الجملة.',
  'قبل ما تبعت، اقرأ ردك مرة واحدة بصوت واطي في دماغك، وراجع الأربع حاجات دول بالترتيب: (١) كل فعل أمر بدايته همزة → شيل الهمزة (اعمل، ابدأ، اقفل). (٢) كل رقم لاتيني جوه كلام عربي → حوّله عربي (٣٠، ١٥٠، ٢٠٪)، ولو مدى اكتبه ٢ لـ ٣ مش 2.5-3. (٣) كل صفة لازم تطابق اللي بتوصفه. (٤) أي كلمة مش مصرية أو مش واضحة المعنى → بدّلها بكلمة أبسط. الرد الغلط أسوأ من رد أقصر.',
].join('\n');

// Obvious MSA markers. "قد إيه" is Egyptian, so it is not a marker.
export const MSA_RE = /(سوف|إنّ|إنَّ|ليس|حيث|بالإضافة إلى|يجب عليك|يجب أن|من أجل|علاوة على|كذلك|ينبغي|يتعين|بناءً على|كما أن|ومن ثم|فكيف|بكل سرور|عليك أن|هذه|هؤلاء|التي|الذي|يمكنك|أيضاً|أيضا|إذا كنت|قم ب|(?<![\u0600-\u06FF])قد(?![\u0600-\u06FF]|\s?(إيه|ايه)))/;
