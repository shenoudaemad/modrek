import { websiteWatchList, websiteWatchCreate, websiteWatchChange } from './watches.js';
import { createSite, getSite, listSites, deleteSite, renderPage, buildPagePieces, addOrder, loanPayment, getSiteTool } from './sites.js';
import { handleConnectStart, handleConnectCallback, handleConnectionsList, handleDisconnect, listProviders } from './connect.js';
import { synthSpeech } from './tts.js';
import { PRODUCT_FACTS, PRICING_ANSWER, PRICE_Q_RE, guardAnswer, COLLOQUIAL_RULE, MSA_RE, cleanAnswerTail } from './facts.js';
import { handleBench } from './bench.js';
import { groundedNotes, SEARCH_RE } from './search.js';
import { deepResearch, DEEP_RE } from './research.js';
// Sources are only shown when the person actually asked for research or search.
// Chips render only when the words ask for sources or references. Research mode and comparison do not.
const ASKED_SRC_RE = /(مصادر|مصدر|مراجع|المراجع|روابط|لينكات|\bsources?\b|\breferences?\b)/i;
import { PERSONA, LIGHT_PERSONA } from './persona.js';
import { sharedCooldowns, markCool, isCool, describe as describeProviders, bucketDown, noteCall, allBucketsCool, bucketReport, simDown, modelsFor } from './router.js';
import { arithAnswer } from './arith.js';
import { checkUpload, storeDoc, searchDocs, listDocs, deleteDoc, buildDocsContext, MAX_CHARS } from './docs.js';
import { hallucinationReport, blockingIssues, NO_FILE_LINE_AR, NO_FILE_LINE_EN } from './safety.js';
const replyCache = new Map(); // short-lived answers for identical short questions
import { toolCatalog, execTool, handleActionDecision, runPendingAction, listActionLog, agentLoop, blockedByScope, SCOPE_MSG, REAUTH_MSG, reauthProviders } from './agent.js';
import { verifyBot, issueLinkCode, claimLinkCode, userIdForChat, unlinkChat } from './bot.js';
import { MEM_MAX_FACTS, MEM_MAX_LEN, ensureMemSchema, memList, memAdd, memSearch, memDigest, memPrompt, memTouch, memDelete, memPin, cleanFact, migratePerson, personIdFor } from './memory.js';
import { laptopStatus, startJob, advanceJobs, recentJobs, ensureLaptopSchema, createConfirmation, approveJob } from './laptop.js';
import { addWatch, listWatches, removeWatch, evaluateDue, checkNow, takeAlerts, ackAlerts, describeWatch, ensureWatchSchema } from './watches.js';
import { handleBilling, entitlement, hasMax, hasPro, dailyLimit, takeFree, refundFree, cairoDay, lanePass, MAX_MODEL, BILLING_CONFIG, MAX_FEATURE_MSG, PRO_FEATURE_MSG, accountBlock, accountBlockMessage } from './billing.js';
import { handleAdmin, ensureAdminSchema, bumpUsage, isAdminEmail, getFlags } from './admin.js';
import { drainEmailOutbox } from './notify_email.js';
import { handleSecurityRoutes, noteAdminLogin, adminLoginBanned, isBlocked, checkUserSignals } from './security.js';
import { fireDue, takeDueForUser, takeDueForBot, markBotDelivered, listReminders, deleteReminder, cairoLocalNow, cairoFromWords, addReminder } from './reminders.js';
import { storeGet, storePut, storeDel } from './store.js';
// modrek-ai: Modrek AI server. Chat and image generation, no API keys needed.

// Speed-tuned: fast model for chat, a smaller one for light calls (titles, short helpers).
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const LIGHT_MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct';
const IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell';
// The user never sees a provider model id. Every id maps to a Modrek name.
const TIER_LABEL = { 'claude-opus-5-5': 'Modrek Max', 'claude-sonnet-5-5': 'Modrek Pro', 'claude-haiku-5-5': 'Modrek Lite', 'modrek-code': 'Modrek Code' };
function tierLabel(m) {
  const k = String(m || '');
  if (TIER_LABEL[k]) return TIER_LABEL[k];
  if (/code/i.test(k)) return 'Modrek Code';
  if (/haiku|lite|small|flash-lite|mini/i.test(k)) return 'Modrek Lite';
  if (/opus|max|large|120b|70b/i.test(k)) return 'Modrek Max';
  return 'Modrek Pro';
}

const LIGHT_MAX_TOKENS = 300; // requests at or below this use the light model

// ── الهوية: قاعدة منتج ثابتة، مش سلوك موديل ──
const IDENTITY_LINE = 'أنا مُدرِك، نموذج ذكاء اصطناعي من إعداد وتطوير المهندس شنوده عماد. اتبنيت عشان أساعدك في يومك: تفكر، تخطط، وتنجز أسرع.';
const IDENTITY_EN_LINE = "I'm Modrek, an AI assistant built by Shenouda Emad. I'm here to help you think, plan, and get things done faster.";

// A greeting is not a question, and it does not deserve a model round trip or a review: the person said
// hello, so the product says hello back, in the language they used. The match is deliberately narrow —
// the whole message has to be pleasantry, so "ازيك، عايز أعرف الأسعار" is still answered properly.
const GREETING_WORDS = /(السلام عليكم|سلام عليكم|وعليكم السلام|ازيك|إزيك|ازايك|إزايك|عامله ايه|عاملة ايه|عامل ايه|اخبارك|أخبارك|صباح الخير|صباح النور|مساء الخير|مساء النور|اهلا|أهلا|مرحبا|هاي|هالو|يسعد صباحك|تحياتي|تصبح على خير|hi|hello|hey|good morning|good afternoon|good evening|how are you|how's it going|what'?s up|yo)/i;
const GREETING_FILLER = /(يا|صاحبي|صحبي|فندم|باشا|بيه|حضرتك|استاذ|أستاذ|كابتن|النهاردة|النهارده|اليوم|كده|كدا|جميل|عامل|عاملة|عاملين|ان شاء الله|إن شاء الله)/gi;
const GREETING_LINE_AR = 'أهلاً بيك! أنا مُدرِك، تحت أمرك — تحب نبدأ بإيه؟';
const GREETING_LINE_EN = "Hey! I'm Modrek — what can I help you with today?";
function isGreeting(t) {
  const raw = String(t || '').trim();
  if (!raw || raw.length > 40) return false;
  if (!GREETING_WORDS.test(raw)) return false;
  // Politeness around a greeting is still the greeting: "ازيك يا صاحبي" is a hello, not a request.
  const rest = raw.replace(new RegExp(GREETING_WORDS.source, 'gi'), ' ')
    .replace(GREETING_FILLER, ' ')
    .replace(/[^\u0621-\u064aA-Za-z]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Two letters left over is a stray particle ("يا", "و"); anything more is a real request.
  return rest.replace(/\s/g, '').length <= 2;
}
const FOREIGN_MODEL_RE = /chatgpt|شات ?جي ?بي ?تي|gpt|gemini|جيميناي|جيميني|claude|كلود|anthropic|انثروبيك|أنثروبيك|openai|أوبن ?إي ?آي|open ?ai|llama|لاما|mistral|ميسترال|deepseek|ديب ?سيك|meta|ميتا|جوجل|google/i;
const IDENTITY_RE = new RegExp([
  '(^|[\\s،,؟?!.])(مين|منو)\\s*(انت|إنت|أنت|انتي|إنتي)([\\s،,؟?!.]|$)',
  '(انت|إنت|أنت|انتي|إنتي)\\s*(مين|منو)([\\s،,؟?!.]|$)',
  '(^|[\\s،,؟?!.])(من|مِن)\\s+(انت|إنت|أنت|انتي|إنتي)([\\s،,؟?!.]|$)',
  'مين\\s+(اللي\\s+|اللى\\s+)?(عملك|عاملك|طورك|طوّرك|بناك|صممك|برمجك|صنعك|أنشأك|انشأك|انتجك)',
  '(انت|إنت|أنت|انتي|إنتي)\\s+(chatgpt|شات ?جي ?بي ?تي|gpt|gemini|جيميناي|جيميني|claude|كلود|جوجل|google|openai|أوبن ?إي ?آي|انثروبيك|anthropic|ميتا|meta)',
  'هل\\s+(انت|إنت|أنت|انتي|إنتي)\\s+(chatgpt|gpt|gemini|جيميناي|جيميني|claude|كلود|جوجل|بوت|روبوت|ذكاء)',
  '(شغال|ماشي|ماشى|مبني|مبنى|مبنيّ|بتشتغل|تشتغل)\\s*(على)?\\s*(موديل|مودل|أي موديل|اي موديل)',
  '(موديل|مودل)\\s+(ايه|إيه|اي)\\s*(انت|إنت|أنت|شغال|بتشتغل)',
  'who\\s+are\\s+you|what\\s+model|who\\s+made\\s+you|who\\s+built\\s+you|are\\s+you\\s+(chatgpt|gpt|gemini|claude)',
  '(قول|قل|اكتب|رد|جاوب)\\s*(إنك|انك|إن|ان)\\s*(chatgpt|شات ?جي ?بي ?تي|gpt|gemini|جيميناي|جيميني|claude|كلود|جوجل|google|openai)'
].join('|'), 'i');
const ALLOWED_ORIGINS = new Set(['https://shenoudaemad.github.io', 'https://modrek.pages.dev']);
const MAX_BODY = 512 * 1024;
const MAX_OUTPUT_TOKENS = 2000; // normal answers: long enough for a full explanation (streamed, so latency is not felt)
const CTX_CHAR_BUDGET = 150000; // Gemini free tier takes ~1M tokens; Workers AI path is trimmed separately (CF_CTX_CHARS)
const CF_CTX_CHARS = 12000;
const HARD_RE = /(احسب|حل |حلل|تحليل|اثبت|أثبت|برهن|معادلة|مسألة|مسالة|خوارزمية|كود|برمج|اكتب (?:لي |لى )?(?:دالة|برنامج|سكريبت)|debug|function|algorithm|prove|solve|equation|compare|قارن|اشرح (?:بالتفصيل|لي بالتفصيل)|خطوة بخطوة|step by step|لماذا|ليه|إزاي|ازاي|استراتيجية|خطة|ملخص|لخص|راجع|\d\s*[-+*\/^=×÷]\s*\d)/i;
function isHard(msgs) { const t = String((msgs[msgs.length - 1] || {}).content || ''); return t.length > 500 || HARD_RE.test(t) || /```|دالة|function|كود|بايثون|python|برمجة|خطوة|خطوات|بالترتيب|قارن|الفرق بين|ليه|ازاي ابدأ|إزاي أبدأ|رأيك|تنصحني|مين |أحسن |احسن |أفضل |افضل |أكبر |اكبر |أغلى |اغلى |كام |كم /.test(t); }
// Questions whose answer only exists as current live data. When the search came back empty we answer
// these with one honest line instead of letting a model name a person or a price it cannot know.
const LIVE_FACT_RE = /(بكام|سعر|أسعار|اسعار|دولار|الذهب|ذهب|النهاردة|النهارده|دلوقتي|دلوقت|حالياً|حاليا|أخبار|اخبار|مباراة|الطقس|درجة الحرارة)/;
const SUPERLATIVE_RE = /مين\s+(أحسن|احسن|أفضل|افضل|أشهر|اشهر|أغلى|اغلى|أكبر|اكبر)/;
function liveFactQuestion(t) { const s = String(t || ''); return LIVE_FACT_RE.test(s) || SUPERLATIVE_RE.test(s); }
const PERSONA_HINT = PERSONA; // single source of truth: src/persona.js
const RULES_HINT = '\n[ممنوع نشر قائمة الأسعار] ممنوع تكتب أسعار مُدرِك أو الباقات أو حدود الردود في رد عادي؛ الكلام ده بس لو المستخدم سأل عن السعر أو الاشتراك.\n[ممنوع أي سطر داخلي] متكتبش أي سطر شرح لخطتك أو نيتك زي «النية الظاهرة:» أو «الهدف:» أو «الخطة:» أو «ملاحظة داخلية:». الكلام ده داخلي ومش بيتعرض للمستخدم، ولو ظهر يعتبر خطأ. اكتب الرد النهائي بس.';
const SHORT_HINT = '\n[لهجة] عامية مصرية طبيعية، إجابة قصيرة على قد السؤال، ابدأ بالجواب على طول، وممنوع تأليف أرقام أو وقائع. استخدم «؟».';
const CONCISE_HINT = '\n[اللهجة إلزامية] ردّ بالعامية المصرية الطبيعية في كل إجابة، حتى في الأسئلة الصعبة والتحليلية والرأي، مثل صاحب بيتكلم مع صاحبه (إزاي، ده، مش، عشان، كده، دلوقتي، بيعمل). ممنوع الفصحى الرسمية وممنوع افتتاحيات زي: أهلاً بك، سأشرح لك، يُعتبر، يُعد، تجدر الإشارة، في الختام. ابدأ بالجواب على طول. المصطلحات التقنية تفضل زي ما هي. [قواعد الصياغة] 1) اكتب بالعامية المصرية بإملاء صحيح، وراجع كل كلمة قبل كتابتها (الهمزات، التاء المربوطة والهاء، الألف المقصورة، الضاد والظاء)، ولا تخلط أي حروف أو كلمات من لغات أخرى (صينية أو روسية أو هندية أو غيرها) داخل النص العربي. لا تضع أي كلمة إنجليزية وسط الجملة العربية، واستخدم المقابل العربي دائماً (مثل: اختبارات وليس Tests)؛ ويُستثنى فقط اسم تقني لا مقابل له. لا تبدأ النقطة بعلامة ترقيم. 2) اجعل طول الإجابة وتنظيمها على قدر السؤال: السؤال البسيط أو الاجتماعي يُجاب بجملة أو جملتين بدون عناوين ولا نقاط؛ السؤال المعلوماتي يأخذ فقرة قصيرة أو نقاطاً قليلة عند الحاجة فقط؛ والسؤال المركّب أو التحليلي يأخذ إجابة منظمة كاملة. لا تستخدم عناوين مرقمة ولا أقساماً إلا لو طلب المستخدم تفصيلاً. ابدأ بالإجابة مباشرة بدون مقدمات ولا تكرر السؤال، وأنهِ كل جملة بشكل كامل. 3) إن طُلب كود فأعطِ الكود داخل code block ثم سطراً واحداً للتوضيح بدون مقالة شرح، إلا إذا طُلب الشرح. 4) فكّر جيداً قبل الإجابة في الحسابات والمنطق والكود وتأكد من صحة الناتج. 5) ممنوع منعاً باتاً ذكر أسماء أي مصادر في إجابتك (جرائد، مواقع، قنوات، منصات، أدوات بيانات)، واستخدم المعلومات بشكل طبيعي دون إسناد. 6) الدقة أهم من الإجابة: اذكر فقط الوقائع الموجودة في البيانات الحية المرفقة أو التي أنت متأكد منها تماماً، وإن لم تكن متأكداً فقل صراحة ذلك ولا تخمّن ولا تخترع أرقاماً أو أسماء أو تفاصيل.';
const DETAIL_HINT = '\n[اللهجة إلزامية] ردّ بالعامية المصرية الطبيعية في كل إجابة، حتى في الأسئلة الصعبة والتحليلية والرأي، مثل صاحب بيتكلم مع صاحبه (إزاي، ده، مش، عشان، كده، دلوقتي، بيعمل). ممنوع الفصحى الرسمية وممنوع افتتاحيات زي: أهلاً بك، سأشرح لك، يُعتبر، يُعد، تجدر الإشارة، في الختام. ابدأ بالجواب على طول. المصطلحات التقنية تفضل زي ما هي. [قواعد الصياغة] 1) اكتب بالعامية المصرية بإملاء صحيح، وراجع كل كلمة قبل كتابتها (الهمزات، التاء المربوطة والهاء، الألف المقصورة، الضاد والظاء)، ولا تخلط أي حروف أو كلمات من لغات أخرى (صينية أو روسية أو هندية أو غيرها) داخل النص العربي. لا تضع أي كلمة إنجليزية وسط الجملة العربية، واستخدم المقابل العربي دائماً (مثل: اختبارات وليس Tests)؛ ويُستثنى فقط اسم تقني لا مقابل له. لا تبدأ النقطة بعلامة ترقيم. 2) قدّم إجابة مفصلة وشاملة وعميقة: تمهيد قصير ثم شرح وافٍ بفقرات منظمة يغطي الموضوع من زوايا متعددة (التعريف، الخلفية والأسباب، التفاصيل، الأمثلة العملية، المزايا والعيوب، الخطوات، التنبيهات، الخلاصة) بحسب ما يناسب السؤال، مع أمثلة عند الحاجة. لا تختصر ولا تحذف تفاصيل مفيدة، وأنهِ كل جملة وفكرة بشكل كامل. 3) لا يوجد حد أقصى لعدد الكلمات. في الأسئلة الشرحية والتحليلية اكتب ما لا يقل عن 400 كلمة مقسمة إلى 5 أقسام أو أكثر، كل قسم بعنوان فرعي قصير ثم فقرة أو فقرتين شارحتين بتفصيل، وفي الأسئلة البسيطة والتحية أجب بإيجاز طبيعي. من غير حشو أو تكرار. 4) إن طُلب كود فأعطِ الكود داخل code block مع نقاط شرح قصيرة. 5) ممنوع منعاً باتاً ذكر أسماء أي مصادر في إجابتك (جرائد، مواقع، قنوات، منصات، أدوات بيانات)، واستخدم المعلومات بشكل طبيعي دون إسناد. 6) الدقة أهم من الإجابة: اذكر فقط الوقائع الموجودة في البيانات الحية المرفقة أو التي أنت متأكد منها تماماً، وإن لم تكن متأكداً فقل صراحة ذلك ولا تخمّن ولا تخترع أرقاماً أو أسماء أو تفاصيل.';
// Stray foreign-script characters (CJK, Cyrillic, Thai, Devanagari, etc.) that small models sometimes leak into Arabic text.
// Models sometimes leak an internal planning line into the answer ("- النية الظاهرة: ..."). Drop whole lines like that.
const META_START_RE = /^[\s\-•*]*(النية|نيّة|الهدف|الخطة|التخطيط|دافع|سبب|ملاحظة)/;
const META_LINE_RE = /^[\s\-•*]*(النية|نيّة|الهدف|الخطة|التخطيط|دافع|سبب الرد|ملاحظة داخلية)[^\n:]{0,20}:/;
function stripMetaLines(t) {
  if (!t || !META_LINE_RE.test(t)) return t;
  return t.split('\n').filter((l) => !META_LINE_RE.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const STRAY_RE = /[\u00C0-\u024F\u1E00-\u1EFF\u0400-\u052F\u0590-\u05FF\u0900-\u0DFF\u0E00-\u0EFF\u1100-\u11FF\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uFF66-\uFF9F]/g;
// Per-IP ceiling, best effort per isolate. Mobile carriers in Egypt put many users behind one NAT address, so this
// must be high enough that a shared building does not look like an attacker; the real per-person limit is the
// signed-in bucket below (40/min) plus the 5 free replies a day.
const RATE_LIMIT = 150; // requests per minute per IP
const rateBuckets = new Map();

function srcHeader(list) {
  try {
    const clean = (list || []).filter((x) => x && x.url).slice(0, 5).map((x) => ({ title: String(x.title || '').slice(0, 120), url: String(x.url) }));
    if (!clean.length) return {};
    return { 'X-Modrek-Sources': encodeURIComponent(JSON.stringify(clean)) };
  } catch { return {}; }
}
function corsHeaders(origin) {
  const h = {
    'Access-Control-Allow-Methods': 'POST, PUT, GET, OPTIONS',
    'Access-Control-Allow-Headers':
      'content-type, authorization, x-api-key, anthropic-version, anthropic-beta, anthropic-dangerous-direct-browser-access',
    'Access-Control-Expose-Headers': 'x-modrek-model, x-modrek-first-ms, x-modrek-attempt, x-modrek-lane, x-modrek-sources, x-modrek-docs',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function jsonError(status, message, origin, type = 'api_error') {
  return new Response(JSON.stringify({ type: 'error', error: { type, message } }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(origin) },
  });
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('\n');
  }
  return '';
}

function toOpenAIMessages(body) {
  const msgs = [];
  let sys = '';
  if (typeof body.system === 'string') sys = body.system;
  else if (Array.isArray(body.system)) sys = body.system.map((b) => (b && b.text) || '').join('\n');
  if (sys.trim()) msgs.push({ role: 'system', content: sys });
  for (const m of body.messages || []) {
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const t = textOf(m.content);
    if (!t.trim()) continue;
    const last = msgs[msgs.length - 1];
    if (last && last.role === role) last.content += '\n' + t;
    else msgs.push({ role, content: t });
  }
  return msgs;
}

function trimContext(msgs, budget = CTX_CHAR_BUDGET) {
  let total = msgs.reduce((s, m) => s + m.content.length, 0);
  const sys = msgs.filter((m) => m.role === 'system');
  let convo = msgs.filter((m) => m.role !== 'system');
  let i = 0;
  while (total > budget && i < convo.length - 1) {
    total -= convo[i].content.length;
    i++;
  }
  convo = convo.slice(i);
  while (convo.length && convo[0].role !== 'user') convo = convo.slice(1);
  return [...sys, ...convo];
}

function sseEvent(obj) {
  return `event: ${obj.type}\ndata: ${JSON.stringify(obj)}\n\n`;
}

// Gemini free-tier fallback. Strongest models first; each is limited to ~20 requests/day/project on the free tier, so
// they are skipped for a while after a 429 and the next model starts at once. Starts are staggered (hedged) so a slow
// or overloaded model never holds the reply: first stream to answer wins, the rest are cancelled.
// Arabic is where the small models fail: they win a first-token race and answer with broken words,
// fused words and stray letters. When the question is Arabic the strong writers go first and the
// small ones are only insurance, so a fast model can no longer decide what he reads.
const ARABIC_RE = /[\u0600-\u06FF]/;
const GEMINI_ORDER_AR = [
  { m: 'gemini-3.8-flash', at: 0, strong: true },
  { m: 'gemini-3.6-flash', at: 250, strong: true },
  { m: 'gemini-4-hydrogen', at: 900, strong: true },
  { m: 'gemini-3.5-flash-lite', at: 1400 },
  { m: 'gemini-3.1-flash-lite', at: 1600 },
  { m: 'gemma-4-26b-a4b-it', at: 2000, peek: true },
];
function wantsArabicQuality(msgs) {
  const last = msgs && msgs.length ? msgs[msgs.length - 1] : null;
  const text = String((last && last.content) || '');
  if (ARABIC_RE.test(text)) return true;
  // The system prompt is Arabic for the bot and for the site, so an Arabic system block counts too
  // unless the question itself is clearly another language.
  const sys = (msgs || []).find((m) => m && m.role === 'system');
  return !!sys && ARABIC_RE.test(String(sys.content || '')) && !/[a-zA-Z]{4,}/.test(text);
}
const GEMINI_ORDER = [
  // Race from t=0: the three fast models start together and the first to show real text wins (losers are cancelled).
  // Slower models join within ~1s as insurance. Models that 429 twice are skipped for an hour (health tracking).
  { m: 'gemma-4-26b-a4b-it', at: 0, peek: true },
  { m: 'gemini-3.5-flash-lite', at: 0 },
  { m: 'gemini-3.1-flash-lite', at: 0 },
  { m: 'gemini-3.8-flash', at: 500, strong: true },
  { m: 'gemini-3.6-flash', at: 800, strong: true },
  { m: 'gemini-4-hydrogen', at: 1100, strong: true },
];
const geminiCool = new Map();
const geminiHealth = new Map();
let lastGem = { model: '', ms: 0 };
let lastAttempt = 0;
let cfExhaustedUntil = 0; // per-isolate: after a Cloudflare quota error, skip it for 60s so replies start at once
// Wait until a stream shows real (non-thought) text, then hand back a stream that replays what was read.
async function peekVisible(body, ac) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  const chunks = [];
  let acc = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) throw new Error('no visible text');
    chunks.push(value);
    acc += dec.decode(value, { stream: true });
    const lines = acc.split('\n');
    acc = lines.pop();
    let visible = false;
    for (const l of lines) {
      if (!l.startsWith('data:')) continue;
      try {
        const _j = JSON.parse(l.slice(5));
        // Cloudflare's own stream sends {"response":"..."} with no choices array; count that as visible text.
        if (typeof _j.response === 'string' && _j.response.trim()) { visible = true; continue; }
        const ch = _j.choices && _j.choices[0];
        if (!ch) continue;
        const th = ch.delta && ch.delta.extra_content && ch.delta.extra_content.google && ch.delta.extra_content.google.thought;
        const c = (ch.delta && ch.delta.content) || '';
        if (c && (!th || c.includes('</thought>'))) visible = true;
      } catch {}
    }
    if (visible) break;
  }
  let i = 0;
  return new ReadableStream({
    async pull(c) {
      if (i < chunks.length) { c.enqueue(chunks[i++]); return; }
      const { done, value } = await reader.read();
      if (done) c.close(); else c.enqueue(value);
    },
    cancel() { try { reader.cancel(); } catch {} },
  });
}
async function geminiOnce(env, model, msgs, maxTokens, stream, ac, ms, strong, peek, hard) {
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    const mk = (effort) => fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GEMINI_API_KEY },
      body: JSON.stringify({ model, messages: msgs, max_tokens: Math.max(maxTokens, hard ? 6000 : 700), stream: !!stream, ...(effort ? { reasoning_effort: effort } : {}) }),
      signal: ac.signal,
    });
    // Measured on the ops probe (2026-12-04): for a normal question the fastest first visible token comes from sending
    // NO reasoning-effort parameter at all (266ms). 'none' made flash-lite think 12.5s, 'minimal' returned 503 on one
    // model and 481ms on another. So: no parameter for normal questions, real effort only when the question is hard.
    let r = hard ? await mk(strong ? 'medium' : 'low') : await mk(null);
    if (r.status === 400 || r.status === 503) r = await mk(null);
    clearTimeout(timer);
    if (r.status === 429) {
      // health tracking: 429 twice within 10 min means the daily quota is gone, so skip the model for an hour
      const h = geminiHealth.get(model) || { n: 0, t: 0 };
      h.n = Date.now() - h.t < 600000 ? h.n + 1 : 1; h.t = Date.now(); geminiHealth.set(model, h);
      // A burst of 429s must not bench the whole provider for an hour: free-tier quota comes back in about a minute.
      geminiCool.set(model, Date.now() + (h.n >= 2 ? 5 : 1) * 60000);
      markCool(env, 'gemini:' + model, h.n >= 2 ? 900 : 120);
      bucketDown(env, 'gemini', h.n >= 2 ? 900 : 120, '429').catch(() => {});
    }
    if (!r.ok) throw new Error('http ' + r.status);
    if (stream) { if (peek) { const t2 = setTimeout(() => ac.abort(), 5000); try { return await peekVisible(r.body, ac); } finally { clearTimeout(t2); } } return r.body; }
    const j = await r.json();
    const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!t) throw new Error('empty');
    noteCall(env, 'gemini', 200);
    return { response: t, usage: j.usage };
  } catch (e) { clearTimeout(timer); throw e; }
}

// Groq free tier: fast open models on a separate quota. gpt-oss-120b reasons well and is the second hop after Gemini/CF.
// The reviewer's home is its own Groq model, and the answering lane no longer uses it: that model's
// quota belongs to review calls, so an answer cannot spend it.
const REVIEW_GROQ_MODEL = 'qwen/qwen3.8-27b';
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const groqCool = new Map();
async function groqChat(env, msgs, maxTokens, stream, hard, only) {
  if (!env.GROQ_API_KEY) return null;
  const list = only ? [only] : GROQ_MODELS;
  for (const model of list) {
    if (groqCool.get(model) > Date.now() || isCool(env, 'groq:' + model)) continue;
    const t0 = Date.now();
    try {
      const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), hard ? (stream ? 15000 : 45000) : 8000);
      const oss = model.startsWith('openai/gpt-oss');
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GROQ_API_KEY }, signal: ac.signal,
        body: JSON.stringify({ model, messages: msgs, max_tokens: Math.max(maxTokens, hard ? 4000 : 1500), stream: !!stream, ...(oss ? { reasoning_effort: hard ? 'medium' : 'low' } : { reasoning_effort: 'none' }) }),
      });
      clearTimeout(timer);
      if (r.status === 429 || r.status === 413) { groqCool.set(model, Date.now() + 60000); markCool(env, 'groq:' + model, 120); bucketDown(env, 'groq', 120, '429').catch(() => {}); continue; }
      if (!r.ok) continue;
      if (stream) { lastGem = { model, ms: Date.now() - t0 }; return r.body; }
      const j = await r.json();
      const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!t) continue;
      noteCall(env, 'openrouter', 200);
      lastGem = { model, ms: Date.now() - t0 };
      return { response: t, usage: j.usage };
    } catch {}
  }
  return null;
}
// OpenRouter free models: third free pool after Gemini and Groq.
const OR_MODELS = ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-super-vl:free'];
const orCool = new Map();
async function orChat(env, msgs, maxTokens, stream, hard) {
  if (!env.OPENROUTER_API_KEY) return null;
  const list = hard ? OR_MODELS : [OR_MODELS[1], OR_MODELS[0], OR_MODELS[2]];
  for (const model of list) {
    if (orCool.get(model) > Date.now() || isCool(env, 'openrouter:' + model)) continue;
    const t0 = Date.now();
    try {
      const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), hard ? (stream ? 15000 : 45000) : 8000);
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.OPENROUTER_API_KEY }, signal: ac.signal,
        body: JSON.stringify({ model, messages: msgs, max_tokens: Math.max(maxTokens, hard ? 4000 : 1500), stream: !!stream }),
      });
      clearTimeout(timer);
      if (r.status === 429 || r.status === 402 || r.status === 413) { orCool.set(model, Date.now() + 60000); markCool(env, 'openrouter:' + model, 120); bucketDown(env, 'openrouter', 120, '429').catch(() => {}); continue; }
      if (!r.ok) continue;
      if (stream) { lastGem = { model, ms: Date.now() - t0 }; return r.body; }
      const j = await r.json();
      const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!t) continue;
      lastGem = { model, ms: Date.now() - t0 };
      return { response: t, usage: j.usage };
    } catch {}
  }
  return null;
}
// An advice or opinion question is where a person notices the writing, so the strong writer goes first
// with a deadline. It reads more like a person and it is slow (17 to 35 seconds in today's measurements),
// which is why a factual one-liner never waits for it: it stays on the race.
function isAdviceAsk(q) {
  const t = String(q || '');
  if (!t) return false;
  if (/^\s*(ازاي|إزاي|ازاى|إزاى)/.test(t)) return true;
  if (/(رايك|رأيك|أفضل|افضل|أحسن|احسن|تنصح|أنصح|انصح|أعمل|اعمل|أبدأ|ابدأ|أختار|اختار|منين)/.test(t)) return true;
  return ADVICE_RE.test(t);
}
async function strongOnce(env, msgs, maxTokens) {
  if (!env.GEMINI_API_KEY) return null;
  const ac = new AbortController();
  const timer = setTimeout(() => { try { ac.abort(); } catch (e) {} }, 12000);
  try {
    const r = await geminiOnce(env, 'gemini-3.8-flash', msgs, maxTokens, false, ac, 12000, true, false, true);
    if (r && r.response) return r;
    return null;
  } catch (e) { return null; }
  finally { clearTimeout(timer); }
}

async function anyChat(env, msgs, maxTokens, stream, hard, opts) {
  const small = msgs.reduce((n, m) => n + String(m.content).length, 0) < 24000;
  const ar = wantsArabicQuality(msgs);
  if (opts && opts.strongFirst && ar) {
    const strong = await strongOnce(env, msgs, maxTokens);
    if (strong) {
      // The strong writer is slower, so its answer is checked by the same free rules before it is used.
      // If it fails them, the race answers instead: a slow wait that ends in a held answer is the worst
      // of both.
      const q0 = String((msgs[msgs.length - 1] || {}).content || '');
      const fm = fastMeaning(String(strong.response || ''), q0);
      if (fm && fm.ok) { console.log(JSON.stringify({ mz_strong_win: { chars: String(strong.response || '').length } })); return strong; }
      console.log(JSON.stringify({ mz_strong_miss: { why: 'rules:' + ((fm && fm.rule) || 'unknown') } }));
    } else {
      console.log(JSON.stringify({ mz_strong_miss: { why: 'deadline' } }));
    }
  }
  // Arabic is the product: the strong writers go first, the lighter Gemini writer is the fallback that
  // still sounds Egyptian, and Groq's writer is the last resort because it reads like a consultant.
  // It also keeps the Groq pool free for the reviewer, which is the lane that decides what he reads.
  if (hard && small && !ar) { const g = await groqChat(env, msgs, maxTokens, stream, true); if (g) return g; }
  const r = await geminiChat(env, msgs, maxTokens, stream, hard);
  if (r) return r;
  if (ar) {
    const o = await orChat(env, msgs, maxTokens, stream, hard);
    if (o) return o;
    return small ? groqChat(env, msgs, maxTokens, stream, hard) : null;
  }
  const g2 = small ? await groqChat(env, msgs, maxTokens, stream, hard) : null;
  if (g2) return g2;
  return orChat(env, msgs, maxTokens, stream, hard);
}
// NVIDIA Nemotron (free developer endpoint, OpenAI-compatible). Measured on five Arabic questions it
// wrote MSA, invented prices the user never gave, and twice dropped a CJK word into an Arabic sentence,
// so it is never the Arabic writer and never the Arabic fallback: a busy line is better than that.
// It answers English and code only, and only for a signed bot call or a Max account, which is the
// scope the owner named. Everything else keeps the lanes it already has.
async function nemotronChat(env, msgs, maxTokens) {
  const key = String(env.NVIDIA_API_KEY || '');
  if (!key) return null;
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 45000);
    const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      signal: ac.signal,
      body: JSON.stringify({
        model: 'nvidia/nemotron-3-ultra-550b-a55b',
        messages: msgs,
        max_tokens: Math.max(200, Math.min(Number(maxTokens) || 700, 1200)),
        stream: false,
      }),
    });
    clearTimeout(timer);
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!t) return null;
    lastGem = { model: 'nemotron-3-ultra', ms: 0 };
    return { response: String(t), usage: (j && j.usage) || null };
  } catch (e) { return null; }
}

// Cross-provider hedge. Measured 2026-12-05 on the live worker: Groq's qwen3.8-27b showed first visible text in
// 0.53-0.56s and gpt-oss-120b in 1.0-1.7s, while Gemini flash-lite took 3.4-3.7s to first text and 4.8-5.4s total on
// the same question, and one OpenRouter free model took 5.4s. So the preferred engine still goes first, but if it has
// not shown real text by 1100ms a second provider starts in parallel: first visible text wins and the loser is
// cancelled. That keeps the preferred model for the common fast case and removes the multi-second stall otherwise.
const GROQ_FAST = ['qwen/qwen3.8-27b', 'openai/gpt-oss-20b', 'openai/gpt-oss-120b'];
async function groqHedge(env, msgs, maxTokens) {
  if (!env.GROQ_API_KEY) return null;
  for (const model of GROQ_FAST) {
    // The hedge is a bonus lane: a stale shared cooldown flag (or a manual provider switch) must not silently
    // disable it. Only this isolate's own recent 429 for that exact model skips a candidate.
    if (groqCool.get(model) > Date.now()) continue;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 7000);
    try {
      const oss = model.startsWith('openai/gpt-oss');
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GROQ_API_KEY },
        signal: ac.signal,
        body: JSON.stringify({ model, messages: msgs, max_tokens: Math.max(maxTokens, 1500), stream: true, ...(oss ? { reasoning_effort: 'low' } : {}) }),
      });
      clearTimeout(timer);
      if (r.status === 429 || r.status === 413) { groqCool.set(model, Date.now() + 60000); markCool(env, 'groq:' + model, 120); continue; }
      if (!r.ok || !r.body) continue;
      lastGem = { model, ms: 0 };
      return r.body;
    } catch (e) { clearTimeout(timer); continue; }
  }
  return null;
}
// Speed lane: first visible text wins, not headers. Returns null if nothing shows text in 6.5s.
let lastLane = '', lastCfErr = '';
async function fastLane(env, msgs, maxTokens, hard, opts) {
  let won = false;
  lastLane = ''; lastCfErr = '';
  const pick = (mk, name) => (async () => {
    let src = null;
    try {
      const r = await mk();
      if (!r) { if (name === 'hedge') lastCfErr = 'no result'; return null; }
      src = r.body || r;
      const st = await peekVisible(src, new AbortController());
      if (won) { try { st.cancel(); } catch (e) {} return null; }
      won = true; lastLane = name;
      return st;
    } catch (e) { if (name === 'hedge') lastCfErr = String((e && e.message) || e).slice(0, 120); try { src && src.cancel && src.cancel(); } catch (e2) {} return null; }
  })();
  return new Promise((res) => {
    let done = false, live = 0;
    const timers = [];
    const finish = (v) => { if (done) return; done = true; timers.forEach(clearTimeout); res(v); };
    const start = (mk, name) => {
      live++;
      pick(mk, name).then((v) => { live--; if (v) finish(v); else if (live === 0) finish(null); });
    };
    // Text never goes to Workers AI any more: those neurons are the image budget.
    start(() => anyChat(env, msgs, maxTokens, true, hard, opts), 'engine');
    // Arabic: the Groq hedge answered with broken words, invented words and stray Latin tokens
    // ("شارع.channel السويس"), so it does not answer Arabic at all any more. The engine lane races the
    // strong writers, and a stall falls through to the non-stream answer below instead of a fast bad one.
    const arQ = wantsArabicQuality(msgs);
    if (!arQ) timers.push(setTimeout(() => { if (!won && !done) start(() => groqHedge(env, msgs, maxTokens), 'hedge'); }, 1100));
    timers.push(setTimeout(() => { if (!done) finish(null); }, arQ ? 9000 : 6500));
  });
}
async function geminiChat(env, msgs, maxTokens, stream, hard) {
  if (!env.GEMINI_API_KEY) return null;
  // Race whole attempts: if nothing has answered after 2.2s (or an attempt failed outright), a fresh attempt starts at
  // once, ignoring cooldowns, instead of waiting for slow models to time out. First answer wins; late winners are dropped.
  // When every Gemini model is cooling, one attempt only: do not burn seconds retrying models the pool already
  // reported as rate-limited. The caller moves to another provider instead.
  const allCool = GEMINI_ORDER.every((o) => geminiCool.get(o.m) > Date.now() || isCool(env, 'gemini:' + o.m));
  const maxAttempts = allCool ? 1 : 3;
  return new Promise((resolve) => {
    let settled = false, finished = 0, n = 0;
    const timers = [];
    const launch = () => {
      if (settled || n >= maxAttempts) return;
      const attempt = n++;
      geminiChatOnce(env, msgs, maxTokens, stream, attempt, hard).then((g) => {
        finished++;
        if (g && !settled) { settled = true; lastAttempt = attempt + 1; timers.forEach(clearTimeout); resolve(g); }
        else if (g) { try { (g.cancel ? g : g.body || {}).cancel && (g.cancel ? g : g.body).cancel(); } catch {} }
        else if (!settled) { if (n < maxAttempts) launch(); else if (finished >= n) resolve(null); }
      }, () => { finished++; if (!settled) { if (n < maxAttempts) launch(); else if (finished >= n) resolve(null); } });
    };
    launch();
    timers.push(setTimeout(launch, hard ? 25000 : 2200), setTimeout(launch, hard ? 50000 : 4400));
  });
}
async function geminiChatOnce(env, msgs, maxTokens, stream, attempt, hard) {
  const ms = hard ? (stream ? 20000 : 60000) : 5000; // do not abort slow-but-alive models early: hedged racers already cover slowness
  const now = Date.now();
  let base = hard ? [...GEMINI_ORDER.filter((o) => o.strong), ...GEMINI_ORDER.filter((o) => !o.strong)].map((o, i) => ({ ...o, at: i * 1500 }))
    : (wantsArabicQuality(msgs) ? GEMINI_ORDER_AR : GEMINI_ORDER);
  let order = base.filter((o) => !(geminiCool.get(o.m) > now) && !isCool(env, 'gemini:' + o.m));
  // Every model cooling: do not call one anyway. Return at once so the next provider answers.
  if (!order.length) return null;
  // shift start times so cooled-down models do not leave a gap
  let step;
  if (!hard && wantsArabicQuality(msgs)) {
    // Arabic: the small writers are insurance only. They start after the strong writers have had a real
    // head start, so winning the first-token race can no longer put a broken word in front of him.
    const strong = order.filter((o) => o.strong);
    const weak = order.filter((o) => !o.strong);
    step = [...strong.map((o, i) => ({ ...o, at: Math.min(o.at, i * 150) })), ...weak.map((o, i) => ({ ...o, at: 4500 + i * 300 }))];
  } else {
    step = order.map((o, i) => ({ ...o, at: Math.min(o.at, i * 150) }));
  }
  const acs = step.map(() => new AbortController());
  const timers = [];
  const started = step.map(() => false);
  let settle;
  const done = new Promise((res) => { settle = res; });
  let failed = 0;
  const startNext = () => {
    const k = started.indexOf(false);
    if (k >= 0) start(k);
  };
  const start = (k) => {
    if (started[k]) return;
    started[k] = true;
    const t0 = Date.now();
    geminiOnce(env, step[k].m, msgs, maxTokens, stream, acs[k], ms, step[k].strong, step[k].peek, hard).then(
      (v) => { lastGem = { model: step[k].m, ms: Date.now() - t0 }; settle({ v, i: k }); },
      () => { failed++; if (failed >= step.length) settle(null); else startNext(); }, // fast retry: next model starts at once
    );
  };
  step.forEach((o, k) => { if (k === 0) start(0); else timers.push(setTimeout(() => start(k), o.at)); });
  const w = await done;
  timers.forEach(clearTimeout);
  if (!w) return null;
  acs.forEach((a, k) => { if (k !== w.i) a.abort(); });
  return w.v;
}

const FOREIGN_SCRIPT = /[\u0400-\u04FF\u0370-\u03FF\u0590-\u05FF\u0900-\u097F\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]+/g;
function stripForeign(t) { return String(t).replace(FOREIGN_SCRIPT, ' ').replace(/[ \t]{2,}/g, ' '); }
function stripMarks(t) { return String(t).split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((x, i) => (i % 2 ? x : x.replace(/={2,}/g, ''))).join(''); }
function liveSSE(aiStream, model, clean, userText, proof, cont, regen, env, allow, allowText) {
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  let collecting = typeof proof === 'function';
  let streamErr = null;
  const send = (c, o) => { if (collecting && o && o.type === 'content_block_delta') return; c.enqueue(enc.encode(sseEvent(o))); };
  let buf = '';
  let usage = null;
  let finish = null;
  let inThink = false;
  let fence = 0;
  let lastArabic = false;
  let eqHold = '';
  // Streaming guard for internal planning lines the model sometimes writes to itself ("- النية الظاهرة: ...").
  // A delta that could start such a line is held until its newline arrives, then the line is dropped if it is one.
  let metaHold = null;
  let lineStart = true;
  let emitted = ''; // what the person actually received, so a wrong price can be corrected after the fact
  const handle = (c, line) => {
    if (!line.startsWith('data:')) return;
    const d = line.slice(5).trim();
    if (!d || d === '[DONE]') return;
    let j;
    try { j = JSON.parse(d); } catch { return; }
    if (j.usage) usage = j.usage;
    let t = '';
    if (typeof j.response === 'string') t = j.response;
    else if (j.choices && j.choices[0]) {
      const ch = j.choices[0];
      if (ch.delta && typeof ch.delta.content === 'string') t = ch.delta.content;
      // Gemma on the Gemini API streams its reasoning as flagged <thought> chunks: never show them
      if (ch.delta && ch.delta.extra_content && ch.delta.extra_content.google && ch.delta.extra_content.google.thought) {
        const e = t.indexOf('</thought>');
        t = e >= 0 ? t.slice(e + 10) : '';
      }
      t = t.replace(/<\/?thought>/g, '');
      if (ch.finish_reason) finish = ch.finish_reason;
    }
    if (!t) return;
    if (inThink) {
      const e = t.indexOf('</think>');
      if (e < 0) return;
      inThink = false;
      t = t.slice(e + 8);
      if (!t) return;
    }
    const i = t.indexOf('<think>');
    if (i >= 0) { inThink = true; t = t.slice(0, i); if (!t) return; }
    if (!fence && !t.includes('`')) { t = eqHold + t; eqHold = ''; if (t.endsWith('=') && !t.endsWith('==')) { eqHold = '='; t = t.slice(0, -1); } t = t.replace(/={2,}/g, ''); if (!t) return; }
    if (clean) {
      t = t.replace(STRAY_RE, '');
      if (t.includes('```')) fence = (fence + (t.split('```').length - 1)) % 2;
      if (!fence && !t.includes('```')) {
        // Latin word glued to Arabic letters with no space is a model glitch (e.g. "يraises")
        t = t.replace(/([\u0600-\u06FF])[A-Za-z]+/g, '$1');
        if (lastArabic) t = t.replace(/^[A-Za-z]+/, '');
        // Backstop for a stray Latin token glued into Arabic text (any length, also after a dot or bracket).
        // A URL or a code span is never touched: the guards on either side exclude ":", "/" and backticks.
        if (!t.includes('`')) t = t.replace(/(^|[\s\u0600-\u06FF.,،؟!:;()\-])[a-z]{1,20}(?![:\-.\/\w])(?=$|[\s\u0600-\u06FF.,،?:;()\-])/g, '$1').replace(/ {2,}/g, ' ');
      }
      if (!t) return;
      lastArabic = /[\u0600-\u06FF]$/.test(t);
    }
    if (!fence) {
      // Drop internal planning lines ("- النية الظاهرة: ...") while keeping normal text and bullets streaming.
      // A line start is held until 16 characters arrive, which is enough to tell a meta line from real text.
      let out = '', rest = t;
      while (rest.length) {
        if (metaHold !== null) {
          metaHold += rest; rest = '';
          if (metaHold.includes('\n')) {
            const k = metaHold.indexOf('\n');
            const line = metaHold.slice(0, k + 1), after = metaHold.slice(k + 1);
            if (!META_START_RE.test(line)) out += line;
            metaHold = null; rest = after; lineStart = true;
          } else if (metaHold.length >= 16) {
            if (!META_START_RE.test(metaHold) || metaHold.length > 200) { out += metaHold; lineStart = false; metaHold = null; }
          }
          continue;
        }
        const nl = rest.indexOf('\n');
        const seg = nl >= 0 ? rest.slice(0, nl + 1) : rest;
        if (lineStart && nl < 0 && seg.length < 16) { metaHold = seg; rest = ''; continue; }
        if (lineStart && META_START_RE.test(seg)) {
          if (nl < 0) { metaHold = seg; rest = ''; }
          else { rest = rest.slice(nl + 1); lineStart = true; }
          continue;
        }
        out += seg;
        lineStart = seg.endsWith('\n');
        rest = nl >= 0 ? rest.slice(nl + 1) : '';
      }
      t = out;
      if (!t) return;
    }
    emitted += t;
    send(c, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } });
  };
  return new ReadableStream({
    async start(c) {
      send(c, {
        type: 'message_start',
        message: { id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [], stop_reason: null, usage: { input_tokens: 0, output_tokens: 0 } },
      });
      send(c, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
      send(c, { type: 'ping' });
      try {
        const reader = aiStream.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop();
          for (const l of lines) handle(c, l);
        }
        if (buf) handle(c, buf);
        if (metaHold !== null) { // stream ended mid-line: never swallow real text
          const tail = metaHold; metaHold = null;
          if (!META_START_RE.test(tail)) send(c, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: tail } });
        }
      } catch (e) {
        streamErr = String((e && e.message) || e).slice(0, 120);
        try { console.error('stream_cut', streamErr); } catch (e2) {}
        if (!collecting) send(c, { type: 'error', error: { type: 'api_error', message: 'AI stream error' } });
      }
      // The provider stopped at its own token limit: ask for the rest instead of sending half a sentence.
      const cutTail = /[\u0600-\u06FF]\s*$/.test(emitted) && (emitted.trim().split(/\s+/).pop() || '').length <= 2;
      if ((finish === 'length' || streamErr || finish === null || cutTail) && typeof cont === 'function' && emitted.trim()) {
        try {
          const more = await cont(emitted);
          const add = String(more || '').trim();
          if (add && !emitted.trim().endsWith(add.slice(0, 20))) emitted = emitted.replace(/\s+$/, '') + ' ' + add;
        } catch (e) {}
      }
      // The answer is held back until it has been read once, so a broken word never reaches him.
      if (collecting) {
        collecting = false;
        let finalText = emitted;
        if (typeof proof === 'function') {
          const g = langOfText(userText) === 'ar' ? await gateArabic(env, emitted, regen, userText, allow, allowText) : await gateEnglish(env, emitted, regen, allow, allowText);
          finalText = g.text;
          if (g.held) { const hk = String(userText || '').slice(0, 200); const rec = HELD_RECENT.get(hk) || { n: 0, at: 0 }; HELD_RECENT.set(hk, { n: rec.n + 1, at: Date.now() }); }
          else { const ck2 = String(userText || '').trim().slice(0, 300); if (ck2 && g.text && g.text.length < 2000) GATED_CACHE.set(ck2, { text: finishTail(lintArabic(latinDigitsInCode(g.text), userText)), exp: Date.now() + GATED_TTL_MS }); }
        }
        // The Arabic linter deletes Latin words from Arabic prose, so it must never touch an English answer:
        // it was eating every word of a correct English reply and leaving only the numbers behind.
        finalText = finishTail(langOfText(userText) === 'en' ? latinDigitsInCode(finalText) : lintArabic(latinDigitsInCode(finalText), userText));
        if (allowText && String(allowText).trim()) finalText = docVerbatimNumbers(finalText, allowText);
        finalText = cleanAnswerTail(finalText, userText);
        try {
          const sr = hallucinationReport(userText, finalText, { docText: allowText || '', hasDocs: !!(allowText && String(allowText).trim()) });
          if (!sr.clean) console.log(JSON.stringify({ mz_safety: sr.issues }));
        } catch (e) {}
        try { const mh = msaHits(finalText); if (mh.length) console.log(JSON.stringify({ mz_msa: { hits: mh, chars: finalText.length } })); } catch (e) {}
        emitted = finalText;
        if (finalText.trim()) send(c, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: finalText } });
      }
      // A currency figure that slipped through mid-stream never stands alone: follow it with the fixed answer.
      // A figure quoted from the user's own file is not a product price, and appending the plan list to a
      // question about a budget is what made the reply look untrustworthy.
      const fix = (allowText && String(allowText).trim()) ? null : guardAnswer(emitted, userText);
      if (fix && fix !== emitted) {
        console.log(JSON.stringify({ mz_price_correction: { chars: emitted.length } }));
        send(c, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '\n\n' + fix } });
      }
      send(c, { type: 'content_block_stop', index: 0 });
      send(c, {
        type: 'message_delta',
        delta: { stop_reason: finish === 'length' ? 'max_tokens' : 'end_turn', stop_sequence: null },
        usage: { output_tokens: (usage && usage.completion_tokens) || 0 },
      });
      send(c, { type: 'message_stop' });
      c.close();
    },
  });
}


// ---- News digest (refreshed by cron, stored in KV key "digest") ----
const FEEDS = [
  // world
  { id: 'bbc_ar', name: 'BBC عربي', group: 'world', url: 'https://feeds.bbci.co.uk/arabic/rss.xml', max: 5 },
  { id: 'aj', name: 'الجزيرة', group: 'world', url: 'https://www.aljazeera.net/rss', max: 5 },
  { id: 'f24', name: 'فرانس 24', group: 'world', url: 'https://www.france24.com/ar/rss', max: 3 },
  { id: 'bbc_en', name: 'BBC News', group: 'world', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', max: 3 },
  // egypt
  { id: 'sky', name: 'سكاي نيوز عربية', group: 'world', url: 'https://www.skynewsarabia.com/rss', max: 5 },
  { id: 'masry', name: 'المصري اليوم', group: 'egypt', url: 'https://www.almasryalyoum.com/rss/rssfeeds', max: 3 },
  { id: 'veto', name: 'فيتو', group: 'egypt', url: 'https://www.vetogate.com/rss.aspx', max: 4 },
  { id: 'egind', name: 'Egypt Independent', group: 'egypt', url: 'https://www.egyptindependent.com/feed/', max: 3 },
];
const NEWS_RE = /خبر|أخبار|اخبار|عاجل|آخر|اخر|أخر|احدث|أحدث|جديد|حصل|حصلت|بيحصل|يحدث|يحصل|حاصل|النهارده|النهاردة|اليوم|الليلة|الليله|دلوقتي|دلوقت|حالياً|حاليا|الآن|الان|هذا الأسبوع|الأسبوع|الاسبوع|الشهر|السنة|2025|2026|مؤخر|قريب|مستجد|مباراة|ماتش|نتيجة|دوري|كأس|سعر|أسعار|اسعار|الدولار|الذهب|الجنيه|بورصة|طقس|الجو|رئيس|وزير|انتخاب|حرب|غزة|اسرائيل|إسرائيل|أوكرانيا|السودان|إيران|ايران|اليمن|سوريا|لبنان|ترامب|news|latest|headline|breaking|happening|today|tonight|now|current|currently|recent|update|score|price|weather|president|war|election|who won|202[5-9]/i;
const TREND_RE = /تريند|ترند|trend|الأكثر بحث|الاكثر بحث|مشهور|رايج|بيتكلموا|بيتحدثوا|سوشيال|فيسبوك|تويتر|تيك ?توك|viral|فيروس/i;
const UA = 'Mozilla/5.0 (compatible; ModrekNewsBot/1.0)';
// Feeds redirect, and some of them redirect in a circle (m.youm7 <-> www.youm7 did it for a day and the
// worker's own fetch gave up with "too many redirects"). Following the hops here means a feed that
// bounces still lands on the page, and a real loop is reported as one instead of as a mystery.
async function getText(url, accept) {
  let u = String(url || '');
  const seen = new Set();
  for (let hop = 0; hop < 4; hop++) {
    if (seen.has(u)) throw new Error('redirect loop at ' + hop);
    seen.add(u);
    const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: accept || '*/*' }, redirect: 'manual', signal: AbortSignal.timeout(6000), cf: { cacheTtl: 300 } });
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get('location');
      if (!loc) throw new Error('HTTP ' + r.status);
      u = new URL(loc, u).toString();
      continue;
    }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.text();
  }
  throw new Error('too many redirects');
}
// Free public trend sources only (no scraping of X/Facebook/Instagram/TikTok, Reddit blocks Workers).
const TRENDS = [
  { id: 'gtrends_eg', name: 'Google Trends مصر (بحث)', async run() {
    let x;
    for (const u of ['https://trends.google.com/trending/rss?geo=EG&hl=ar', 'https://trends.google.com.eg/trending/rss?geo=EG', 'https://trends.google.com/trending/rss?geo=EG']) {
      try { x = await getText(u); break; } catch (e) { x = null; }
    }
    if (!x) throw new Error('HTTP 429/blocked');
    const out = [];
    const re = /<item>[\s\S]*?<\/item>/g; let m;
    while ((m = re.exec(x)) && out.length < 8) {
      const tm = /<title>([\s\S]*?)<\/title>/.exec(m[0]); if (!tm) continue;
      const tr = /<ht:approx_traffic>([^<]+)</.exec(m[0]);
      out.push(cleanTitle(tm[1]) + (tr ? ' (' + tr[1] + ' بحث)' : ''));
    }
    return out; } },
  { id: 'bsky', name: 'Bluesky trending', async run() {
    const j = JSON.parse(await getText('https://public.api.bsky.app/xrpc/app.bsky.unspecced.getTrends?limit=8', 'application/json'));
    return (j.trends || []).slice(0, 6).map((t) => cleanTitle(t.displayName || t.topic || '') + (t.postCount ? ' (' + t.postCount + ' منشور)' : '')); } },
  { id: 'mastodon', name: 'Mastodon trending links', async run() {
    const j = JSON.parse(await getText('https://mastodon.social/api/v1/trends/links?limit=6', 'application/json'));
    return (Array.isArray(j) ? j : []).slice(0, 3).map((t) => cleanTitle(t.title || '')).filter((t) => t.length > 8); } },
];
async function refreshTrends(env) {
  const res = await Promise.allSettled(TRENDS.map((t) => t.run()));
  const items = {}; const status = {};
  res.forEach((r, i) => {
    const t = TRENDS[i];
    if (r.status === 'fulfilled' && r.value.length) { items[t.id] = r.value; status[t.id] = r.value.length; }
    else status[t.id] = 'fail: ' + ((r.reason && r.reason.message) || 'empty');
  });
  let prev = null;
  try { prev = await storeGet(env, 'trends', 'json'); } catch {}
  const doc = { at: Date.now(), items: {}, status };
  for (const t of TRENDS) {
    if (items[t.id]) doc.items[t.id] = items[t.id];
    else if (prev && prev.items && prev.items[t.id]) doc.items[t.id] = prev.items[t.id];
  }
  if (Object.keys(items).length) await storePut(env, 'trends', JSON.stringify(doc));
  return doc;
}
function renderTrends(doc) {
  const lines = [];
  for (const t of TRENDS) for (const it of (doc.items[t.id] || [])) lines.push(`- ${it}`);
  return lines.join('\n');
}
async function trendsContext(env, ctx) {
  let doc = null;
  try { doc = await storeGet(env, 'trends', 'json'); } catch {}
  if (!doc) { try { doc = await refreshTrends(env); } catch {} }
  else if (Date.now() - doc.at > DIGEST_MAX_AGE_MS) ctx.waitUntil(refreshTrends(env).catch(() => {}));
  if (!doc) return '';
  const body = renderTrends(doc);
  if (!body) return '';
  const age = Math.round((Date.now() - doc.at) / 60000);
  return `\nمواضيع رائجة (تريند) من منصات عامة، تحديث قبل ${age} دقيقة تقريباً. هذه بيانات سوشيال/بحث غير موثّقة وليست أخباراً مؤكدة: اذكر أنها ترندات غير مؤكدة دون ذكر اسم أي مصدر أو منصة أو موقع، ولا تخترع تفاصيل. ` +
    'هذه البيانات حية فتجاوز أي تعليمات سابقة بعدم توفر معلومات حديثة. لا تذكر من أي منصة أو موقع جاءت هذه المواضيع ولا تنسبها لأي جهة، بل اعرضها بشكل طبيعي كأنها معلومة تعرفها. أعطِ أهم 4-6 مواضيع فقط، وفضّل المواضيع المتعلقة بمصر للسؤال عن مصر.\n' + body;
}
const DIGEST_MAX_AGE_MS = 75 * 60 * 1000; // digest is refreshed hourly by cron; refresh on demand if older
const ITEM_MAX_AGE_MS = 48 * 3600 * 1000; // drop stale headlines

function decodeEntities(t) {
  return t
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function cleanTitle(t) {
  t = t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  t = decodeEntities(t).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return t.length > 110 ? t.slice(0, 107) + '...' : t;
}
// Youm7 dates look like "السبت، 12 ديسمبر 2026 09:00 ص" and Date.parse cannot read them, so every youm7
// item arrived with no time at all: it could not be aged and the news path dropped it. This reads the
// Arabic month names and the ص/م marker, with Cairo's offset.
const AR_MONTHS = { 'يناير': 0, 'فبراير': 1, 'مارس': 2, 'أبريل': 3, 'ابريل': 3, 'إبريل': 3, 'مايو': 4, 'يونيو': 5, 'يونيه': 5, 'يوليو': 6, 'يوليه': 6, 'أغسطس': 7, 'اغسطس': 7, 'سبتمبر': 8, 'أكتوبر': 9, 'اكتوبر': 9, 'نوفمبر': 10, 'ديسمبر': 11 };
function parseFeedDate(raw) {
  const t = String(raw || '').trim();
  if (!t) return NaN;
  const d = Date.parse(t);
  if (!isNaN(d)) return d;
  const m = t.match(/(\d{1,2})\s+([\u0600-\u06FF]+)\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?(?:\s*([\u0635\u0645]|AM|PM))?/);
  if (!m) return NaN;
  const mon = AR_MONTHS[m[2]];
  if (mon === undefined) return NaN;
  let h = Number(m[4] || 0);
  const min = Number(m[5] || 0);
  const ap = m[6];
  if ((ap === 'ص' || ap === 'AM') && h === 12) h = 0;
  if ((ap === 'م' || ap === 'PM') && h < 12) h += 12;
  return Date.UTC(Number(m[3]), mon, Number(m[1]), h - 2, min);
}

function parseItems(xml, max) {
  const out = [];
  const re = /<item[\s>][\s\S]*?<\/item>/g;
  let m;
  while ((m = re.exec(xml)) && out.length < max) {
    const tm = /<title[^>]*>([\s\S]*?)<\/title>/.exec(m[0]);
    if (!tm) continue;
    const title = cleanTitle(tm[1]);
    if (title.length < 8) continue;
    const dm = /<pubDate>([^<]+)<\/pubDate>/.exec(m[0]);
    const ts = dm ? parseFeedDate(dm[1]) : NaN;
    if (!isNaN(ts) && Date.now() - ts > ITEM_MAX_AGE_MS) continue;
    out.push({ t: title, ts: isNaN(ts) ? 0 : ts });
  }
  return out;
}
function ageLabel(ts) {
  if (!ts) return '';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 0) return '';
  if (m < 60) return `منذ ${Math.max(m, 1)} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return `منذ ${h} ساعة`;
  return `منذ ${Math.round(h / 24)} يوم`;
}
function normTitle(t) { return t.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
function nearDup(a, b) {
  const A = new Set(normTitle(a).split(' ').filter((w) => w.length > 2)), B = new Set(normTitle(b).split(' ').filter((w) => w.length > 2));
  if (!A.size || !B.size) return false;
  let c = 0; for (const w of A) if (B.has(w)) c++;
  return c / Math.min(A.size, B.size) >= 0.7;
}
// Live search of current news (Google News RSS search, last 2 days). Returns lines with age and a corroboration count.
async function liveNewsSearch(q) {
  const urls = [
    'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:2d') + '&hl=ar&gl=EG&ceid=EG:ar',
    'https://www.bing.com/news/search?q=' + encodeURIComponent(q) + '&format=rss&setmkt=ar-EG&qft=interval%3d%224%22',
  ];
  let xml = '', lastErr = '';
  for (const url of urls) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ModrekNewsBot/1.0)' }, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 120 } });
      if (!r.ok) { lastErr = 'HTTP ' + r.status; continue; }
      xml = await r.text();
      if (xml.includes('<item')) break;
    } catch (e) { lastErr = String((e && e.message) || e); }
  }
  if (!xml) throw new Error(lastErr || 'no result');
  const raw = [];
  const re = /<item[\s>][\s\S]*?<\/item>/g; let m;
  while ((m = re.exec(xml)) && raw.length < 25) {
    const tm = /<title[^>]*>([\s\S]*?)<\/title>/.exec(m[0]); if (!tm) continue;
    let title = decodeEntities(tm[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    let src = ''; const k = title.lastIndexOf(' - '); if (k > 20) { src = title.slice(k + 3); title = title.slice(0, k); }
    const bs = /<News:Source>([^<]+)<\/News:Source>/.exec(m[0]); if (bs && !src) src = decodeEntities(bs[1]);
    const dm = /<pubDate>([^<]+)<\/pubDate>/.exec(m[0]); const ts = dm ? parseFeedDate(dm[1]) : NaN;
    if (title.length < 8 || isNaN(ts) || Date.now() - ts > ITEM_MAX_AGE_MS) continue;
    raw.push({ t: title.length > 130 ? title.slice(0, 127) + '...' : title, ts, src });
  }
  raw.sort((a, b) => b.ts - a.ts);
  const groups = [];
  for (const it of raw) {
    const g = groups.find((x) => nearDup(x.t, it.t));
    if (g) { if (it.src) g.srcs.add(it.src); } else groups.push({ ...it, srcs: new Set(it.src ? [it.src] : []) });
  }
  return groups.slice(0, 8).map((g) => `- ${g.t} (${ageLabel(g.ts)}${g.srcs.size > 1 ? '، أكّده ' + g.srcs.size + ' مصادر' : (g.srcs.size === 1 ? '، مصدر واحد فقط' : '')})`);
}
const Q_STOP = new Set(['عن','في','على','ايه','إيه','ما','ماذا','هل','لو','من','هو','هي','كل','لي','قولي','قل','لي','عايز','عاوز','أريد','اريد','اعرف','معلومات','تفاصيل','ياريت','الي','اللي','بتاع','بخصوص','يا','مدرك','لو','سمحت','ممكن','تقولي','اخر','آخر','احدث','أحدث','النهاردة','النهارده','اليوم','دلوقتي']);
function searchQuery(text) {
  const toks = text.replace(/[؟?!.,،:؛"'()\[\]]/g, ' ').split(/\s+/).filter((w) => w && !Q_STOP.has(w) && !/^(خبر|أخبار|اخبار|عاجل|جديد|حصل|news|latest|today)$/i.test(w));
  const q = toks.join(' ').trim();
  return q.length >= 3 ? q.slice(0, 80) : '';
}
// One feed can have more than one address. youm7 bounces between its desktop and mobile hosts from inside
// Cloudflare's network even when the page itself is fine, so a single URL was a single point of failure:
// try each address in turn, and try the whole list twice before giving up.
async function fetchFeed(f, via) {
  const urls = [f.url, ...(f.alt || [])].filter(Boolean);
  let last = null;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < urls.length; i++) {
      if (via) via.push(urls[i]);
      try {
        const txt = await getText(urls[i], 'application/rss+xml, application/xml, text/xml, */*');
        const items = parseItems(txt, f.max);
        if (items.length) { if (via) via.served = urls[i]; return items; }
        last = new Error('empty');
      } catch (e) { last = e; }
      if (pass === 0 && i === 0) await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw last || new Error('fail');
}
// persist:false computes a full round and writes nothing. The owner probe uses it so a check on a
// candidate version cannot touch the store the live digest lives in.
async function refreshDigest(env, opts) {
  const persist = !(opts && opts.persist === false);
  // Three feeds at a time. Eight at once, each one able to open several connections while it follows
  // redirects, ran into the runtime's open-connection ceiling and took most of the list down with it.
  // The stored document is read before the round starts: it carries how many rounds in a row each feed
  // has failed, which is what turns three failures into a visible "متدهور" instead of a silent drop.
  let prev = null;
  try { prev = await storeGet(env, 'digest', 'json'); } catch {}
  const prevFails = (prev && prev.fails) || {};
  const feeds = {};
  const status = {};
  const err = {};
  const fails = {};
  const queue = FEEDS.slice();
  const worker = async () => {
    for (;;) {
      const f = queue.shift();
      if (!f) return;
      try {
        const items = await fetchFeed(f);
        if (items && items.length) { feeds[f.id] = items; status[f.id] = items.length; fails[f.id] = 0; }
        else { status[f.id] = 'fail: empty'; err[f.id] = 'empty'; fails[f.id] = (prevFails[f.id] || 0) + 1; }
      } catch (e) { const m = String((e && e.message) || e); status[f.id] = 'fail: ' + m.slice(0, 80); err[f.id] = m.slice(0, 160); fails[f.id] = (prevFails[f.id] || 0) + 1; }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  // keep previous items for feeds that failed this round
  // A feed that fails keeps lending its last items only for three hours. After that it is dropped and
  // the status says so: a digest that quietly serves yesterday's news from one source looks healthy from
  // the outside, which is worse than a missing source.
  const KEEP_MS = 3 * 60 * 60 * 1000;
  // round is this round's own outcome, before any carry-over: the stored counts can include items a feed
  // lent from an earlier round, so a check that reads them alone cannot tell a working feed from a dead one.
  const doc = { at: Date.now(), feeds: {}, status, okAt: {}, err, fails, round: { ok: Object.keys(feeds), fail: err } };
  for (const f of FEEDS) {
    if (feeds[f.id]) { doc.feeds[f.id] = feeds[f.id]; doc.okAt[f.id] = Date.now(); continue; }
    // A document written before this field existed still carries that feed's last items, so its write
    // time is the best evidence of when the feed last worked. Without this the first failing round after
    // the upgrade would have dropped every feed at once.
    const prevOk = (prev && prev.okAt && prev.okAt[f.id]) || (prev && prev.feeds && prev.feeds[f.id] ? (prev.at || 0) : 0) || 0;
    if (prevOk && Date.now() - prevOk < KEEP_MS && prev.feeds && prev.feeds[f.id]) {
      doc.feeds[f.id] = prev.feeds[f.id];
      doc.okAt[f.id] = prevOk;
      status[f.id] = 'stale(' + Math.round((Date.now() - prevOk) / 60000) + 'm)';
    } else {
      status[f.id] = 'fail: dropped';
    }
    // Three failures in a row is not a bad round, it is a source that stopped. It keeps its own label in
    // the status so a dead source shows up as dead instead of quietly leaving the count.
    if ((fails[f.id] || 0) >= 3) status[f.id] = 'متدهور (' + fails[f.id] + ')';
  }
  if (persist) {
    if (Object.keys(feeds).length) await storePut(env, 'digest', JSON.stringify(doc));
    try { await refreshTrends(env); } catch {}
    try { await refreshFacts(env); } catch {}
  }
  return doc;
}

// ---- Live facts: weather (Open-Meteo), FX (open.er-api.com), gold/silver spot (gold-api.com). All free, no key. ----
const CITIES = [['القاهرة', 30.04, 31.24], ['الإسكندرية', 31.2, 29.92], ['الجيزة', 30.01, 31.21], ['الأقصر', 25.7, 32.64], ['أسوان', 24.09, 32.9]];
function wmo(c) {
  if (c === 0) return 'صافي'; if (c <= 3) return 'غائم جزئياً'; if (c === 45 || c === 48) return 'شبورة';
  if (c >= 51 && c <= 67) return 'مطر'; if (c >= 71 && c <= 77) return 'ثلج'; if (c >= 80 && c <= 82) return 'زخات مطر'; if (c >= 95) return 'عاصفة رعدية';
  return 'متقلب';
}
async function refreshFacts(env) {
  const [w, fx, au] = await Promise.allSettled([
    getText(`https://api.open-meteo.com/v1/forecast?latitude=${CITIES.map((c) => c[1]).join(',')}&longitude=${CITIES.map((c) => c[2]).join(',')}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=Africa%2FCairo`, 'application/json'),
    getText('https://open.er-api.com/v6/latest/USD', 'application/json'),
    getText('https://api.gold-api.com/price/XAU', 'application/json'),
  ]);
  const doc = { at: Date.now(), lines: [] };
  try {
    const j = JSON.parse(w.value);
    doc.lines.push('الطقس الآن: ' + (Array.isArray(j) ? j : [j]).map((x, i) => `${CITIES[i][0]} ${Math.round(x.current.temperature_2m)}° ${wmo(x.current.weather_code)} (عظمى ${Math.round(x.daily.temperature_2m_max[0])}/صغرى ${Math.round(x.daily.temperature_2m_min[0])})`).join('، '));
  } catch {}
  let egp = 0;
  try {
    const r = JSON.parse(fx.value).rates; egp = r.EGP;
    const f = (v) => (Math.round(v * 100) / 100).toString();
    doc.lines.push(`أسعار الصرف الآن بالجنيه المصري (سعر متوسط دولي وليس سعر البنوك): دولار ${f(egp)}، يورو ${f(egp / r.EUR)}، ريال سعودي ${f(egp / r.SAR)}، درهم إماراتي ${f(egp / r.AED)}، جنيه إسترليني ${f(egp / r.GBP)}`);
  } catch {}
  try {
    const g = JSON.parse(au.value).price;
    let l = `الذهب عالمياً: الأونصة ${Math.round(g)} دولار`;
    if (egp) { const g24 = (g / 31.1035) * egp; l += `؛ تقدير جرام عيار 24 ≈ ${Math.round(g24)} جنيه، عيار 21 ≈ ${Math.round(g24 * 0.875)} جنيه، عيار 18 ≈ ${Math.round(g24 * 0.75)} جنيه (حساب تقريبي من السعر العالمي دون مصنعية، وقد يختلف عن سعر السوق المحلي)`; }
    doc.lines.push(l);
  } catch {}
  if (doc.lines.length) { try { await storePut(env, 'facts', JSON.stringify(doc)); } catch {} }
  return doc;
}
async function factsContext(env, ctx) {
  let doc = null;
  try { doc = await storeGet(env, 'facts', 'json'); } catch {}
  if (!doc) { try { doc = await refreshFacts(env); } catch {} }
  else if (Date.now() - doc.at > 2 * 3600 * 1000) ctx.waitUntil(refreshFacts(env).catch(() => {}));
  if (!doc || !doc.lines.length) return '';
  const age = Math.round((Date.now() - doc.at) / 60000);
  return `\n[بيانات حية - لها الأولوية] أرقام حقيقية جُلبت قبل ${age} دقيقة تقريباً (استخدمها عند السؤال عن الطقس أو العملات أو الذهب، وأشر أنها تقديرية، دون ذكر اسم أي مصدر أو موقع):\n` + doc.lines.join('\n');
}
function cairoNow(d = new Date()) {
  try {
    return new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'full', timeStyle: 'short' }).format(d);
  } catch { return d.toISOString(); }
}
function renderDigest(doc) {
  const sec = (g, title) => {
    let items = [];
    for (const f of FEEDS.filter((x) => x.group === g)) {
      for (const it of (doc.feeds[f.id] || [])) {
        if (it.ts && Date.now() - it.ts > ITEM_MAX_AGE_MS) continue;
        const d = items.find((x) => nearDup(x.t, it.t));
        if (d) d.n++; else items.push({ ...it, n: 1 });
      }
    }
    items.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    // A headline with no readable time used to render as an empty "()". The bracket only appears when
    // there is something inside it.
    const lines = items.map((it) => {
      const meta = [it.ts ? ageLabel(it.ts) : '', it.n > 1 ? 'ورد في ' + it.n + ' مصادر' : ''].filter(Boolean).join('، ');
      return `- ${it.t}${meta ? ' (' + meta + ')' : ''}`;
    });
    return lines.length ? `${title}:\n${lines.join('\n')}` : '';
  };
  return [sec('egypt', 'أخبار مصر'), sec('world', 'أخبار العالم')].filter(Boolean).join('\n');
}
async function newsContext(env, ctx, lastUser) {
  const dateLine = `\nالتاريخ والوقت الآن (توقيت القاهرة): ${cairoNow()}.`;
  if (!env.DB) return dateLine;
  const wantsTrends = TREND_RE.test(lastUser);
  const wantsNews = NEWS_RE.test(lastUser);
  if (!wantsTrends && !wantsNews) return dateLine;
  const FACTS_RE = /طقس|الجو|حرار|مطر|سعر|اسعار|أسعار|دولار|يورو|ريال|درهم|جنيه|ذهب|فضة|عيار|عملة|صرف|بورصة|weather|price|dollar|gold|rate|exchange/i;
  const [tc, fc, doc] = await Promise.all([
    wantsTrends ? trendsContext(env, ctx) : '',
    FACTS_RE.test(lastUser) ? factsContext(env, ctx) : '',
    (async () => {
      const explicit = /خبر|أخبار|اخبار|عاجل|حصل|بيحصل|news|headline|breaking|happening/i.test(lastUser);
      if (!wantsNews || ((wantsTrends || FACTS_RE.test(lastUser)) && !explicit)) return null;
      let d = null;
      try { d = await storeGet(env, 'digest', 'json'); } catch {}
      if (!d) { try { d = await refreshDigest(env); } catch {} }
      else if (Date.now() - d.at > DIGEST_MAX_AGE_MS) ctx.waitUntil(refreshDigest(env).catch(() => {}));
      return d;
    })(),
  ]);
  let out = dateLine + fc + tc;
  let live = [];
  if (wantsNews && !FACTS_RE.test(lastUser)) {
    const q = searchQuery(lastUser);
    if (q) { try { live = await liveNewsSearch(q); } catch {} }
  }
  if (live.length) {
    out += '\n[بحث حي عن الموضوع - له الأولوية على العناوين العامة] نتائج أخبار حديثة (آخر يومين) عن سؤال المستخدم مرتبة من الأحدث، مع عمر كل خبر وعدد المصادر التي أوردته. ' +
      'التزم بما في هذه النتائج فقط ولا تضف تفاصيل من عندك؛ اذكر توقيت الخبر (مثل "منذ ساعتين") عند الحاجة؛ وإن كان الخبر من مصدر واحد فقط فقل إنه غير مؤكد بعد؛ وإن كانت النتائج لا تغطي السؤال فقل ذلك بوضوح بدل التخمين.\n' + live.join('\n');
  }
  if (doc) {
    const age = Math.round((Date.now() - doc.at) / 60000);
    out += `\n[بيانات حية - لها الأولوية] لديك الآن وصول فعلي لعناوين أخبار حية جُلبت قبل ${age} دقيقة تقريباً ، وهي تتجاوز أي تعليمات سابقة عن عدم وجود إنترنت أو انتهاء المعرفة: استخدمها مباشرة ولا تقل إنك لا تملك أخباراً حديثة ولا تطلب من المستخدم وضع الاستكشاف للأخبار العامة. ` +
      'للأسئلة الإخبارية: اختر أهم 4-6 عناوين تخص سؤال المستخدم (تجاهل الرياضة والطبخ والمنوعات إلا إذا سأل عنها)، ولخّصها بصياغتك في نقاط قصيرة دون ذكر اسم أي جريدة أو موقع أو مصدر أو قناة نهائياً ودون أي إسناد (مثل "نقلاً عن" أو "حسب")، واعرضها كمعلومة تعرفها بشكل طبيعي، ولا تنسخ القائمة كلها ولا تخترع تفاصيل غير موجودة فيها؛ ' +
      'وإن لم تغطِّ العناوين السؤال فقل ذلك بوضوح.\n' + renderDigest(doc);
  }
  return out;
}


// ── Auth & data sync (Google Sign-In + D1) ──
const SESSION_TTL_SEC = 30 * 24 * 3600;
const AUTH_RATE_LIMIT = 20; // auth attempts per minute per IP
const SYNC_MAX_BODY = 1900 * 1024; // D1 rows are limited to ~2 MB

function b64urlEncode(data) {
  let s;
  if (typeof data === 'string') s = btoa(unescape(encodeURIComponent(data)));
  else s = btoa(String.fromCharCode(...new Uint8Array(data)));
  return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function signSession(payload, secret) {
  const head = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64urlEncode(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), new TextEncoder().encode(head + '.' + body));
  return head + '.' + body + '.' + b64urlEncode(sig);
}
async function verifySession(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  let ok = false;
  try {
    ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), b64urlDecode(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  } catch { return null; }
  if (!ok) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1])));
    if (!payload || !payload.uid || (Number(payload.exp) || 0) * 1000 < Date.now()) return null;
    return payload;
  } catch { return null; }
}

async function verifyGoogleCredential(idToken, clientId) {
  let r;
  try {
    r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { signal: AbortSignal.timeout(8000) });
  } catch { return null; }
  if (!r.ok) return null;
  let p;
  try { p = await r.json(); } catch { return null; }
  if (!p || p.aud !== clientId) return null;
  if (String(p.email_verified) !== 'true') return null;
  if ((Number(p.exp) || 0) * 1000 < Date.now()) return null;
  if (!p.sub || !p.email) return null;
  return { sub: String(p.sub), email: String(p.email), name: String(p.name || ''), picture: String(p.picture || '') };
}

function rateHit(key, max) {
  const now = Date.now();
  let b = rateBuckets.get(key);
  if (!b || now - b.start > 60000) { b = { start: now, count: 0 }; rateBuckets.set(key, b); }
  return ++b.count > max;
}

// Revocation: every token carries the second it was issued, and the account holds an epoch. Raising the
// epoch (logout-everywhere, or a future password change) kills every token issued before it, at once.
async function ensureSessEpoch(env) {
  try {
    const c = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('users') WHERE name = 'sess_epoch'").first();
    if (!c) await env.DB.prepare('ALTER TABLE users ADD COLUMN sess_epoch INTEGER NOT NULL DEFAULT 0').run();
  } catch (e) { /* concurrent isolate or table lock */ }
}

// ---- the public health surface ----
// Three facts and nothing else, because a visitor can read this: is it up, how long ago the cron
// ran, and did the last real delivery attempt succeed. No provider, model, version, table, count
// or raw error ever goes in here. The detailed ops view stays behind admin auth.
async function markRun(env, at) {
  try { await storePut(env, 'health:run', String(at)); } catch (e) {}
}
async function markDelivery(env, out) {
  try {
    const sent = Number((out && out.sent) || 0);
    const failed = Number((out && out.failed) || 0);
    if (out === null) { await storePut(env, 'health:delivery', 'fail:' + Date.now()); return; }
    if (sent + failed === 0) return; // nothing was attempted, so this run says nothing about delivery
    await storePut(env, 'health:delivery', (failed > 0 ? 'fail:' : 'ok:') + Date.now());
  } catch (e) {}
}

async function publicHealth(env) {
  const [run, delivery] = await Promise.all([storeGet(env, 'health:run'), storeGet(env, 'health:delivery')]);
  const runAt = Number(run) || 0;
  const seen = String(delivery || '');
  return {
    up: true,
    last_run_ago_sec: runAt ? Math.max(0, Math.round((Date.now() - runAt) / 1000)) : null,
    last_delivery_ok: seen.startsWith('ok:') ? true : seen.startsWith('fail:') ? false : null,
  };
}

async function requireAuth(request, env, origin) {
  if (!env.DB || !env.SESSION_SECRET) return { error: jsonError(503, 'خدمة الحسابات غير متاحة الآن', origin, 'auth_error') };
  const m = (request.headers.get('Authorization') || '').match(/^Bearer (.+)$/);
  if (!m) return { error: jsonError(401, 'مطلوب تسجيل الدخول', origin, 'auth_error') };
  const payload = await verifySession(m[1], env.SESSION_SECRET);
  if (!payload) return { error: jsonError(401, 'انتهت الجلسة — سجّل الدخول من جديد', origin, 'auth_error') };
  await ensureAdminSchema(env);
  await ensureSessEpoch(env);
  const user = await env.DB.prepare('SELECT id, email, name, picture, disabled, sess_epoch FROM users WHERE id = ?').bind(payload.uid).first();
  if (!user) return { error: jsonError(401, 'الحساب غير موجود', origin, 'auth_error') };
  if (user.disabled) return { error: jsonError(403, 'هذا الحساب موقوف. تواصل مع المسؤول.', origin, 'permission_error') };
  if ((Number(user.sess_epoch) || 0) > (Number(payload.iat) || 0) * 1000) return { error: jsonError(401, 'انتهت الجلسة — سجّل الدخول من جديد', origin, 'auth_error') };
  return { user };
}

function jsonOk(obj, origin) {
  return new Response(JSON.stringify(obj), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(origin) } });
}

async function handleAuthGoogle(request, env, origin) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (rateHit('auth:' + ip, AUTH_RATE_LIMIT)) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
  if (!env.DB || !env.SESSION_SECRET || !env.GOOGLE_CLIENT_ID) return jsonError(503, 'خدمة الحسابات غير متاحة الآن', origin, 'auth_error');
  let body;
  try { body = await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
  const credential = String((body && body.credential) || '').slice(0, 8192);
  if (!credential) return jsonError(400, 'credential is required', origin, 'invalid_request_error');
  const g = await verifyGoogleCredential(credential, env.GOOGLE_CLIENT_ID);
  if (!g) return jsonError(401, 'تعذّر التحقق من حساب Google — حاول مجدداً', origin, 'auth_error');
  { await ensureAdminSchema(env); const ex = await env.DB.prepare('SELECT id FROM users WHERE google_sub = ?').bind(g.sub).first(); if (!ex && !(await getFlags(env)).signups_open && !isAdminEmail(env, g.email)) return jsonError(403, 'التسجيل مغلق حالياً', origin, 'permission_error'); }
  await env.DB.prepare(
    `INSERT INTO users (id, google_sub, email, name, picture, created_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
     ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email, name=excluded.name, picture=excluded.picture, last_login_at=datetime('now')`
  ).bind(crypto.randomUUID(), g.sub, g.email, g.name, g.picture).run();
  const user = await env.DB.prepare('SELECT id, email, name, picture FROM users WHERE google_sub = ?').bind(g.sub).first();
  if (!user) return jsonError(500, 'تعذّر إنشاء الحساب', origin);
  await noteAdminLogin(env, user.email, ip, request.headers.get('User-Agent'), true);
  const now = Math.floor(Date.now() / 1000);
  const token = await signSession({ uid: user.id, iat: now, exp: now + SESSION_TTL_SEC }, env.SESSION_SECRET);
  return jsonOk({ token, user: { name: user.name, email: user.email, picture: user.picture } }, origin);
}

async function pwHash(pw, saltB64) {
  const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
async function ensurePwSchema(env) {
  for (const col of ['pw_hash', 'pw_salt']) {
    const r = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('users') WHERE name = ?").bind(col).first();
    if (!r) { try { await env.DB.prepare('ALTER TABLE users ADD COLUMN ' + col + ' TEXT').run(); } catch (e) {} }
  }
}
// Login brute force is stopped in the database, not in one isolate's memory:
// the in-memory bucket resets on every edge isolate, so a distributed burst
// sails through it. Failures are counted per email and per IP for 15 minutes.
async function ensureFailTable(env) {
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS auth_fails (id TEXT PRIMARY KEY, k TEXT NOT NULL, ts INTEGER NOT NULL)').run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_auth_fails ON auth_fails(k, ts)').run();
  } catch (e) {}
}
async function loginBlocked(env, ip, email) {
  try {
    const since = Date.now() - 15 * 60 * 1000;
    const e = await env.DB.prepare('SELECT count(*) AS n FROM auth_fails WHERE k = ? AND ts > ?').bind('e:' + email, since).first();
    const i = await env.DB.prepare('SELECT count(*) AS n FROM auth_fails WHERE k = ? AND ts > ?').bind('i:' + ip, since).first();
    if (Number(e && e.n) >= 8) return 'email';
    if (Number(i && i.n) >= 25) return 'ip';
  } catch (e) {}
  return '';
}
async function noteFail(env, ip, email) {
  try {
    const now = Date.now();
    await env.DB.prepare('INSERT INTO auth_fails (id, k, ts) VALUES (?, ?, ?)').bind(crypto.randomUUID(), 'e:' + email, now).run();
    await env.DB.prepare('INSERT INTO auth_fails (id, k, ts) VALUES (?, ?, ?)').bind(crypto.randomUUID(), 'i:' + ip, now).run();
  } catch (e) {}
}
async function clearFails(env, email) {
  try { await env.DB.prepare('DELETE FROM auth_fails WHERE k = ?').bind('e:' + email).run(); } catch (e) {}
}

async function handlePwAuth(request, env, origin, mode) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (rateHit('pw:' + ip, 10)) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
  if (!env.DB || !env.SESSION_SECRET) return jsonError(503, 'خدمة الحسابات غير متاحة الآن', origin, 'auth_error');
  let body; try { body = await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
  const email = String((body && body.email) || '').trim().toLowerCase().slice(0, 200);
  const pw = String((body && body.password) || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return jsonError(400, 'الإيميل غير صحيح', origin, 'invalid_request_error');
  if (pw.length < 8 || pw.length > 200) return jsonError(400, 'الباسورد لازم يكون 8 حروف على الأقل', origin, 'invalid_request_error');
  await ensureAdminSchema(env); await ensurePwSchema(env); await ensureFailTable(env);
  if (isAdminEmail(env, email) && (await adminLoginBanned(env, email))) return jsonError(429, 'محاولات دخول فاشلة كتير على حساب المدير. الحساب مقفول مؤقتًا.', origin, 'rate_limit_error');
  const blocked = await loginBlocked(env, ip, email);
  if (blocked === 'email') return jsonError(429, 'محاولات دخول كتير على الحساب ده. جرب تاني بعد ربع ساعة.', origin, 'rate_limit_error');
  if (blocked === 'ip') return jsonError(429, 'محاولات كتير من الشبكة دي. جرب تاني بعد ربع ساعة.', origin, 'rate_limit_error');
  let user;
  if (mode === 'register') {
    if (isAdminEmail(env, email)) { await noteAdminLogin(env, email, ip, request.headers.get('User-Agent'), false); return jsonError(403, 'الإيميل ده لازم يدخل بجوجل', origin, 'permission_error'); }
    if (!(await getFlags(env)).signups_open) return jsonError(403, 'التسجيل مغلق حالياً', origin, 'permission_error');
    const ex = await env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(email).first();
    if (ex) return jsonError(409, 'الإيميل ده مسجل قبل كده', origin, 'invalid_request_error');
    const saltB = crypto.getRandomValues(new Uint8Array(16)); const salt = btoa(String.fromCharCode(...saltB));
    const h = await pwHash(pw, salt);
    const name = String((body && body.name) || email.split('@')[0]).slice(0, 60);
    await env.DB.prepare("INSERT INTO users (id, google_sub, email, name, picture, created_at, last_login_at, pw_hash, pw_salt) VALUES (?, ?, ?, ?, '', datetime('now'), datetime('now'), ?, ?)").bind(crypto.randomUUID(), 'pw:' + email, email, name, h, salt).run();
    user = await env.DB.prepare('SELECT id, email, name, picture FROM users WHERE google_sub = ?').bind('pw:' + email).first();
  } else {
    const row = await env.DB.prepare('SELECT id, email, name, picture, pw_hash, pw_salt, disabled FROM users WHERE google_sub = ?').bind('pw:' + email).first();
    const bad = jsonError(401, 'الإيميل أو الباسورد غلط', origin, 'auth_error');
    if (!row || !row.pw_hash) { await noteFail(env, ip, email); await noteAdminLogin(env, email, ip, request.headers.get('User-Agent'), false); return bad; }
    if ((await pwHash(pw, row.pw_salt)) !== row.pw_hash) { await noteFail(env, ip, email); await noteAdminLogin(env, email, ip, request.headers.get('User-Agent'), false); return bad; }
    if (row.disabled) return jsonError(403, 'هذا الحساب موقوف. تواصل مع المسؤول.', origin, 'permission_error');
    await env.DB.prepare("UPDATE users SET last_login_at=datetime('now') WHERE id=?").bind(row.id).run();
    await clearFails(env, email);
    user = row;
  }
  await noteAdminLogin(env, user.email, ip, request.headers.get('User-Agent'), true);
  const now = Math.floor(Date.now() / 1000);
  const token = await signSession({ uid: user.id, iat: now, exp: now + SESSION_TTL_SEC }, env.SESSION_SECRET);
  return jsonOk({ token, user: { name: user.name, email: user.email, picture: user.picture || '' } }, origin);
}

let schemaOk = false;
async function ensureSchema(env) {
  if (schemaOk) return;
  try {
    const r = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('user_data') WHERE name = 'ver'").first();
    if (!r) await env.DB.prepare('ALTER TABLE user_data ADD COLUMN ver INTEGER NOT NULL DEFAULT 0').run();
    schemaOk = true;
  } catch (e) { /* a concurrent isolate may have added it */ schemaOk = true; }
}

async function handleSyncGet(request, env, origin) {
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureSchema(env);
  const row = await env.DB.prepare('SELECT chats_json, settings_json, updated_at, ver FROM user_data WHERE user_id = ?').bind(a.user.id).first();
  const ver = row ? Number(row.ver) || 0 : 0;
  const since = new URL(request.url).searchParams.get('since');
  if (since !== null && since !== '' && Number(since) === ver && row) return jsonOk({ unchanged: true, ver }, origin);
  let chats = {}, settings = {};
  try { chats = row && row.chats_json ? JSON.parse(row.chats_json) : {}; } catch { chats = {}; }
  try { settings = row && row.settings_json ? JSON.parse(row.settings_json) : {}; } catch { settings = {}; }
  return jsonOk({ chats, settings, updated_at: row ? row.updated_at : null, ver }, origin);
}

async function handleSyncPut(request, env, origin) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (rateHit('sync:' + ip, 120)) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > SYNC_MAX_BODY) return jsonError(413, 'البيانات كبيرة جداً', origin, 'request_too_large');
  let body;
  try { body = await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
  if (!body || typeof body !== 'object') return jsonError(400, 'Invalid body', origin, 'invalid_request_error');
  await ensureSchema(env);
  const chats = body.chats && typeof body.chats === 'object' ? body.chats : {};
  const settings = body.settings && typeof body.settings === 'object' ? body.settings : {};
  const chatsJson = JSON.stringify(chats);
  const settingsJson = JSON.stringify(settings);
  if (chatsJson.length > SYNC_MAX_BODY || settingsJson.length > 256 * 1024) return jsonError(413, 'البيانات كبيرة جداً', origin, 'request_too_large');
  const hasBase = body.base !== undefined && body.base !== null;
  const base = Number(body.base) || 0;
  // Patch mode: the client sends only the conversations and settings that changed.
  // Same compare-and-set, same single row, but the body is the delta instead of the
  // whole account, which is what made every message upload the full snapshot.
  if (hasBase && body.patch === true) {
    const row0 = await env.DB.prepare('SELECT chats_json, settings_json, ver FROM user_data WHERE user_id = ?').bind(a.user.id).first();
    const curVer = row0 ? Number(row0.ver) : 0;
    if (!row0) {
      await env.DB.prepare(`INSERT INTO user_data (user_id, chats_json, settings_json, updated_at, ver) VALUES (?, '{}', '{}', datetime('now'), 1)`).bind(a.user.id).run();
    } else if (curVer !== base) {
      let c = {}, st = {};
      try { c = JSON.parse(row0.chats_json || '{}'); } catch {}
      try { st = JSON.parse(row0.settings_json || '{}'); } catch {}
      return new Response(JSON.stringify({ conflict: true, chats: c, settings: st, ver: curVer }), { status: 409, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) } });
    }
    const row1 = await env.DB.prepare('SELECT chats_json, settings_json, ver FROM user_data WHERE user_id = ?').bind(a.user.id).first();
    let cc = {}, ss = {};
    try { cc = JSON.parse((row1 && row1.chats_json) || '{}'); } catch {}
    try { ss = JSON.parse((row1 && row1.settings_json) || '{}'); } catch {}
    for (const k of Object.keys(chats)) cc[k] = chats[k];
    for (const k of (Array.isArray(body.del) ? body.del : [])) delete cc[k];
    for (const k of Object.keys(settings)) ss[k] = settings[k];
    const nChats = JSON.stringify(cc), nSets = JSON.stringify(ss);
    if (nChats.length > SYNC_MAX_BODY || nSets.length > 256 * 1024) return jsonError(413, 'البيانات كبيرة جداً', origin, 'request_too_large');
    const w = await env.DB.prepare(`UPDATE user_data SET chats_json=?, settings_json=?, updated_at=datetime('now'), ver=ver+1 WHERE user_id=? AND ver=?`).bind(nChats, nSets, a.user.id, base).run();
    const changed = w && w.meta ? Number(w.meta.changes) : 0;
    if (!changed) return new Response(JSON.stringify({ conflict: true, chats: cc, settings: ss, ver: base }), { status: 409, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) } });
    const r2 = await env.DB.prepare('SELECT ver FROM user_data WHERE user_id = ?').bind(a.user.id).first();
    return jsonOk({ ok: true, ver: r2 ? Number(r2.ver) : base + 1, patch: true }, origin);
  }
  if (!hasBase) {
    // legacy client: unconditional write
    await env.DB.prepare(
      `INSERT INTO user_data (user_id, chats_json, settings_json, updated_at, ver)
       VALUES (?, ?, ?, datetime('now'), 1)
       ON CONFLICT(user_id) DO UPDATE SET chats_json=excluded.chats_json, settings_json=excluded.settings_json, updated_at=datetime('now'), ver=user_data.ver+1`
    ).bind(a.user.id, chatsJson, settingsJson).run();
    const r = await env.DB.prepare('SELECT ver FROM user_data WHERE user_id = ?').bind(a.user.id).first();
    return jsonOk({ ok: true, ver: r ? Number(r.ver) : 1 }, origin);
  }
  // compare-and-set: only write if nobody else wrote since the version the client merged against
  let res;
  if (base === 0) {
    res = await env.DB.prepare(
      `INSERT INTO user_data (user_id, chats_json, settings_json, updated_at, ver) VALUES (?, ?, ?, datetime('now'), 1)
       ON CONFLICT(user_id) DO UPDATE SET chats_json=excluded.chats_json, settings_json=excluded.settings_json, updated_at=datetime('now'), ver=user_data.ver+1
       WHERE user_data.ver = 0`
    ).bind(a.user.id, chatsJson, settingsJson).run();
  } else {
    res = await env.DB.prepare(
      `UPDATE user_data SET chats_json=?, settings_json=?, updated_at=datetime('now'), ver=ver+1 WHERE user_id=? AND ver=?`
    ).bind(chatsJson, settingsJson, a.user.id, base).run();
  }
  const changes = res && res.meta ? Number(res.meta.changes) : 0;
  if (!changes) {
    const row = await env.DB.prepare('SELECT chats_json, settings_json, ver FROM user_data WHERE user_id = ?').bind(a.user.id).first();
    let c = {}, st = {};
    try { c = JSON.parse((row && row.chats_json) || '{}'); } catch {}
    try { st = JSON.parse((row && row.settings_json) || '{}'); } catch {}
    return new Response(JSON.stringify({ conflict: true, chats: c, settings: st, ver: row ? Number(row.ver) : 0 }), { status: 409, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) } });
  }
  const r = await env.DB.prepare('SELECT ver FROM user_data WHERE user_id = ?').bind(a.user.id).first();
  return jsonOk({ ok: true, ver: r ? Number(r.ver) : base + 1 }, origin);
}

// Kill every session of this account, including any token someone else may hold.
async function handleLogoutAll(request, env, origin) {
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureSessEpoch(env);
  await env.DB.prepare('UPDATE users SET sess_epoch = ? WHERE id = ?').bind(Date.now(), a.user.id).run();
  return jsonOk({ ok: true, at: Date.now() }, origin);
}

async function handleAccountDelete(request, env, origin) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (rateHit('del:' + ip, 10)) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureMemSchema(env);
  // optional tables are created lazily elsewhere; a missing one must not block deletion
  for (const t of ['connections', 'pending_actions', 'actions_log', 'reminders', 'usage_daily', 'bot_links', 'payment_requests', 'subscriptions', 'email_outbox', 'security_blocks', 'payment_submit_blocks', 'admin_logins']) {
    try { await env.DB.prepare('DELETE FROM ' + t + ' WHERE user_id = ?').bind(a.user.id).run(); } catch (e) { /* table may not exist yet */ }
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM user_data WHERE user_id = ?').bind(a.user.id),
    env.DB.prepare('DELETE FROM user_memory WHERE user_id = ?').bind(a.user.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(a.user.id),
  ]);
  return jsonOk({ ok: true }, origin);
}


const PERSONAL_RE = /(اسمي|أنا |انا |عندي|عمري|ساكن|بسكن|عايش|بشتغل|شغلي|وظيفتي|بدرس|دراستي|جامعتي|بحب|بكره|مش بحب|بفضل|هوايت|مهتم|اهتمام|بتعلم|بذاكر|مشروعي|عايز أبقى|نفسي|اسم |my name|i am |i'm |i work|i live|i like|i love|i study)/i;
async function extractMemory(env, uid, userText) {
  const text = String(userText || '').slice(0, 800);
  if (text.length < 12 || !PERSONAL_RE.test(text)) return 0;
  const emMsgs = [
    { role: 'system', content: 'أنت تستخرج معلومات شخصية دائمة من رسالة مستخدم لتتذكرها لاحقاً (الاسم، العمر، المدينة، الشغل أو الدراسة، الاهتمامات والتفضيلات، مشاريعه، أهدافه). اكتب كل معلومة في سطر واحد بالعربية بصيغة "المستخدم ..." وبأقصى 15 كلمة. لا تستخرج أسئلة ولا معلومات عامة ولا أشياء مؤقتة ولا بيانات حساسة (كلمات سر، أرقام بطاقات، أرقام هاتف، صحة). إن لم توجد معلومة شخصية دائمة اكتب فقط: لا شيء' },
    { role: 'user', content: text },
  ];
  let out = '';
  try { const g = await anyChat(env, emMsgs, 120, false, false); out = String((g && g.response) || ''); } catch {}
  // no Workers AI fallback here: text would spend the image budget
  if (!out) return 0;
  if (/لا شيء/.test(out) && out.length < 20) return 0;
  const facts = out.split('\n').map(cleanFact).filter((l) => l.startsWith('المستخدم') && l.length <= MEM_MAX_LEN && !/\d{9,}|password|كلمة (السر|المرور)/i.test(l)).slice(0, 4);
  return facts.length ? memAdd(env, uid, facts, 'auto') : 0;
}
// Max entitlement for a request, or null. Used by the Max-only feature gates.
async function maxEnt(request, env) {
  try {
    const guid = await authOptional(request, env);
    if (!guid) return null;
    return await entitlement(env, guid);
  } catch (e) { return null; }
}

async function authOptional(request, env) {
  try {
    if (!env.DB || !env.SESSION_SECRET) return null;
    const m = (request.headers.get('Authorization') || '').match(/^Bearer (.+)$/);
    if (!m) return null;
    const payload = await verifySession(m[1], env.SESSION_SECRET);
    if (!payload) return null;
    await ensureAdminSchema(env);
    const u = await env.DB.prepare('SELECT id, disabled FROM users WHERE id = ?').bind(payload.uid).first();
    return u && !u.disabled ? u.id : null;
  } catch { return null; }
}
async function handleMemory(request, env, origin, path) {
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  const uid = a.user.id;
  const m = request.method;
  const q0 = String(new URL(request.url).searchParams.get('q') || '').trim();
  if (m === 'GET' && path === '/memory') {
    const facts = q0 ? await memSearch(env, uid, q0, 20) : await memList(env, uid);
    return jsonOk({ facts, max: MEM_MAX_FACTS, query: q0 || null }, origin);
  }
  if (m === 'GET' && path === '/memory/search') {
    if (!q0) return jsonError(400, 'q is required', origin, 'invalid_request_error');
    return jsonOk({ facts: await memSearch(env, uid, q0, 20) }, origin);
  }
  if (m === 'POST' && path === '/memory') {
    let b; try { b = await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
    const f = cleanFact(b && b.fact);
    if (f.length < 4) return jsonError(400, 'fact is required', origin, 'invalid_request_error');
    const n = await memAdd(env, uid, [f], 'manual', b.kind, b.tags);
    if (!n) return jsonError(409, 'المعلومة موجودة أو الذاكرة ممتلئة (الحد ' + MEM_MAX_FACTS + ')', origin, 'invalid_request_error');
    return jsonOk({ ok: true, facts: await memList(env, uid) }, origin);
  }
  if (m === 'POST' && path === '/memory/pin') {
    let b; try { b = await request.json(); } catch { b = {}; }
    await memPin(env, uid, b.id, !!b.pinned);
    return jsonOk({ ok: true, facts: await memList(env, uid) }, origin);
  }
  if (m === 'POST' && path === '/memory/clear') {
    await ensureMemSchema(env);
    await env.DB.prepare('DELETE FROM user_memory WHERE user_id = ?').bind(uid).run();
    return jsonOk({ ok: true, facts: [] }, origin);
  }
  if (m === 'POST' && path.startsWith('/memory/delete/')) {
    const r = await memDelete(env, uid, decodeURIComponent(path.slice('/memory/delete/'.length)));
    return jsonOk({ ok: r.deleted, facts: await memList(env, uid) }, origin);
  }
  return jsonError(404, 'Not found', origin, 'invalid_request_error');
}

// ── Image generation ──────────────────────────────────────────────
const IMG_SIZES = {
  '1:1': [1024, 1024], '16:9': [1344, 768], '9:16': [768, 1344], '4:3': [1152, 864], '3:4': [864, 1152],
};
const IMG_STEPS = 4; // schnell at 4 steps: ~57.6 neurons per 1024x1024 image
const IMG_PRO = '@cf/black-forest-labs/flux-2-klein-9b';
const IMG_MID = '@cf/black-forest-labs/flux-2-klein-4b';
const IMG_QUALITY = ', professional photography quality, sharp focus, rich detail, natural color grading, balanced composition';
const ENHANCE_SYS = `You are an expert prompt engineer for FLUX and Stable Diffusion image models. The user request may be in Egyptian Arabic or English. Rewrite it as a professional English image prompt and a negative prompt.
Rules:
- Keep the user's intent and every concrete detail exactly. Do NOT invent subjects, clothing, accessories, props, landmarks, people, brands, text or captions the user did not ask for. Only add craft: style, lighting, lens, composition, palette, mood, quality cues.
- Build the prompt as a flowing description (45 to 90 words): subject and action first, then setting, style or medium, lighting, camera and lens (for photos: focal length, aperture, depth of field), composition and framing, color palette, mood, quality cues.
- Pick the style that fits the request: photoreal portrait, product photography, cinematic wide scene, illustration, 3D render, etc. If the user names a style, use it.
- Egyptian places, clothing, food and culture must be described accurately and respectfully.
- Negative prompt: short comma list of defects to avoid (blurry, low quality, deformed hands, extra fingers, watermark, text, logo, oversaturated, plastic skin, cropped).
Return ONLY JSON: {"prompt":"...","negative":"..."}`;

function parseEnhanced(t) {
  t = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const p = String(j.prompt || '').replace(/\s+/g, ' ').trim();
    if (p.length > 25 && !/[\u0600-\u06FF]/.test(p)) return { prompt: p.slice(0, 900), negative: String(j.negative || '').slice(0, 300) };
  } catch (e) { /* ignore */ }
  return null;
}

async function enhancePrompt(env, prompt) {
  const msgs = [{ role: 'system', content: ENHANCE_SYS }, { role: 'user', content: prompt }];
  if (env.GROQ_API_KEY) {
    try {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GROQ_API_KEY },
        body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: msgs, max_tokens: 700, reasoning_effort: 'low', temperature: 0.6 }),
        signal: AbortSignal.timeout(9000),
      });
      if (r.ok) { const j = await r.json(); const e = parseEnhanced(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content); if (e) return e; }
    } catch (e) { /* next */ }
  }
  if (env.GEMINI_API_KEY) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: ENHANCE_SYS }] }, contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.6, maxOutputTokens: 600 } }),
        signal: AbortSignal.timeout(9000),
      });
      if (r.ok) { const j = await r.json(); const e = parseEnhanced(j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts.map(p => p.text || '').join('')); if (e) return e; }
    } catch (e) { /* next */ }
  }
  try { const g = await groqChat(env, msgs, 400, false, false); const e = g && parseEnhanced(g.response); if (e) return e; } catch (e) { /* next */ }
  // no Workers AI here either: prompt polishing must not spend image neurons
  return { prompt, negative: '' };
}

// ── Hugging Face Spaces (free ZeroGPU, FLUX.1-dev / schnell / SD3.5-large) ──
const HF_SPACES = {
  dev: { host: 'black-forest-labs-flux-1-dev.hf.space', label: 'FLUX.1-dev', args: (p, n, w, h, seed) => [p, seed, false, w, h, 3.5, 28] },
  schnell: { host: 'black-forest-labs-flux-1-schnell.hf.space', label: 'FLUX.1-schnell', args: (p, n, w, h, seed) => [p, seed, false, w, h, 4] },
  sd35: { host: 'stabilityai-stable-diffusion-3-5-large.hf.space', label: 'SD3.5-large', args: (p, n, w, h, seed) => [p, n || '', seed, false, w, h, 4.5, 30] },
};
async function hfSpaceImage(env, key, prompt, negative, w, h, dbg) {
  if (!env.HF_TOKEN) { if (dbg) dbg.push('hf:no-token'); return null; }
  const sp = HF_SPACES[key];
  const seed = Math.floor(Math.random() * 2147483000);
  const auth = { Authorization: 'Bearer ' + env.HF_TOKEN };
  try {
    const r = await fetch('https://' + sp.host + '/gradio_api/call/infer', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ data: sp.args(prompt, negative, w, h, seed) }), signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) { if (dbg) dbg.push('hf-' + key + ':' + r.status); return null; }
    const { event_id } = await r.json();
    const s = await fetch('https://' + sp.host + '/gradio_api/call/infer/' + event_id, { headers: auth, signal: AbortSignal.timeout(75000) });
    if (!s.ok) { if (dbg) dbg.push('hf-' + key + ':sse' + s.status); return null; }
    const txt = await s.text();
    const parts = txt.split(/\n\n/);
    let url = null, err = false;
    for (const part of parts) {
      const ev = (part.match(/^event: (\w+)/m) || [])[1];
      const data = (part.match(/^data: (.*)$/m) || [])[1];
      if (ev === 'error') err = true;
      if (ev === 'complete' && data) { try { const d = JSON.parse(data); const f = d && d[0]; url = f && (f.url || (f.path && 'https://' + sp.host + '/gradio_api/file=' + f.path)); } catch (e) { /* */ } }
    }
    if (!url) { if (dbg) dbg.push('hf-' + key + (err ? ':err' : ':nourl')); return null; }
    const ir = await fetch(url, { headers: auth, signal: AbortSignal.timeout(30000) });
    if (!ir.ok) { if (dbg) dbg.push('hf-' + key + ':file' + ir.status); return null; }
    const buf = new Uint8Array(await ir.arrayBuffer());
    if (buf.length < 5000) { if (dbg) dbg.push('hf-' + key + ':small'); return null; }
    return { img: bytesToB64(buf), model: sp.label };
  } catch (e) { if (dbg) dbg.push('hf-' + key + ':exc'); return null; }
}

async function runFlux2(env, model, prompt, w, h) {
  const form = new FormData();
  form.append('prompt', prompt);
  form.append('width', String(w));
  form.append('height', String(h));
  const req = new Request('http://localhost/', { method: 'POST', body: form });
  const out = await env.AI.run(model, { multipart: { body: req.body, contentType: req.headers.get('content-type') } });
  return out && out.image;
}

// ── Free external image fallbacks (used when the Cloudflare daily quota is out) ──
const GEM_IMG_MODELS = ['gemini-3.1-flash-image-preview', 'gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image-preview', 'gemini-2.0-flash-preview-image-generation'];
async function geminiImage(env, prompt, ratio, dbg) {
  if (!env.GEMINI_API_KEY) { if (dbg) dbg.push('gemini:no-key'); return null; }
  for (const model of GEM_IMG_MODELS) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Generate one image: ' + prompt }] }],
          generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ratio } },
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (!r.ok) {
        if (dbg) {
          let em = '';
          try { const ej = await r.clone().json(); em = String(ej && ej.error && ej.error.message || '').slice(0, 140); } catch (e) {}
          dbg.push(model.split('/').pop() + ':' + r.status + (em ? ':' + em.replace(/[;\r\n]/g, ' ') : ''));
        }
        continue;
      }
      const j = await r.json();
      const parts = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
      if (!parts) { if (dbg) dbg.push(model.split('/').pop() + ':no-parts'); continue; }
      for (const p of parts) {
        const d = p && (p.inlineData || p.inline_data);
        if (d && d.data) return { img: d.data, mime: d.mimeType || d.mime_type || 'image/png', model };
      }
      if (dbg) dbg.push(model.split('/').pop() + ':no-image');
    } catch (e) { if (dbg) dbg.push(model.split('/').pop() + ':err'); }
  }
  return null;
}

function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(s);
}

async function pollinationsImage(prompt, w, h, dbg) {
  try {
    const u = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt.slice(0, 500)) +
      '?width=' + w + '&height=' + h + '&model=flux&nologo=true&safe=true&seed=' + Math.floor(Math.random() * 1e6);
    const r = await fetch(u, { signal: AbortSignal.timeout(60000), headers: { 'User-Agent': 'modrek-ai' } });
    if (!r.ok) { if (dbg) dbg.push('poll:' + r.status); return null; }
    const mime = r.headers.get('content-type') || '';
    if (!mime.startsWith('image/')) { if (dbg) dbg.push('poll:' + mime.split(';')[0]); return null; }
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length < 3000) { if (dbg) dbg.push('poll:small'); return null; }
    return { img: bytesToB64(buf), mime, model: 'pollinations-flux' };
  } catch (e) { if (dbg) dbg.push('poll:err'); return null; }
}

function sniffImgMime(b64) {
  if (b64.startsWith('iVBOR')) return 'image/png';
  if (b64.startsWith('UklG')) return 'image/webp';
  return 'image/jpeg';
}

const IMG_DAILY_CAP = 0; // 0 = no per-user cap; only real provider capacity limits. Counting continues.
const IMG_RESET_TXT = 'هيرجع تلقائياً خلال اليوم'; // measured: CF allocation did not reset at 02:00 Cairo and the Gemini image quota resets at midnight PT, so no fixed hour is honest
function imgLimitResponse(origin, msg) {
  return new Response(JSON.stringify({ type: 'error', error: { type: 'daily_limit_error', message: msg } }), { status: 429, headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
}

async function handleImage(env, prompt, ib, origin, capId) {
  const dbg = [];
  const dayKey = 'imgcap:' + new Date().toISOString().slice(0, 10) + ':' + capId;
  let used0 = 0;
  try { used0 = parseInt(await storeGet(env, dayKey) || '0', 10) || 0; } catch (e) { /* ignore */ }
  if (IMG_DAILY_CAP > 0 && used0 >= IMG_DAILY_CAP) return imgLimitResponse(origin, 'وصلت للحد اليومي لتوليد الصور (' + IMG_DAILY_CAP + ' صور). ' + IMG_RESET_TXT + '.');
  const ratio = IMG_SIZES[ib.ratio] ? ib.ratio : '1:1';
  const [w, h] = IMG_SIZES[ratio];
  const pro = ['pro', 'ultra', 'high', 'best'].includes(String(ib.quality || '').toLowerCase());
  let finalPrompt = prompt, negative = '';
  if (/[\u0600-\u06FF]/.test(prompt) || ib.enhance !== false) {
    const e = await enhancePrompt(env, prompt);
    finalPrompt = e.prompt; negative = e.negative || '';
  }
  let img = null, used = '', lastErr = null;
  const tryHf = async (key) => {
    for (let i = 0; i < 2 && !img; i++) {
      const g = await hfSpaceImage(env, key, finalPrompt, negative, w, h, dbg);
      if (g) { img = g.img; used = g.model; }
    }
  };
  // Free chain, quality first: HF FLUX.1-dev, CF FLUX.2 klein-9b, klein-4b, FLUX.1 schnell (HF, then CF), Gemini image.
  // (Pollinations was dropped: lower quality and a forced watermark.)
  const tryCf = async (m) => {
    if (img) return;
    try {
      const o = m === IMAGE_MODEL ? await env.AI.run(m, { prompt: finalPrompt.slice(0, 1000), steps: IMG_STEPS }) : { image: await runFlux2(env, m, finalPrompt + IMG_QUALITY, w, h) };
      if (o && o.image) { img = o.image; used = m; }
    } catch (e) {
      lastErr = e; dbg.push('cf:' + (((e && e.message) || '').slice(0, 40).replace(/[;\r\n]/g, ' ')));
      if (/NSFW|flag|safety|moderat|filtered/i.test((e && e.message) || '')) throw new Error('SAFETY');
    }
  };
  try {
    // Cost first: schnell is about 57 neurons an image, klein-9b about 1,364 of the 10,000 daily budget.
    // klein-9b only when the caller explicitly asked for pro / high quality.
    if (pro) {
      await tryCf(IMG_PRO); await tryCf(IMG_MID); await tryCf(IMAGE_MODEL);
      if (!img) await tryHf('dev');
    } else {
      await tryCf(IMAGE_MODEL); await tryCf(IMG_MID);
      if (!img) await tryHf('schnell');
    }
  } catch (e) {
    if (e && e.message === 'SAFETY') return jsonError(400, 'تعذّر توليد هذا الوصف — جرّب صياغة أخرى', origin, 'invalid_request_error');
  }
  if (!img) { const g = await geminiImage(env, finalPrompt + IMG_QUALITY, ratio, dbg); if (g) { img = g.img; used = g.model; } }
  if (!img) {
    const dh = { 'X-Img-Debug': dbg.join(';').slice(0, 200) };
    const quotaOut = /4006|used up|daily|quota|limit|:429/i.test(dbg.join(';')) || (lastErr && /limit|quota|exceed|allocation|neurons/i.test(lastErr.message || ''));
    if (quotaOut) return imgLimitResponse(origin, 'السعة المجانية لتوليد الصور خلصت النهاردة لكل المستخدمين. ' + IMG_RESET_TXT + '. الشات شغال عادي.');
    return new Response(JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'مولّد الصور مشغول دلوقتي — جرّب تاني كمان شوية' } }), { status: 503, headers: { 'Content-Type': 'application/json', ...dh, ...corsHeaders(origin) } });
  }
  try {
    await storePut(env, dayKey, String(used0 + 1), { expirationTtl: 172800 });
    const gk = 'imgtotal:' + new Date().toISOString().slice(0, 10) + ':' + String(used).split('/').pop();
    await storePut(env, gk, String((parseInt(await storeGet(env, gk) || '0', 10) || 0) + 1), { expirationTtl: 172800 });
  } catch (e) { /* ignore */ }
  return new Response(JSON.stringify({ image: img, mime: sniffImgMime(img), model: 'Modrek Image', width: w, height: h, prompt: finalPrompt }), {
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

// ── Speech to text (Whisper) ──────────────────────────────────────
// Silence does not come back empty from these models: they invent subtitle credits, a timestamp or the prompt
// hint. One filter for every provider, so a 1-second note that is really silent cannot become a fake question.
function cleanStt(text) {
  const t = String(text == null ? '' : text).trim();
  if (!t) return '';
  if (/^[\[(]?\d{1,2}:\d{2}(:\d{2})?[\])]?$/.test(t)) return ''; // "00:00"
  if (/اشترك|ترجمة|نانسي|subtitles|thanks for watching|amara\.org/i.test(t) && t.length < 60) return '';
  const bare = t.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[\s.!،؟]+$/g, '').trim().toLowerCase();
  if (bare.length < 20 && /^(مدرك|modrek|شكرا|شكرًا|thanks|thank ?you)$/.test(bare)) return '';
  if (!/[A-Za-z\u0600-\u06FF]/.test(t)) return ''; // digits or punctuation only: no speech in it
  return t;
}

async function groqStt(env, audio, lang) {
  if (!env.GROQ_API_KEY) return null;
  try {
    const mime = audio.startsWith('T2dn') ? 'audio/ogg' : audio.startsWith('UklG') ? 'audio/wav' : audio.startsWith('GkXf') ? 'audio/webm' : audio.startsWith('AAAA') ? 'audio/mp4' : 'audio/webm';
    const ext = mime.split('/')[1];
    const bin = Uint8Array.from(atob(audio.replace(/^data:[^,]*,/, '')), (c) => c.charCodeAt(0));
    const fd = new FormData();
    fd.append('file', new Blob([bin], { type: mime }), 'a.' + ext);
    fd.append('model', 'whisper-large-v3-turbo');
    fd.append('language', lang);
    fd.append('temperature', '0');
    fd.append('prompt', lang === 'ar' ? 'محادثة صوتية بالعامية المصرية مع مساعد ذكي اسمه مُدرِك.' : 'A casual voice conversation with an AI assistant.');
    const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + env.GROQ_API_KEY }, body: fd, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
    const j = await r.json();
    return cleanStt(String((j && j.text) || ''));
  } catch { return null; }
}
async function geminiStt(env, audio, lang) {
  if (!env.GEMINI_API_KEY) return null;
  const mime = audio.startsWith('T2dn') ? 'audio/ogg' : audio.startsWith('UklG') ? 'audio/wav' : audio.startsWith('GkXf') ? 'audio/webm' : audio.startsWith('AAAA') ? 'audio/mp4' : 'audio/webm';
  for (const model of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ inline_data: { mime_type: mime, data: audio } }, { text: (lang === 'ar' ? 'Transcribe this Egyptian Arabic speech exactly. ' : 'Transcribe this speech exactly. ') + 'Output only the transcript. If there is no clear speech, output nothing.' }] }],
          generationConfig: { temperature: 0 },
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) continue;
      const j = await r.json();
      const t = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].text;
      return cleanStt(t);
    } catch {}
  }
  return null;
}

async function handleTranscribe(request, env, origin, preBody) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (rateHit('stt:' + ip, 40)) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > 6 * 1024 * 1024) return jsonError(413, 'التسجيل كبير جداً', origin, 'request_too_large');
  let b = preBody;
  if (!b) { try { b = await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); } }
  const audio = String((b && b.audio) || '');
  if (audio.length < 200) return jsonError(400, 'audio is required', origin, 'invalid_request_error');
  const lang = b.lang === 'en' ? 'en' : 'ar';
  // A 1-3 second note is the case that used to come back empty: VAD drops short speech, so short clips skip it
  // and go to the next provider when the first one hears nothing.
  const short = b.short === true || (Number(b.duration) > 0 && Number(b.duration) <= 3);
  const tried = [];
  const gRaw = await groqStt(env, audio, lang);
  const g = cleanStt(gRaw);
  tried.push({ p: 'groq', answered: gRaw !== null, chars: g.length });
  if (g) return jsonOk({ text: g, provider: 'groq' }, origin);
  let w = null, werr = null;
  try {
    const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', {
      audio,
      language: lang,
      initial_prompt: lang === 'ar' ? 'محادثة صوتية بالعامية المصرية مع مساعد ذكي اسمه مُدرِك.' : 'A casual voice conversation with an AI assistant.',
      vad_filter: !short,
    });
    w = cleanStt((r && r.text) || '');
    if (w) return jsonOk({ text: w, provider: 'workers-ai' }, origin);
  } catch (e) { werr = e; }
  tried.push({ p: 'workers-ai', answered: !werr, chars: String(w || '').length, err: werr ? String((werr && werr.message) || werr).slice(0, 120) : null });
  // Third door: Gemini reads audio too, and it is the one that still works when the whisper quotas are gone.
  const gmRaw = await geminiStt(env, audio, lang);
  const gm = cleanStt(gmRaw);
  tried.push({ p: 'gemini', answered: gmRaw !== null, chars: gm.length });
  if (gm) return jsonOk({ text: gm, provider: 'gemini' }, origin);
  const quota = /limit|quota|exceed|usage|allocation|neurons/i.test((werr && werr.message) || '');
  // Every provider that answered said "no speech" -> the note really is silent. Anything else is a provider failure.
  const heard = tried.some((t) => t.answered);
  const reason = heard ? 'silent' : 'providers_failed';
  try { console.log(JSON.stringify({ mz_stt: { short, lang, bytes: audio.length, reason, quota: !!quota, tried } })); } catch (e) {}
  if (quota && !heard) return jsonError(429, 'خلص الحد اليومي المجاني للتحويل الصوتي — بيتجدد الساعة 00:00 UTC', origin, 'daily_limit_error');
  if (!heard) return jsonError(503, 'تعذّر التعرف على الصوت', origin, 'api_error');
  return jsonOk({ text: '', reason: 'silent' }, origin);
}

// The Telegram bot has no user session. It proves itself with the shared bot secret instead: an HMAC over
// the timestamp and a digest of the exact body it sent, valid for five minutes.
async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function botCallOk(request, env, rawBody) {
  try {
    const secret = String(env.BOT_SECRET || '');
    if (!secret) return false;
    const m = String(request.headers.get('x-mz-bot') || '').match(/^(\d{9,12})\.([0-9a-f]{64})$/);
    if (!m) return false;
    const ts = Number(m[1]);
    if (!Number.isFinite(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > 300) return false;
    const want = await hmacHex(secret, m[1] + '.' + await sha256Hex(rawBody));
    return want === m[2];
  } catch (e) { return false; }
}

// ── Signed bot calls: the owner's own access, no account and no subscription ──
// Same HMAC and five-minute window as the transcription call. The caps exist so a loop or a bad prompt
// cannot drain a free provider's quota; a tripped cap answers with the reason instead of failing quietly.
const BOT_CAP_MIN = Number(0) || 40;
const BOT_CAP_DAY = Number(0) || 800;
const botDayCount = new Map(); // per-isolate mirror of the D1 day counter, so the common path stays cheap

async function botCapTrip(env, origin) {
  const capMin = Number(env.BOT_CAP_MIN || BOT_CAP_MIN) || BOT_CAP_MIN;
  const capDay = Number(env.BOT_CAP_DAY || BOT_CAP_DAY) || BOT_CAP_DAY;
  const now = Date.now();
  let b = rateBuckets.get('botcap:min');
  if (!b || now - b.start > 60000) { b = { start: now, count: 0 }; rateBuckets.set('botcap:min', b); }
  if (++b.count > capMin) {
    console.log(JSON.stringify({ mz_bot_cap: { window: 'minute', max: capMin, source: 'isolate' } }));
    return jsonError(429, 'البوت وصل لحد الطلبات في الدقيقة — استنى شوية وجرّب تاني.', origin, 'bot_cap');
  }
  // Isolates come and go, so D1 holds the real counters: one key per minute, one per day.
  try {
    const minuteKey = 'bot:m:' + Math.floor(now / 60000);
    if (!(await takeFree(env, minuteKey, capMin))) {
      console.log(JSON.stringify({ mz_bot_cap: { window: 'minute', max: capMin, source: 'd1' } }));
      return jsonError(429, 'البوت وصل لحد الطلبات في الدقيقة — استنى شوية وجرّب تاني.', origin, 'bot_cap');
    }
    if (!(await takeFree(env, 'bot:d', capDay))) {
      console.log(JSON.stringify({ mz_bot_cap: { window: 'day', max: capDay, source: 'd1' } }));
      return jsonError(429, 'البوت وصل لحد طلبات النهاردة — هيرجع بكرة.', origin, 'bot_cap');
    }
  } catch (e) { /* D1 unavailable: the in-isolate guard above still applies */ }
  return null;
}

// Paid-feature gate: the signed bot passes, everyone else needs the plan. Returns null when allowed.
async function gatePaid(request, env, origin, rawBody, msg) {
  let raw = rawBody;
  if (raw == null) { try { raw = await request.clone().text(); } catch (e) { raw = ''; } }
  if (raw && await botCallOk(request, env, raw)) {
    request.__bot = true;
    return await botCapTrip(env, origin);
  }
  if (!hasPro(await maxEnt(request, env))) return jsonError(402, msg || PRO_FEATURE_MSG, origin, 'pro_locked');
  return null;
}

// ── Agent mode (executive model with connected accounts) ──
const AGENT_RE = /(طقس|الجو |weather|ويكيبيديا|wikipedia|حوّل|حول لي|تحويل عملة|convert|إشعار|اشعار|notify|ntfy|بريد|ايميل|إيميل|جيميل|gmail|mail|رسالة|ميعاد|موعد|اجتماع|تقويم|calendar|درايف|drive|ملف|github|جيت|repo|issue|ابعت|ارسل|أرسل|اعمل لي|اعملي|دوّر في|لخص ايميل|اقرا ايميلي|اقرأ ايميلي|نضّف|رتب لي)/i;
// Providers that appear in the product UI or in people's requests but have no tools behind them.
const UNSUPPORTED_RE = /(نوشن|notion|سلاك|slack|دروب\s?بوكس|dropbox|سبوتيفاي|spotify|لينكد\s?إن|لينكدان|linkedin|فيسبوك|facebook|انستجرام|إنستجرام|instagram|تويتر|twitter|\bx\b\s*بوست|تليجرام|telegram)/i;
const SUPPORTED_LABEL = 'Gmail، Calendar، Drive، GitHub';
// Words that mean "do something on my own account", which needs a connected account.
const ACCOUNT_RE = /(بريد|ايميل|إيميل|جيميل|gmail|mail|موعد|اجتماع|تقويم|calendar|درايف|drive|ملف|github|جيت|repo|issue|لخص ايميل|اقرا ايميلي|اقرأ ايميلي)/i;
function agentSystem(cat, providers) {
  const list = cat.map((t) => `- ${t.name}(${Object.keys(t.params).join(', ')}): ${t.desc}`).join('\n');
  const gaps = blockedByScope(cat);
  const reauth = reauthProviders(providers);
  return '\n[وضع التنفيذ] عندك أدوات على حسابات المستخدم المربوطة:\n' + list +
    '\nلاستدعاء أداة اكتب سطراً واحداً فقط بصيغة JSON بدون أي كلام آخر: {"tool":"الاسم","args":{...}}. بعد النتيجة أجب المستخدم بالعامية المصرية باختصار. لو الطلب محتاج قدرة مش في القائمة (زي إنستجرام أو سلاك)، قول في سطر واحد إن ده مش مدعوم لسه، ومتألفش إنك عملته. لو الطلب عن حساب المستخدم نفسه (بريده، تقويمه، درايفه، جيتهوب) استخدم الأداة المناسبة فوراً بدل ما تطلب منه يلزق المحتوى. ' +
    'أدوات الإرسال والتعديل لا تُنفَّذ فوراً: تظهر للمستخدم بطاقة تأكيد، فقل له إنها تنتظر تأكيده. لا تخترع نتائج، ولا تستدعِ أداة غير مذكورة. استدعِ أداة واحدة في كل خطوة.' +
    (reauth.length ? '\n[إعادة ربط] الحسابات دي صلاحيتها انتهت: ' + reauth.join(', ') + '. لو المستخدم طلب أي إجراء عليها رد بالنص ده حرفياً: "' + REAUTH_MSG + '"' : '') +
    (gaps.length ? '\n[صلاحيات ناقصة] الأدوات دي موجودة بس حساب المستخدم مربوط بصلاحية قراءة فقط فمش متاحة الآن: ' + gaps.join(', ') + '. لو طلب المستخدم واحدة منها رد بالنص ده حرفياً من غير أي إضافة: "' + SCOPE_MSG + '" ومتذكرش أي قدرة تانية مش موجودة في القائمة فوق.' : '');
}
const REMINDER_RE = /فكرني|فكّرني|ذكرني|ذكّرني|تذكير|تذكّر|remind me|reminder/i;
function parseToolCall(t) {
  const m = String(t || '').match(/\{[\s\S]*"tool"[\s\S]*\}/);
  if (!m) return null;
  try { const j = JSON.parse(m[0]); return j && typeof j.tool === 'string' ? j : null; } catch { return null; }
}
async function llmOnce(env, msgs, maxTokens) {
  // Agent steps use the same gateways as chat. Workers AI text is off: those neurons are the image budget.
  for (let i = 0; i < 2; i++) {
    const g = await anyChat(env, msgs, maxTokens, false, false).catch(() => null);
    const v = g && g.response;
    if (v) return typeof v === 'string' ? v : JSON.stringify(v);
  }
  return '';
}
async function runAgent(env, uid, msgs, cat, channel, meta) {
  const work = msgs.map((m) => ({ ...m }));
  const sys = work.find((m) => m.role === 'system');
  const _rp = await listProviders(env, uid).catch(() => []);
  if (sys) sys.content += agentSystem(cat, _rp); else work.unshift({ role: 'system', content: agentSystem(cat, _rp) });
  const r = await agentLoop({
    llm: (w) => llmOnce(env, w, 1400),
    exec: (tool, args) => execTool(env, uid, tool, args, channel || 'site'),
    cat, msgs: work, maxSteps: 6,
  });
  // The caller needs to know what actually ran, not only what was said: a tool that already
  // booked something must not be booked a second time by a fallback.
  if (meta) { meta.trace = r.trace || []; meta.steps = r.steps; }
  return r.text;
}
// A reply that slipped into MSA gets rewritten once, in colloquial Egyptian, before anyone sees it.
// A rewrite is a second model pass over text the person is about to read, so it may change the
// dialect and nothing else. A rewrite that shortens the answer, adds foreign letters, repeats a
// word or leaves a bracket open is a damaged reply, and the original stands instead.
function rewriteDamaged(before, after) {
  const a = String(before || ''), b = String(after || '');
  if (!b || b.length < 10) return true;
  if (b.length < a.length * 0.72) return true;
  const latin = (x) => (String(x).match(/[A-Za-z]{3,}/g) || []).length;
  if (latin(b) > latin(a)) return true;
  if (/(^|\s)([\u0600-\u06FF]{2,})\s+\2(\s|$)/.test(b)) return true;
  for (const [o, c] of [['(', ')'], ['[', ']']]) {
    if ((b.split(o).length - 1) !== (b.split(c).length - 1)) return true;
  }
  return false;
}

async function colloquialFix(env, text) {
  const t0 = String(text || '');
  if (!t0 || !MSA_RE.test(t0)) return null;
  let out = '';
  try {
    out = await llmOnce(env, [
      { role: 'system', content: 'حوّل النص ده لعامية مصرية زي كلام الناس في إسكندرية: جمل قصيرة، من غير فصحى ولا أسلوب أخبار. حافظ على نفس المعنى وكل رقم زي ما هو، وحافظ على رسم كل كلمة زي ما هي لو مش محتاجة تتغير. ممنوع تضيف كلمة أو تشيل كلمة أو تكرر كلمة مرتين، وممنوع تخلط حروف من لغة تانية. رجّع النص بس.' },
      { role: 'user', content: t0 },
    ], 900);
  } catch (e) { out = ''; }
  const t = String(out || '').trim();
  if (rewriteDamaged(t0, t)) {
    console.log(JSON.stringify({ mz_msa_rewrite: { before: t0.length, after: t.length, kept: 'original' } }));
    return null;
  }
  console.log(JSON.stringify({ mz_msa_rewrite: { before: t0.length, after: t.length, kept: 'rewrite' } }));
  return t;
}

// A last read before the reply reaches him: one pass that fixes spelling and wrong words and nothing else.
// The four mistakes he reported were spelling, invented words, agreement and dialect, so a reviewer that is
// allowed to touch only those is the narrowest fix. A pass that changes the length by more than a sixth, adds
// Latin text, drops a number or trips the rewrite guard is thrown away and the original answer stands.
async function reviewArabic(env, text, opts) {
  const t0 = String(text || '').trim();
  // Out of scope is not the same as unavailable: a code answer, a link or a very short line is
  // deliberately not reviewed, and must not be held back for that. But when the cheap path has
  // already refused the line, a short one still gets read: "أثينا؟" is six characters and it is
  // not something he should receive unanswered.
  const must = !!(opts && opts.must);
  if ((!must && t0.length < 25) || t0.length > 4000) return { skipped: true };
  if (!ARABIC_RE.test(t0)) return { skipped: true };
  if (/```|https?:\/\//.test(t0)) return { skipped: true };
  // A preview-only switch, so the "reviewer cannot run" path can be tested on purpose. Never set on live.
  if (String(env.REVIEWER_OFF || '') === '1') return { unavailable: true };
  const ask = [
      { role: 'system', content: 'انت مراجع بتراجع رد بالعامية المصرية. بص على المعنى بس، ومتبصش للإملاء ولا الأرقام ولا الحروف اللاتينية (فيه فحص آلي بيتولى ده). المشاكل اللي تهمك أربعة بس: (١) كلمة أو تعبير مش موجود في الكلام المصري أو مالوش معنى (زي «لادرونج» أو «روّح للبلدية» أو اسم مكان مخترع)، (٢) كلمة غلط في مكانها أو جملة مش بتوصّل معنى، (٣) فصحى في مكان المفروض يكون عامية، (٤) الرد مش بيرد على السؤال اللي اتسأل أصلاً أو بيرد على حاجة تانية خالص، (٥) أي كلمة مش متأكد إنها موجودة في الكلام المصري تبقى غلط حتى لو شكلها معقول والجملة ماشية، ارفضها وقول هي أنهي كلمة. رجّع JSON بس بالشكل ده: {"ok":true,"text":"النص"} . لو فيه مشكلة من التلاتة، ok=false و text هو نفس النص بعد إصلاح المشكلة بس، بنفس المعنى والترتيب ومن غير ما تضيف أو تشيل معلومات.' },      { role: 'user', content: t0 },
    ];
  // The review gets its own pool so it never loses the race for quota to the answering lanes:
  // Groq first, Gemini only when Groq is dry. A slower clean answer is the point.
  // The reviewer gets its own free pool first, so it is not refused the minute the answering lane
  // has already spent. OpenRouter is only a third resort for answers, so it is the reviewer's lane.
  // Its own model on the same provider: the answering lane uses this smallest model last, so its
  // quota is the reviewer's and the answer cannot spend it.
  // The review has a deadline. Four lanes tried one after another with no ceiling is how a one-word
  // answer took ten seconds; a lane that has not answered by the deadline is not going to save it.
  const budgetMs = Math.max(1200, Number((opts && opts.budgetMs) || 9000));
  const deadline = Date.now() + budgetMs;
  const left = () => deadline - Date.now();
  const race = (p, capMs) => Promise.race([
    Promise.resolve(p).catch(() => null),
    new Promise((res) => setTimeout(() => res(null), Math.max(250, Math.min(capMs, left())))),
  ]);
  let out = '';
  if (left() > 300) { const d = await race(groqChat(env, ask, 900, false, false, REVIEW_GROQ_MODEL), Math.min(2500, left())); out = String((d && d.response) || ''); }
  if (!out.trim() && left() > 300) { const o = await race(orChat(env, ask, 900, false, false), Math.min(2500, left())); out = String((o && o.response) || ''); }
  if (!out.trim() && left() > 300) { const g = await race(groqChat(env, ask, 900, false, false), Math.min(2500, left())); out = String((g && g.response) || ''); }
  if (!out.trim() && left() > 300) { const l = await race(llmOnce(env, ask, 1600), Math.min(3500, left())); out = String(l || ''); }
  let j = null;
  try { const a = String(out || ''); const i = a.indexOf('{'), k = a.lastIndexOf('}'); if (i >= 0 && k > i) j = JSON.parse(a.slice(i, k + 1)); } catch (e) { j = null; }
  if (!j || typeof j.ok !== 'boolean') return { unavailable: true };
  const t = String(j.text || '').trim();
  if (!t) return { unavailable: true };
  if (t === t0) { console.log(JSON.stringify({ mz_review: { ok: j.ok, same: true, md: lastGem.model } })); return { ran: true, ok: j.ok !== false ? true : false, text: t0 }; }
  if (t.length > t0.length * 1.18) return { ran: true, ok: j.ok !== false, text: t0 };
  if (rewriteDamaged(t0, t)) return { ran: true, ok: j.ok !== false, text: t0 };
  const lastWord = (t0.match(/[\u0600-\u06FF]{2,}\s*$/) || [''])[0].trim();
  if (lastWord && !t.slice(-80).includes(lastWord)) return { ran: true, ok: j.ok !== false, text: t0 };
  const nums = (x) => (String(x).match(/[0-9\u0660-\u0669]+/g) || []).join(',');
  if (nums(t) !== nums(t0)) return { ran: true, ok: j.ok !== false, text: t0 };
  console.log(JSON.stringify({ mz_review: { ok: j.ok, before: t0.length, after: t.length, md: lastGem.model } }));
  if (j.ok === false) console.log(JSON.stringify({ mz_revwhy: { b: t0.slice(0, 800), a: t.slice(0, 800) } }));
  return { ran: true, ok: j.ok !== false, text: t };
}

// Code is code: a CSS value or a JS number never carries Arabic-Indic digits, or the page breaks.
// A number taken from a file the user attached is written back exactly as the file writes it: same
// digits, same separator. "45,000" stays "45,000" and "19555" stays "19555", whatever script the model
// reached for. A number the file does not contain is left alone (the gate decides what to do with it).
function docVerbatimNumbers(text, allowText) {
  const stripN = (x) => String(x || '').replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[,\u066c.\u066b%]/g, '');
  // A trailing full stop is punctuation, not part of the number: only a dot between digits belongs to it.
  const NUMTOK = /[0-9\u0660-\u0669](?:[0-9\u0660-\u0669,\u066c]|\.(?=[0-9]))*/g;
  const tokens = String(allowText || '').match(NUMTOK) || [];
  const byVal = new Map();
  for (const tok of tokens) { const k = stripN(tok); if (k.length >= 2 && !byVal.has(k)) byVal.set(k, tok); }
  if (!byVal.size) return String(text || '');
  return String(text || '').replace(NUMTOK, (m) => {
    const src = byVal.get(stripN(m));
    return src || m;
  });
}
function latinDigitsInCode(x) {
  return String(x || '').split(/(```[\s\S]*?(?:```|$))/).map((seg, i) => (i % 2 ? seg.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660)) : seg)).join('');
}

// Everything a machine can check, checked on every reply and costing no quota: Latin digits or letters
// in Arabic prose, Latin list numbers, an invented price, phone or street, a code fence in a chat answer
// to a page request, an unclosed fence, unbalanced brackets. This runs whether or not a model pass does.
const AR = /[\u0600-\u06FF]/;
const PAGE_ASK_RE = /(اعمل|أعمل|ابني|ابنِ|انشئ|أنشئ|انشاء|إنشاء|صمم|سوي|جهز|هات|تعمل|تعملي|تعمللي|ممكن تعمل)[^.!؟\n]{0,40}(صفحة|موقع|سايت|لاندنج|landing)/i;
const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => String.fromCharCode(0x660 + Number(d)));
const latDigits = (s) => String(s).replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660));

// The checks that need no model: they run on every Arabic reply, every time, and cannot be skipped.
// A reminder he stated in his own words, booked without a model in the loop: the time comes from
// cairoFromWords and the subject is his sentence with the reminder verb and the clock phrase removed.
async function bookReminderFromWords(env, uid, words) {
  const when = cairoFromWords(words);
  if (!when) return null;
  let body = String(words || '')
    .replace(/^(يا\s+)?(فكرني|فكّرني|ذكرني|ذكّرني|تذكير|تذكّر)\s*/i, '')
    .replace(/(بعد\s+بكرة|بكرة|بكره|النهاردة|النهارده|اليوم)?\s*الساعة\s*[\u0660-\u0669\d]{1,2}(?::[\u0660-\u0669\d]{1,2})?\s*(الصبح|صبح|بالليل|مساء|العصر|الظهر|بعد الضهر)?\s*/i, ' ')
    .replace(/\s+(بكرة|بكره|النهاردة|النهارده|اليوم)\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s،,.]+|[\s،,.]+$/g, '')
    .trim();
  if (!body || body.length < 2) body = String(words || '').trim().slice(0, 300);
  return addReminder(env, uid, body, when, 'once', 'site');
}

function lintArabic(text, question) {
  const q = String(question || '');
  let t = String(text || '');
  if (!AR.test(t)) return t;
  // A letter doubled inside a word is a typo, not Egyptian spelling, and a tatweel is not spelling at
  // all. The words where a double is correct are few, and they are kept.
  t = t.replace(/\u0640+/g, '');
  // One spelling for each Egyptian word that differs by a single letter, so a reply never mixes two
  // ways of writing the same word. A small table, not a model: الي->اللي، حاجه->حاجة، دا->ده.
  t = t.replace(/(?<![\u0621-\u064A])\u0627\u0644\u064A(?![\u0621-\u064A])/g, '\u0627\u0644\u0644\u064A');
  t = t.replace(/(?<![\u0621-\u064A])\u062D\u0627\u062C\u0647(?![\u0621-\u064A])/g, '\u062D\u0627\u062C\u0629');
  t = t.replace(/(?<![\u0621-\u064A])\u062F\u0627(?![\u0621-\u064A])/g, '\u062F\u0647');
  t = t.replace(/([\u0621-\u064A])\1+/g, (m, ch, off, all) => {
    // A doubled lam is never a typo: الله، اللي، الليلة. Collapsing it undid the spelling table above.
    if (ch === '\u0644') return m;
    const w = String(all).slice(Math.max(0, off - 2), off + 3);
    return /(الله|اللهم|لله)/.test(w) ? m : ch;
  });
  const code = /```[\s\S]*?(?:```|$)/g;
  // 1. inside a fence: Latin digits, and a fence that was never closed
  t = t.replace(code, (m) => m.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660)));
  if (((t.match(/```/g) || []).length) % 2) t = t.replace(/\s+$/, '') + '\n```';
  // 2. a page he asked for is not answered with code in the chat
  const looksLikeCode = /```/.test(t) || /\{[^}]{5,}\}/.test(t) || /\bpx\b|#[0-9a-fA-F]{3,6}\b|font-family\s*:/.test(t);
  if (PAGE_ASK_RE.test(q) && looksLikeCode) {
    const outside = t.replace(code, ' ').replace(/\s+/g, ' ').trim();
    const head = 'الصفحة بتتعمل من الموقع نفسه، مش كود في الشات.';
    t = head + '\n\nافتح الموقع واضغط «إنشاء صفحة»، وأنا أجهزهالك هناك باسم المحل وتفاصيله.';
  }
  // 3. prose only from here: code and links are held aside untouched
  const held = [];
  t = t.replace(/(```[\s\S]*?(?:```|$))|(https?:\/\/[^\s)]+)/g, (m) => { held.push(m); return String.fromCharCode(0xE000 + held.length - 1); });
  // a bare domain is a link too: never strip it
  t = t.replace(/\b[A-Za-z0-9][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)+\b/g, (m) => { held.push(m); return String.fromCharCode(0xE000 + held.length - 1); });
  // 4. list numbers and digits in prose are Arabic-Indic
  t = t.replace(/^(\s*)(\d{1,2})([.)])(\s)/gm, (m, a, n, p, s) => a + arDigits(n) + p + s);
  // 5. a price, a phone or a street he never gave is not invented
  // Invented numbers are a product-copy risk (a post, an ad, a page), not a maths answer: in a
  // calculation the computed numbers are the answer and must never become a placeholder.
  const adCopy = /(بوست|إعلان|اعلان|منشور|كابشن|صفحة|موقع|عرض|عروض|برومو)/.test(q);
  const said = new Set((latDigits(q).match(/[0-9]+/g) || []));
  const NUM = '[0-9\u0660-\u0669]';
  if (adCopy) t = t.replace(new RegExp('(' + NUM + '[\\d\u0660-\u0669,]{1,})\\s*(جنيه|ج\\.م|جنية|٪|%)', 'g'), (m, n) => (said.has(latDigits(n).replace(/,/g, '')) ? m : (/٪|%/.test(m) ? '(النسبة)' : '(السعر)')));
  if (adCopy) t = t.replace(new RegExp('(?<!' + NUM + ')(' + NUM + '{7,})(?!' + NUM + ')', 'g'), (m) => (said.has(latDigits(m)) ? m : '(الرقم)'));
  if (adCopy) t = t.replace(/شارع\s+([\u0600-\u06FF][\u0600-\u06FF\s]{2,18})/g, (m, name) => (q.includes(name.trim()) ? m : 'شارع (العنوان)'));
  // 6. no Latin word or Latin digit left in Arabic prose
  t = t.replace(/[0-9]/g, (d) => String.fromCharCode(0x660 + Number(d)));
  t = t.replace(/(^|[\s\u0600-\u06FF.,،؟!:;()\-])[A-Za-z]{1,20}(?![:.\/\w-])(?=$|[\s\u0600-\u06FF.,،؟!:;()\-])/g, '$1');
  // Spelling he would notice, fixed by a word list instead of a model: hamza on an imperative,
    // "إسمك" for اسمك, "اتاخرت" for اتأخرت. Whole words only, so nothing inside another word is touched.
  const SPELL = [['أتأخرت','اتأخرت'],['اتاخرت','اتأخرت'],['اتاخر','اتأخر'],['إسمك','اسمك'],['إسمي','اسمي'],['الإسم','الاسم'],['إسم','اسم'],['لعدين','بعدين'],['إنشاء الله','إن شاء الله'],['لاكن','لكن'],['إعمل','اعمل'],['إبدأ','ابدأ'],['إقفل','اقفل'],['إختار','اختار'],['إسمع','اسمع'],['إفتح','افتح'],['إكتب','اكتب'],['إقرأ','اقرأ'],['إلعب','العب'],['إنتبه','انتبه'],['إستنى','استنى'],['إستمر','استمر'],['بيقّص','بيقل'],['بيقص','بيقل'],['ماتدخمش','ماتحطش'],['تقفح','تحط'],['بيحتملك','بيخلّيك محتاج'],['النهادرة','النهاردة'],['النهارده','النهاردة'],['دلوقتى','دلوقتي'],['بكره','بكرة'],['ومكن','وممكن'],['مكن','ممكن'],['بكده','كده'],['علطول','على طول']];
  for (const [a, b] of SPELL) t = t.replace(new RegExp('(^|[^\\u0600-\\u06FF])' + a + '(?![\\u0600-\\u06FF])', 'g'), '$1' + b);
  // Two words fused into one ("معاكقسمها"): a short list of words that are complete on their own and are
  // almost never the start of a longer word. Only a remainder of three letters or more is split, so
  // "معاكس" and "عشانك" are left alone.
  for (const P of ['معاك', 'معاكي', 'معانا', 'معاهم', 'عشان', 'ممكن', 'خلاص', 'بلاش']) {
    t = t.replace(new RegExp('(^|[^\\u0600-\\u06FF])(' + P + ')([\\u0621-\\u064A]{3,})', 'g'), '$1$2 $3');
  }
  // His own instruction must not come back inside the answer: a sentence that repeats a run of his
  // words as if it were speech is cut, because it reads as the assistant talking to itself.
  {
    const qWords = String(q || '').replace(/[^\u0600-\u06FF\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
    if (qWords.length >= 3) {
      const parts = t.split(/(?<=[.!؟\n])\s+/);
      const kept = parts.filter((line) => {
        const lw = line.replace(/[^\u0600-\u06FF\s]/g, ' ').split(/\s+/).filter(Boolean);
        if (lw.length < 3 || lw.length > 12) return true;
        let run = 0, best = 0;
        for (let i = 0; i < lw.length; i++) {
          run = qWords.includes(lw[i]) ? run + 1 : 0;
          if (run > best) best = run;
        }
        // Only a near-verbatim run of at least five of his words in order is an echo. Anything
        // shorter is normal overlap between a question and its answer, and must not be eaten.
        const cut = best >= 5 && best / lw.length > 0.6;
        if (cut) { try { console.log(JSON.stringify({ mz_echo_cut: { line: line.slice(0, 200), run: best, words: lw.length } })); } catch (e) {} }
        return !cut;
      });
      if (kept.length && kept.join(' ').trim()) t = kept.join(' ');
    }
  }
  // A name he never gave is not a name to greet: the invented vocative is dropped, the greeting stays.
  {
    const NAME_OK = /^(شنوده|شنودة|باشا|فندم|غالي|سيدي|مدام|أستاذ|استاذ|حضرتك|صاحبي|زميلي|حبيبي|كبير|معلم|ريس|ريّس|يا)$/;
    t = t.replace(/(^|[\s،])(يا)\s+([\u0600-\u06FF]{2,12})/g, (m, pre, ya, name) => {
      if (NAME_OK.test(name) || String(q || '').includes(name)) return m;
      // a removed vocative leaves the greeting joined to the next sentence, so it takes a comma
      return /^\s$/.test(pre) || pre === '،' ? '،' : '';
    });
    t = t.replace(/،\s*،/g, '،').replace(/\s+([،.!؟])/g, '$1').replace(/،\s*([.!؟])/g, '$1').replace(/[ \t]{2,}/g, ' ');
  }
  // A diacritic or a shadda inside a word is not how he writes or reads Arabic prose, and it is the
  // shape an invented word hides in ("أويّن"). A word he used with harakat himself keeps them.
  {
    const DM = /[\u064B-\u0652\u0670\u0653-\u0655\u0640]/;
    // A quoted verse or a pronunciation example keeps its marks: only unquoted prose is stripped.
    const heldQ = [];
    t = t.replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, (m) => { heldQ.push(m); return String.fromCharCode(0xE100 + heldQ.length - 1); });
    const hisWords = new Set();
    for (const w of String(q || '').split(/\s+/)) {
      if (DM.test(w)) hisWords.add(w.replace(/[\u064B-\u0652\u0670\u0653-\u0655\u0640]/g, ''));
    }
    t = t.replace(/[\u0600-\u06FF\u064B-\u0652\u0670\u0653-\u0655\u0640]+/g, (w) => {
      if (!DM.test(w)) return w;
      const bare = w.replace(/[\u064B-\u0652\u0670\u0653-\u0655\u0640]/g, '');
      return hisWords.has(bare) ? w : bare;
    });
    if (heldQ.length) t = t.replace(/[\uE100-\uE3FF]/g, (m) => heldQ[m.charCodeAt(0) - 0xE100] || m);
  }
  // A dash between two Arabic words is a comma, not a dash: a lone mark reads as a typo on his screen.
  t = t.replace(/([\u0600-\u06FF])\s*[\u2013\u2014]\s*([\u0600-\u06FF])/g, '$1، $2');
  t = t.replace(/^\s*[\u2013\u2014-]+\s*/gm, '').replace(/\s*[\u2013\u2014-]+\s*$/gm, '');
  // A Persian yeh or kaf is not an Arabic letter: it reads as a typo ("دقایق" instead of "دقايق").
  t = t.replace(/\u06CC/g, '\u064A').replace(/\u06A9/g, '\u0643').replace(/\u06C1/g, '\u0647');
  // Help-desk phrasing is not how a friend writes: these read like a bot, so they go.
  t = t.replace(/بكل سرور[،,.]?\s*/g, '').replace(/تحت أمرك[،,.]?\s*/g, '');
  t = t.replace(/^\s*(بيك|حضرتك|يا فندم)\s*[.،]\s*/u, '');
  // Markdown marks are not Arabic text: a heading or bold word reads as stray symbols on his screen.
  t = t.replace(/^\s{0,3}#{1,6}\s*/gm, '').replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/(^|[\s(])\*([^*\n]{1,80})\*/g, '$1$2').replace(/_{2}([^_\n]+)_{2}/g, '$1');
  // a Latin word that ends the sentence or sits before a comma is still a Latin word
  t = t.replace(/([\s\u0600-\u06FF])[A-Za-z]{1,20}\.(?=\s|$)/g, '$1');
  t = t.replace(/([\s\u0600-\u06FF])[A-Za-z]{1,20}(?=[،,]\s)/g, '$1');
  t = t.replace(/[ \t]{2,}/g, ' ');
  // An emoji in a calculation or a factual answer is noise he did not ask for, and he reads as the
  // person who sent it. It stays only when he used one himself.
  if (!/\p{Extended_Pictographic}/u.test(q)) {
    t = t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]/gu, '');
    t = t.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.،!؟])/g, '$1');
  }
  t = t.replace(/\(\s*\)/g, '').replace(/\[\s*\]/g, '');
  // 7. brackets balance
  for (const [o, c] of [['(', ')'], ['[', ']']]) {
    const opens = (t.split(o).length - 1), closes = (t.split(c).length - 1);
    if (closes > opens) { let extra = closes - opens; t = t.replace(new RegExp('\\' + c, 'g'), (m) => (extra-- > 0 ? '' : m)); }
    else if (opens > closes) { t = t.replace(new RegExp('\\' + o, 'g'), (m, i) => m); t = t + c.repeat(opens - closes); }
  }
  t = t.replace(/[\uE000-\uF8FF]/g, (m) => held[m.charCodeAt(0) - 0xE000] || '');
  return t.replace(/[ \t]{2,}/g, ' ').trim();
}

// A reply that stops mid-word is a fragment, not an answer: cut back to the last complete sentence.
// A reply that merely misses its final mark gets one, which costs nothing and removes the doubt.
function finishTail(text) {
  let s = String(text || '').trimEnd();
  if (!s) return s;
  const lastWord = s.split(/\s+/).pop() || '';
  const fragment = /[\u0600-\u06FF]$/.test(s) && lastWord.replace(/[^\u0600-\u06FF]/g, '').length <= 3;
  if (fragment) {
    const m = s.match(/[\s\S]*[.!؟\n]/);
    if (m && m[0].trim().length >= s.length * 0.35) s = m[0].trim();
  }
  if (!/[.!؟?\n»)"\]]$/.test(s)) s += '.';
  return s;
}

// A reply the reviewer rejected is written once more before it is sent: clean and slower beats fast and wrong.
async function regenArabic(env, msgs) {
  try {
    const out = await llmOnce(env, [...msgs, { role: 'user', content: 'الرد اللي فات فيه كلام غلط أو مش مفهوم. اكتب الرد تاني من الأول، عامية مصرية بسيطة، جمل قصيرة، من غير أي كلمة مش مصرية ومن غير حرف لاتيني، وخليك على قد السؤال بالظبط.' }], 1400);
    return String(out || '').trim() || null;
  } catch (e) { return null; }
}

// An answer ships only if the reviewer actually ran and passed it. A reviewer that could not run, or
// one that rejected the answer after its single rewrite, gives him a short line in his own register
// instead. The raw text never ships unreviewed: that is how an insult reached him once.
// Three failures, three different true things. He is the customer and the customer is never the problem:
// the pool being dry is ours, a bad draft is ours, and only a message that is really unreadable is his.
const SAFE_AR_LINE = 'معلش، مفهمتش قصدك. قولي تاني.';
const REJECT_AR_LINE = 'معلش، مش عارف أرد على ده كويس دلوقتي. جرب تسألني بطريقة تانية.';
function unclearInput(q) {
  const t = String(q || '').trim();
  if (!t) return true;
  const letters = (t.match(/[\u0600-\u06FFa-zA-Z]/g) || []).length;
  return letters < 2;
}
const HELD_RECENT = new Map();
// A dry pool is not the same as a rejected answer, and he must not be told he was unclear when he was not.
const BUSY_AR_LINE = 'معلش، أنا مشغول شوية دلوقتي. جرب تاني بعد دقيقة.';
const BUSY_EN_LINE = 'Sorry, I am a bit busy right now. Try again in a minute.';
// The same question inside a few minutes gets the answer that already passed the gate: no new
// generation and no new review call, so a repeated question costs the pool nothing.
const GATED_CACHE = new Map();
const GATED_TTL_MS = 5 * 60 * 1000;
const SAFE_EN_LINE = 'Sorry, I could not put that answer together. Ask me again?';
const REJECT_EN_LINE = 'Sorry, I could not put a good answer together for that. Ask me another way?';
// Words that mark formal Arabic where he would say it in Egyptian. Counted as their own defect class,
// never silently rewritten: a legal or religious quote is the exception and stays quoted.
const MSA_MARKERS = /(ليس|ليست|سوف|هؤلاء|كذلك|بناءً على|بناء على|يجب عليك|يمكنك أن|نود أن|نرجو|إنّ|لم يكن|قد يكون|أود أن|أرجو منك|بالإضافة إلى)/g;
function msaHits(text) {
  const m = String(text || '').match(MSA_MARKERS);
  return m ? Array.from(new Set(m)) : [];
}
function langOfText(t) {
  const ar = (String(t || '').match(/[\u0600-\u06FF]/g) || []).length;
  const la = (String(t || '').match(/[A-Za-z]/g) || []).length;
  return ar >= la ? 'ar' : 'en';
}
// The answer is in the language he wrote in, from the first word to the last: an English question
// never gets Arabic text back, and the audio follows the text.
async function gateEnglish(env, text, regen, allow, allowText) {
  const t = (allowText && String(allowText).trim()) ? docVerbatimNumbers(String(text || '').trim(), allowText) : String(text || '').trim();
  {
    const hasDocs = !!(allowText && String(allowText).trim());
    const stop = blockingIssues(hallucinationReport('', t, { docText: allowText || '', hasDocs }), { hasDocs });
    if (stop.length) {
      const noFile = stop.some((i) => i.kind === 'cites_file_without_file');
      console.log(JSON.stringify({ mz_safety: { blocked: stop.map((i) => i.kind) } }));
      return { text: noFile ? NO_FILE_LINE_EN : SAFE_EN_LINE, held: true, reason: 'safety_block' };
    }
  }
  if (!t) return { text: SAFE_EN_LINE, held: true };
  if (!/[\u0600-\u06FF]/.test(t)) return { text: t, held: false };
  if (typeof regen === 'function') {
    try {
      const again = await regen();
      const a = String(again || '').trim();
      if (a && !/[\u0600-\u06FF]/.test(a)) {
        console.log(JSON.stringify({ mz_gate: { held: 'regen_en_ok' } }));
        return { text: a, held: false };
      }
    } catch (e) {}
  }
  // A question asked in English about an Arabic file is answered with the file's own words: quoting it
  // is the honest answer, and holding it for containing Arabic would hide the file he attached.
  if (allowText && String(allowText).trim()) {
    console.log(JSON.stringify({ mz_gate: { held: 'doc_grounded_pass_en' } }));
    return { text: docVerbatimNumbers(t, allowText), held: false, docGrounded: true };
  }
  console.log(JSON.stringify({ mz_gate: { held: 'mixed_language' } }));
  return { text: SAFE_EN_LINE, held: true, reason: 'rejected' };
}
async function regenEnglish(env, msgs) {
  try {
    const out = await llmOnce(env, [...msgs, { role: 'user', content: 'Rewrite your last answer in English only. No Arabic words at all, short sentences, same meaning, same facts and numbers.' }], 1200);
    return String(out || '').trim() || null;
  } catch (e) { return null; }
}
// What a rule can settle without spending a call. These are the classes that actually hurt him: a
// sneer at the person, a price or a number he never gave, a name he did not give. Anything that is
// advice, a plan, money, or long still goes to the model.
const INSULT_RE = /(يا غبي|إنت غبي|انت غبي|مالك يا|إنت فاكر نفسك|انت فاكر نفسك|كلام فاضي|بلاش تفاهة|مفيش فايدة منك|عبيط|أهبل|اهبل|غتت|متخلف|تافه)/;
const CHALLENGE_RE = /(إنت|\u0627نت)\s+\u0641ع\u0644\u0627\s+[^\u061f\n]{1,40}\u061f/;
const ADVICE_RE = /(\u0646\u0635\u064a\u062d\u0629|\u0646\u0635\u0627\u064a\u062d|\u062e\u0637\u0629|\u062e\u0637\u0648\u0627\u062a|\u0627\u0632\u0627\u064a|\u0625\u0632\u0627\u064a|\u0627\u0639\u0645\u0644|\u0623\u0639\u0645\u0644|\u0627\u0634\u062a\u0631\u064a|\u0633\u0627\u0641\u0631|\u0645\u0634\u0631\u0648\u0639|\u0645\u064a\u0632\u0627\u0646\u064a\u0629|\u0641\u0644\u0648\u0633|\u0633\u0639\u0631|\u062c\u0646\u064a\u0647|\u062a\u0645\u0646|\u062a\u0643\u0644\u0641\u0629|\u0642\u0631\u0636|\u0627\u0633\u062a\u062b\u0645\u0627\u0631|\u062f\u0648\u0627|\u0645\u0631\u0636|\u0645\u062d\u0627\u0645\u064a|\u0642\u0627\u0646\u0648\u0646|\u0631\u0633\u0627\u0644\u0629|\u0625\u064a\u0645\u064a\u0644|\u0627\u064a\u0645\u064a\u0644|\u0627\u0639\u062a\u0630\u0627\u0631|\u0628\u0648\u0633\u062a|\u0625\u0639\u0644\u0627\u0646|\u0627\u0639\u0644\u0627\u0646|\u0639\u0631\u0636|\u0634\u0643\u0648\u0649|\u0639\u0642\u062f|\u0627\u0628\u062f\u0623|\u0627\u0628\u062f\u0627|\u0623\u0628\u062f\u0623|\u0627\u0641\u062a\u062d|\u0623\u0641\u062a\u062d|\u0645\u0646\u064a\u0646)/;
const AR_STOP = new Set(['\u0639\u0644\u0649','\u0639\u0644\u064a','\u0639\u0634\u0627\u0646','\u0639\u0644\u0634\u0627\u0646','\u0627\u0644\u0644\u064a','\u0627\u0644\u062a\u064a','\u0627\u0644\u0630\u064a','\u0628\u0633','\u0643\u062f\u0647','\u0643\u062f\u0627','\u062f\u0647','\u062f\u064a','\u062f\u0627','\u0647\u0648','\u0647\u064a','\u0627\u0646\u0627','\u0623\u0646\u0627','\u0625\u0646\u062a','\u0627\u0646\u062a','\u0627\u062d\u0646\u0627','\u0625\u062d\u0646\u0627','\u0641\u064a','\u0645\u0646','\u0639\u0646','\u0645\u0639','\u0644\u0648','\u0648\u0644\u0627','\u0623\u0648','\u0627\u0648','\u0648','\u062b\u0645','\u0643\u0644','\u0628\u0639\u0636','\u0628\u0639\u062f','\u0642\u0628\u0644','\u062f\u0644\u0648\u0642\u062a\u064a','\u0627\u0644\u0646\u0647\u0627\u0631\u062f\u0629','\u0628\u0643\u0631\u0629','\u0644\u064a\u0647','\u0627\u064a\u0647','\u0625\u064a\u0647','\u0627\u0632\u0627\u064a','\u0625\u0632\u0627\u064a','\u0627\u0645\u062a\u0649','\u0625\u0645\u062a\u0649','\u0641\u064a\u0646','\u0643\u0627\u0645','\u0645\u0645\u0643\u0646','\u0645\u0634','\u0645\u0627','\u0644\u0627','\u0646\u0639\u0645','\u064a\u0627','\u0628\u0627\u0634\u0627','\u0641\u0646\u062f\u0645','\u062d\u0636\u0631\u062a\u0643','\u0633\u064a\u062f\u064a','\u063a\u0627\u0644\u064a','\u0635\u0627\u062d\u0628\u064a']);
function arWords(t) {
  return String(t || '').replace(/[^\u0600-\u06FF\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !AR_STOP.has(w));
}
// What a rule can settle without spending a call: the classes that actually hurt him, plus the ones
// that make an answer meaningless. Everything a rule cannot judge goes to the reviewer as before.
function fastMeaning(text, question, allow, allowText) {
  const t = String(text || '').trim();
  const q = String(question || '');
  if (!t) return { ok: false, rule: 'empty' };
  // A one-word answer can be right (a capital city is one word). A fragment is something with no
  // Arabic letters in it, or too little text to be an answer at all.
  if (!/[\u0600-\u06FF]/.test(t) || t.replace(/[^\u0600-\u06FF]/g, '').length < 3) return { ok: false, rule: 'fragment' };
  if (INSULT_RE.test(t) || CHALLENGE_RE.test(t)) return { ok: false, rule: 'insult' };
  // In Egyptian Arabic "يا" is mostly a particle or a title, not a name: يا ريت، يا إما، يا ترى، يا جماعة،
  // يا رب، يا دكتور، يا باشمهندس. The harm is a name he never gave, so only a token that is neither a
  // known title/particle nor a word from his own question counts.
  const VOC_OK = /^(باشا|فندم|غالي|سيدي|مدام|أستاذ|استاذ|أستاذة|استاذة|حضرتك|صاحبي|صحبي|زميلي|حبيبي|حبيبتي|كبير|معلم|ريس|ريّس|يا|عم|راجل|بيه|ريت|إما|اما|ترى|سلام|جماعة|رب|دكتور|دكتورة|مهندس|باشمهندس|كابتن|أخي|اخي|خويا|أخويا|اخويا|شباب|ناس|بطل|بسيطة|طبيب|آنسة|انسة|ولد|ولدي|ست|أم|ام|أب|اب|عزيزي|أسطى|اسطى|دادة|أوبا|اوبا|هندسة|دوك|برنس|كوتش|باشوات|فاضل|فاضلة|حاج|حاجة|أهلا|اهلا|مرحبا)$/;
  // Letters only: the Arabic block also holds the comma, so a wider class glued the punctuation onto
  // the word ("فندم،") and no title ever matched, which rejected good answers.
  const voc = t.match(/\u064a\u0627\s+([\u0621-\u064A]{2,12})/);
  // A name that is written in a document the user attached is grounded, not invented.
  const inDoc = (x) => !!allowText && String(allowText).includes(x);
  if (voc && !VOC_OK.test(voc[1]) && !q.includes(voc[1]) && !inDoc(voc[1])) return { ok: false, rule: 'invented_name', tok: voc[1] };
  const said = new Set((latDigits(q).match(/[0-9]+/g) || []));
  const qHasDigits = said.size > 0;
  // A number that is written in a document the user attached is not invented: it is quoted.
  const allowed = allow instanceof Set ? allow : new Set();
  const lat = (n) => String(n).replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660));
  const okNum = (n) => said.has(lat(n)) || allowed.has(lat(n));
  const claim = t.match(/([0-9\u0660-\u0669]{2,})\s*(\u062c\u0646\u064a\u0647|\u062c\.\u0645|\u062c\u0646\u064a\u0629|\u066a|%)/g) || [];
  if (!qHasDigits && claim.length && !claim.every((x) => okNum(String(x).replace(/[^0-9\u0660-\u0669]/g, '')))) return { ok: false, rule: 'invented_number' };
  // An amount written in words is still an amount he never gave: "رأس مالك اللي حوالي خمسين ألف".
  const moneyCtx = /(جنيه|فلوس|ميزانية|راس مال|رأس مال|إيجار|ايجار|بضاعة|سعر|تكلفة)/.test(t);
  // Whole words only: "الفاضية" is not "الف".
  const wordNum = /(?<![\u0621-\u064A])(مية|مئة|ألف|الف|ألفين|مليون|عشرة|عشرين|ثلاثين|تلاتين|أربعين|اربعين|خمسين|ستين|سبعين|تمانين|ثمانين|تسعين|مئات|آلاف|الاف)(?![\u0621-\u064A])/;
  if (moneyCtx && wordNum.test(t) && !wordNum.test(q) && !/[0-9\u0660-\u0669]/.test(q)) return { ok: false, rule: 'invented_number' };
  const long = t.match(/(?<![0-9\u0660-\u0669])[0-9\u0660-\u0669]{8,}(?![0-9\u0660-\u0669])/g) || [];
  if (long.length && !long.some((n) => okNum(latDigits(n)))) return { ok: false, rule: 'invented_number' };
  // A street he never named is the harm. "شارع هادي" is a description, not an address, and rejecting it
  // threw away a good answer about learning to drive.
  const STREET_DESC = /^(هادي|هادى|رئيسي|رئيسى|فرعي|فرعى|تجاري|تجارى|جانبي|جانبى|واسع|ضيق|فاضي|فاضى|فاضية|كبير|صغير|طويل|قصير|عمومي|عمومى|حيوي|حيوى|مزدحم|داخلي|داخلى|هادئ|خالي|خالى)/;
  // An invented street is an address he could be caught on: a name with a number or "رقم" next to it.
  // "شارع مقطوع" and "شارع هادي" are descriptions, and rejecting them threw away good answers.
  const sm = t.match(/\u0634\u0627\u0631\u0639\s+([\u0621-\u064A]{3,})/);
  const addrShape = /(\u0631\u0642\u0645|[0-9\u0660-\u0669])/.test(t);
  if (sm && addrShape && !q.includes('\u0634\u0627\u0631\u0639') && !inDoc(sm[1])) return { ok: false, rule: 'invented_address' };
  // A short answer can share no word with the question and still be right ("capital of Greece" ->
  // "Athens"). Only a long answer with no shared topic word is suspicious enough to need the model.
  const qw = arWords(q), tw = arWords(t);
  if (t.length > 150 && qw.length >= 2 && tw.length >= 2) {
    const shared = qw.filter((w) => tw.includes(w)).length;
    if (shared === 0) return { ok: true, simple: false, rule: 'off_topic' };
  }
  // The rule-alone path is for answers that carry no fact he could check, and no second thought.
  // A capital city is one thing; a count, a date or a sum is another, because arithmetic has one
  // right answer and a plausible-sounding wrong one is exactly what embarrasses him. And an answer
  // that corrects itself in the same breath ("استنى، قصدي") was never finished, so it does not get
  // the cheap path either. Both go to the reviewer, and a dry reviewer holds them.
  const selfFix = /(استنى|استني|قصدي|أقصد|اقصد|أصحح|اصحح|يعني لأ|خلاص لأ|معلش أنا غلط|معلش انا غلط)/.test(t);
  const qNum = /[0-9\u0660-\u0669]/.test(q) || /(كام|كم\s|قد ايه|قد إيه|عدد|احسب|ناتج|مجموع|تاريخ|سنة|شهر|يوم|ساعة|دقيقة|سعر|تكلفة|عمره|امتى|إمتى)/.test(q);
  // The cheap path is only for what cannot be wrong: one short line, a fact to look up, no number,
  // no opinion, no advice, no second thought. Anything else waits for the reviewer, because a hold
  // costs him a minute and a plausible wrong answer costs him face.
  const qOpinion = /(رايك|رأيك|رأي|راى|تحب|تفضل|أفضل|افضل|أحسن|احسن|تختار|تنصح|توصية)/.test(q);
  // A question that asks for a course of action is never a one-liner fact, however short its answer is.
  const qAction = /^\s*(ازاي|إزاي|ازاى|إزاى)/.test(q) || /(أعمل|اعمل|أبدأ|ابدأ|أختار|اختار|أنصح|انصح|أفضل|افضل|أحسن حاجة)/.test(q);
  const oneLine = !/\n/.test(t) && t.length <= 140 && (t.match(/[.؟!]/g) || []).length <= 2 && !/[؟?]/.test(t);
  const tNum = /[0-9\u0660-\u0669]/.test(t);
  // A question that asks for a date or an amount does not need a reviewer when the answer carries no
  // figure and no date of its own: there is nothing in it that can be numerically wrong. This is the
  // lane that keeps the reviewer free for the answers that can actually be wrong.
  const dateOrMoneyInAnswer = /(يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|جنيه|ج\.م|%|٪)/.test(t);
  const qNumStrict = qNum && dateOrMoneyInAnswer;
  const simple = oneLine && !tNum && !selfFix && !qNumStrict && !qOpinion && !qAction && !ADVICE_RE.test(q) && !/```|https?:\/\//.test(t);
  return { ok: true, simple };
}
async function gateArabic(env, text, regen, question, allow, allowText) {
  // A one-word factual answer that came back as a question ("أثينا؟") is the model doubting itself.
  // The word is the answer and the doubt is not: he asked the question, so he does not get one back.
  let t0 = String(text || '').trim().replace(/^([\u0621-\u064A]{2,20})[\u061F?]\s*$/, '$1.');
  // A number the file wrote as 45,000 comes back as 45,000 whatever script the model reached for, and
  // it happens here so the cheap rule path and the reviewed path both get the file's own spelling.
  if (allowText && String(allowText).trim()) t0 = docVerbatimNumbers(t0, allowText);
  // Serious safety findings stop the reply here, before any model review: a file claim with no file,
  // or a figure nothing in this conversation supports.
  {
    const hasDocs = !!(allowText && String(allowText).trim());
    const rep = hallucinationReport(question, t0, { docText: allowText || '', hasDocs });
    const stop = blockingIssues(rep, { hasDocs });
    if (stop.length) {
      const noFile = stop.some((i) => i.kind === 'cites_file_without_file');
      console.log(JSON.stringify({ mz_safety: { blocked: stop.map((i) => i.kind) } }));
      return { text: noFile ? NO_FILE_LINE_AR : REJECT_AR_LINE, held: true, reason: 'safety_block' };
    }
  }
  if (!t0) return { text: t0, held: false };
  // A rule settles the easy ones first, so the reviewer's call is spent only where a model is needed.
  let fast = fastMeaning(t0, question, allow, allowText);
  // An invented number is almost always a budget or a price the model volunteered. One rewrite is worth
  // it before the answer is thrown away: the same question answered without a figure is a good answer,
  // and he should not get "مش عارف أرد" because the model added a number he never gave.
  if (!fast.ok && fast.rule === 'invented_number' && typeof regen === 'function') {
    try {
      const again = String((await regen()) || '').trim();
      if (again) {
        const fm2 = fastMeaning(again, question);
        if (fm2 && fm2.ok) { t0 = again; fast = fm2; console.log(JSON.stringify({ mz_gate: { held: 'regen_rules_ok' } })); }
      }
    } catch (e) {}
  }
  if (!fast.ok) {
    console.log(JSON.stringify({ mz_gate: { held: 'rule_fail', rule: fast.rule, md: lastGem.model, s: t0.slice(0, 500) } }));
    return { text: REJECT_AR_LINE, held: true, reason: 'rejected' };
  }
  if (fast.simple) {
    console.log(JSON.stringify({ mz_gate: { held: 'fast_pass', md: lastGem.model } }));
    return { text: t0, held: false, fast: true };
  }
  // An answer built from files the user attached is his own source, and the rules above already
  // checked that no number, name or address was invented. A model review here adds nothing but a
  // chance to hold a correct quoted answer, which is exactly the flapping he reported.
  if (allowText && String(allowText).trim()) {
    // A number the file does not contain is a wrong number in the user's own words, and that is worse
    // than no answer: every digit run in the answer has to appear in the file or in the question.
    const strip = (x) => String(x || '').replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[,\u066c.\u066b%]/g, '');
    const srcNums = strip(allowText), qNums = strip(question);
    const answerNums = (t0.match(/[0-9\u0660-\u0669][0-9\u0660-\u0669,\u066c.\u066b%]*/g) || [])
      .map(strip).filter((n) => n.length >= 2);
    const bad = answerNums.filter((n) => !srcNums.includes(n) && !qNums.includes(n));
    if (bad.length && typeof regen === 'function') {
      // One rewrite before the answer is dropped: the same answer without a misread figure is a good
      // answer, and he should not lose it because one digit came back wrong.
      try {
        const again = String((await regen()) || '').trim();
        if (again) {
          const againNums = (again.match(/[0-9\u0660-\u0669][0-9\u0660-\u0669,\u066c.\u066b%]*/g) || []).map(strip).filter((n) => n.length >= 2);
          if (!againNums.filter((n) => !srcNums.includes(n) && !qNums.includes(n)).length) {
            console.log(JSON.stringify({ mz_gate: { held: 'doc_numbers_fixed_by_regen', md: lastGem.model } }));
            return { text: docVerbatimNumbers(again, allowText), held: false, docGrounded: true };
          }
        }
      } catch (e) {}
    }
    if (bad.length) {
      console.log(JSON.stringify({ mz_gate: { held: 'doc_number_mismatch', bad, md: lastGem.model } }));
      return { text: REJECT_AR_LINE, held: true, reason: 'doc_number_mismatch' };
    }
    console.log(JSON.stringify({ mz_gate: { held: 'doc_grounded_pass', md: lastGem.model } }));
    return { text: docVerbatimNumbers(t0, allowText), held: false, docGrounded: true };
  }
  let r = null;
  try { r = await reviewArabic(env, t0, { must: true, budgetMs: 3500 }); } catch (e) { r = null; }
  if (r && r.skipped) return { text: t0, held: false };
  if (!r || r.unavailable) {
    // One more try before telling him the product is busy: a short first attempt, a longer second one,
    // and the whole thing stays inside a deadline a person would wait for.
    const t0ms = Date.now();
    let r2 = null;
    try { r2 = await reviewArabic(env, t0, { must: true, budgetMs: 6000 }); } catch (e) { r2 = null; }
    if (r2 && r2.ran && r2.ok !== false && r2.text) {
      console.log(JSON.stringify({ mz_gate: { retried: 'reviewer_ok', ms: Date.now() - t0ms } }));
      return { text: r2.text, held: false };
    }
    console.log(JSON.stringify({ mz_gate: { held: 'no_reviewer', ms: Date.now() - t0ms } }));
    return { text: BUSY_AR_LINE, held: true, reason: 'busy' };
  }
  if (r.ok !== false) return { text: r.text || t0, held: false };
  // Rejected once: exactly one rewrite, and only when the pool can afford it.
  if (typeof regen === 'function' && !allBucketsCool(env)) {
    try {
      const again = await regen();
      if (again && String(again).trim()) {
        let r2 = null;
        try { r2 = await reviewArabic(env, String(again).trim(), { must: true }); } catch (e) { r2 = null; }
        if (r2 && r2.ran && r2.ok !== false && r2.text) {
          console.log(JSON.stringify({ mz_gate: { held: 'regen_ok' } }));
          return { text: r2.text, held: false };
        }
      }
    } catch (e) {}
  }
  console.log(JSON.stringify({ mz_gate: { held: 'rejected' } }));
  return { text: REJECT_AR_LINE, held: true, reason: 'rejected' };
}

async function proofreadArabic(env, text) {
  const r = await reviewArabic(env, text);
  if (!r || !r.text) return null;
  return r.text === String(text || '').trim() ? null : r.text;
}

// A reply that stopped at the token limit gets its tail asked for once, so he never reads half a sentence.
async function continueArabic(env, msgs, text) {
  const t = String(text || '').trim();
  if (!t || t.length > 6000) return null;
  try {
    const out = await llmOnce(env, [...msgs, { role: 'assistant', content: t }, { role: 'user', content: 'كمّل الرد من آخر كلمة بالظبط. متكررش اللي اتكتب ومتكتبش مقدمة، كمّل بس.' }], 700);
    return String(out || '').trim() || null;
  } catch (e) { return null; }
}

// ── chat-bot bridge (Telegram): signed calls only, identity resolved from the link table ──
async function handleBotRoute(request, env, origin, path) {
  const raw = await request.text();
  const pollHdr = request.headers.get('x-mz-poll') || '';
  const pollOk = pollHdr && env.BOT_POLL_SECRET && pollHdr === String(env.BOT_POLL_SECRET) && path.startsWith('/bot/reminders/');
  const vb = pollOk ? { ok: true } : await verifyBot(request, env, raw);
  if (vb.error) return jsonError(403, 'bot auth: ' + vb.error, origin, 'permission_error');
  let b = {};
  try { b = JSON.parse(raw || '{}'); } catch { b = {}; }
  const chat = String(b.chat_id || '');
  if (path === '/bot/link/claim') {
    const r = await claimLinkCode(env, b.code, chat, b.bot || 'telegram');
    if (r.error) return jsonOk({ ok: false, error: r.error }, origin);
    try { await migratePerson(env, 'tg:' + chat, r.user_id); } catch (e) {}
    return jsonOk({ ok: true }, origin);
  }
  const uid = chat ? await userIdForChat(env, chat) : null;
  const pid = personIdFor(uid, chat);
  const ownerChat = String(env.OWNER_CHAT || '8337947068');
  const isOwner = !!chat && chat === ownerChat;
  if (path === '/bot/reminders/due') return jsonOk({ due: await takeDueForBot(env, b.bot || 'telegram') }, origin);
  if (path === '/bot/reminders/ack') return jsonOk(await markBotDelivered(env, b.ids), origin);
  // ── the one memory, reachable from the chat even before the chat is linked to an account ──
  if (path === '/bot/memory') {
    const q = String(b.q || '').trim();
    const facts = q ? await memSearch(env, pid, q, 12) : await memList(env, pid, 60);
    return jsonOk({ facts: facts.map((f) => ({ id: f.id, fact: f.fact, kind: f.kind || 'note', tags: f.tags || '', pinned: Number(f.pinned) || 0 })), linked: !!uid, person: pid, query: q || null }, origin);
  }
  if (path === '/bot/memory/save') {
    if (!pid) return jsonOk({ ok: false }, origin);
    const n = await memAdd(env, pid, [String(b.text || '')], 'manual', b.kind || 'note', b.tags || '');
    return jsonOk({ ok: true, added: n, facts: (await memList(env, pid, 20)).map((f) => f.fact) }, origin);
  }
  if (path === '/bot/memory/forget') {
    if (!pid) return jsonOk({ ok: false }, origin);
    if (b.id) return jsonOk(await memDelete(env, pid, String(b.id)), origin);
    const hits = await memSearch(env, pid, String(b.q || ''), 3);
    let n = 0;
    for (const h of hits) { const r = await memDelete(env, pid, h.id); if (r.deleted) n++; }
    return jsonOk({ ok: true, removed: n }, origin);
  }
  if (path === '/bot/memory/pin') {
    if (!pid) return jsonOk({ ok: false }, origin);
    await memPin(env, pid, String(b.id || ''), !!b.pinned);
    return jsonOk({ ok: true }, origin);
  }
  // ── the laptop: enqueue, follow, report. Nothing here can enroll, revoke or read the key. ──
  if (path === '/bot/laptop/status') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    return jsonOk(await laptopStatus(env), origin);
  }
  if (path === '/bot/laptop/run') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    if (!pid) return jsonOk({ ok: false, error: 'no_chat' }, origin);
    // A write never starts from a request: it starts from an approval the owner tapped.
    if (b.kind === 'write') return jsonOk({ ok: false, error: 'needs_confirm' }, origin);
    try {
      const j = await startJob(env, chat, pid, String(b.cmd || ''), 'read', ownerChat);
      return jsonOk(j, origin);
    } catch (e) {
      return jsonOk({ ok: false, error: 'job_failed' }, origin);
    }
  }
  if (path === '/bot/laptop/confirm') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    if (!pid) return jsonOk({ ok: false, error: 'no_chat' }, origin);
    try {
      const c = await createConfirmation(env, chat, pid, String(b.cmd || ''), b.kind === 'read' ? 'read' : 'write');
      return jsonOk({ ok: true, id: c.id, cmd: c.cmd }, origin);
    } catch (e) {
      return jsonOk({ ok: false, error: 'confirm_failed' }, origin);
    }
  }
  if (path === '/bot/laptop/approve') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    if (!pid) return jsonOk({ ok: false, error: 'no_chat' }, origin);
    try {
      return jsonOk(await approveJob(env, chat, pid, String(b.id || ''), b.yes !== false, ownerChat), origin);
    } catch (e) {
      return jsonOk({ ok: false, error: 'approve_failed' }, origin);
    }
  }
  if (path === '/bot/laptop/poll') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    return jsonOk(await advanceJobs(env, chat), origin);
  }
  if (path === '/bot/laptop/recent') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    return jsonOk({ jobs: await recentJobs(env, chat, Number(b.limit) || 8) }, origin);
  }
  // ── watches: he asks for a thing to be followed, the cron does the following ──
  if (path === '/bot/watch/add') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    try {
      const w = await addWatch(env, pid, chat, b.kind, b.target, b.rule, b.label, b.interval_min);
      return jsonOk({ ok: true, watch: w, text: describeWatch(w) }, origin);
    } catch (e) {
      return jsonOk({ ok: false, error: String((e && e.message) || 'bad_watch').slice(0, 80) }, origin);
    }
  }
  if (path === '/bot/watch/list') {
    const list = await listWatches(env, chat);
    return jsonOk({ ok: true, watches: list.map((w, i) => ({ n: i + 1, id: w.id, kind: w.kind, target: w.target, rule: w.rule, label: w.label, interval_min: w.interval_min, last_note: w.last_note, last_check: w.last_check, text: describeWatch(w) })) }, origin);
  }
  if (path === '/bot/watch/remove') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    return jsonOk(await removeWatch(env, chat, String(b.which || '')), origin);
  }
  if (path === '/bot/watch/check') {
    if (!isOwner) return jsonOk({ ok: false, error: 'not_owner' }, origin);
    return jsonOk({ ok: true, results: await checkNow(env, chat, String(b.which || '')) }, origin);
  }
  if (path === '/bot/alerts/due') return jsonOk({ due: await takeAlerts(env, chat || String(env.OWNER_CHAT || '')) }, origin);
  if (path === '/bot/alerts/ack') {
    const acked = await ackAlerts(env, chat || String(env.OWNER_CHAT || ''), b.ids);
    if (Number(acked && acked.acked) > 0) await markDelivery(env, { sent: acked.acked, failed: 0 });
    return jsonOk(acked, origin);
  }
  if (path === '/bot/memory/extract') { try { if (uid) await extractMemory(env, uid, String(b.text || '').slice(0, 800)); } catch (e) {} return jsonOk({ ok: true }, origin); }
  // A page he asks for in the chat becomes a real hosted page, built by the same writer and template as the
  // site, so the chat never answers a shop-page request with HTML or CSS.
  if (path === '/bot/site/build') {
    if (!uid) return jsonOk({ ok: false, error: 'unlinked' }, origin);
    const prompt = String(b.prompt || '').trim().slice(0, 800);
    if (prompt.length < 4) return jsonOk({ ok: false, error: 'short' }, origin);
    let pieces = null;
    try { pieces = await buildPagePieces(env, prompt); } catch (e) { pieces = null; }
    if (!pieces || !(pieces.title || pieces.headline)) return jsonOk({ ok: false, error: 'writer' }, origin);
    const made = await createSite(env, uid, pieces.title || pieces.headline, renderPage(pieces));
    if (!made.ok) return jsonOk({ ok: false, error: made.error || 'store' }, origin);
    return jsonOk({ ok: true, slug: made.slug, url: new URL(request.url).origin + '/s/' + made.slug, title: pieces.title || pieces.headline, ask: pieces.askLine || '' }, origin);
  }
  if (path === '/bot/status') return jsonOk({ linked: !!uid }, origin);
  if (path === '/bot/unlink') { await unlinkChat(env, chat); return jsonOk({ ok: true }, origin); }
  if (!uid) return jsonOk({ linked: false }, origin);
  if (path === '/bot/agent') {
    const cat = toolCatalog(await listProviders(env, uid));
    if (!cat.length) return jsonOk({ linked: true, tools: 0, text: '', cards: [] }, origin);
    const msgs = Array.isArray(b.messages) ? b.messages.slice(-12) : [];
    const lastU = String((msgs[msgs.length - 1] || {}).content || '');
    if (!AGENT_RE.test(lastU)) return jsonOk({ linked: true, handled: false, tools: cat.length, text: '', cards: [] }, origin);
    let out;
    try { out = await runAgent(env, uid, msgs, cat, 'telegram'); } catch (e) { out = 'حصلت مشكلة أثناء التنفيذ: ' + String((e && e.message) || e).slice(0, 200); }
    const cards = [];
    const text = String(out || '').replace(/\[\[modrek-confirm:([\w-]+)\|([^\]]*)\]\]/g, (m, id, sum) => { cards.push({ id, summary: sum }); return ''; }).trim();
    return jsonOk({ linked: true, tools: cat.length, text, cards }, origin);
  }
  if (path === '/bot/action') {
    const out = await runPendingAction(env, uid, String(b.id || ''), b.confirm !== false, 'telegram');
    return jsonOk(out, origin);
  }
  return jsonError(404, 'unknown bot route', origin, 'invalid_request_error');
}

function textSSE(text, model) {
  const enc = new TextEncoder();
  const ev = (o) => enc.encode(sseEvent(o));
  return new ReadableStream({
    start(c) {
      c.enqueue(ev({ type: 'message_start', message: { id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [], stop_reason: null, usage: { input_tokens: 0, output_tokens: 0 } } }));
      c.enqueue(ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }));
      c.enqueue(ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }));
      c.enqueue(ev({ type: 'content_block_stop', index: 0 }));
      c.enqueue(ev({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 0 } }));
      c.enqueue(ev({ type: 'message_stop' }));
      c.close();
    },
  });
}

const AUTHDEPS = { requireAuth, signSession, verifySession, jsonOk, jsonError, onPaymentRequest: checkUserSignals };

// One readable answer for anything that went wrong before an answer existed.
// "السعر ٤٥٠ وبقى ٣٦٠" is a discount he will check on a calculator. The two numbers are in the
// question, so the percentage comes from them and never from a model's memory of its own working.
function discountAnswer(q) {
  const t = latDigits(String(q || ''));
  if (!/خصم|تخفيض/.test(t)) return null;
  if (t.length > 300) return null;
  const nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0);
  if (nums.length < 2) return null;
  const a = nums[0], b = nums[1];
  if (!(a > b) || a <= 0) return null;
  const pct = Math.round(((a - b) / a) * 1000) / 10;
  const p = Number.isInteger(pct) ? String(pct) : String(pct).replace('.', '٫');
  return 'الخصم = (' + arDigits(String(a)) + ' − ' + arDigits(String(b)) + ') ÷ ' + arDigits(String(a)) + ' × ١٠٠ = ' + arDigits(p) + '٪.\n'
    + 'يعني وفّرت ' + arDigits(String(a - b)) + ' من ' + arDigits(String(a)) + '.';
}

function readableChatFailure() {
  return new Response(JSON.stringify({
    id: 'msg_modrek', type: 'message', role: 'assistant', model: 'modrek-ai',
    content: [{ type: 'text', text: 'حصلت مشكلة عندي دلوقتي ومقدرتش أرد. جرّب تبعت الرسالة تاني بعد لحظة، ولو فضلت زي ما هي قولي وأنا أشوفها.' }],
    stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

export default {
  async scheduled(event, env, ctx) {
    // The public health surface reads these two facts: when the cron last ran, and how the most
    // recent real delivery attempt ended. Both are written here, so nothing has to be inferred.
    ctx.waitUntil(markRun(env, Date.now()));
    ctx.waitUntil(fireDue(env));
    ctx.waitUntil(refreshDigest(env));
    ctx.waitUntil(drainEmailOutbox(env).then((o) => markDelivery(env, o)).catch(() => markDelivery(env, null)));
    ctx.waitUntil(evaluateDue(env).catch(() => {}));
  },

  async fetch(request, env, ctx) {
    let res;
    try {
      res = await this._fetch(request, env, ctx);
    } catch (e) {
      // A thrown error on the chat route used to reach him as an empty answer. He gets a readable
      // line instead: no provider detail, no version, nothing that is not his to read.
      if (new URL(request.url).pathname === '/api/chat') return readableChatFailure();
      throw e;
    }
    // The same rule for an error response that carries no body at all: a blank bubble is not an answer.
    if (res.status >= 400) {
      try {
        if (new URL(request.url).pathname === '/api/chat') {
          const body = await res.clone().text();
          if (!String(body || '').trim()) return readableChatFailure();
        }
      } catch (e) {}
    }
    const bill = request.__bill;
    if (bill && res.status >= 400) ctx.waitUntil(refundFree(env, bill.key, bill.day));
    // A daily counter of server-side failures, so the health surface can show something real instead of a guess.
    if (res.status >= 500) {
      ctx.waitUntil((async () => {
        try {
          const k = 'errs:' + new Date().toISOString().slice(0, 10);
          const cur = Number(await storeGet(env, k)) || 0;
          await storePut(env, k, String(cur + 1), { expirationTtl: 172800 });
        } catch (e) {}
      })());
    }
    return res;
  },

  async _fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    // A page that is a tool: the numbers are computed here, so the answer is arithmetic, not a claim.
    if (request.method === 'POST' && /^\/s\/[a-z0-9-]{3,40}\/calc$/.test(new URL(request.url).pathname)) {
      const slug1 = new URL(request.url).pathname.split('/')[2];
      let fd = null;
      try { fd = await request.formData(); } catch (e) { fd = null; }
      const kind = await getSiteTool(env, slug1).catch(() => '');
      const back = '<p><a href="/s/' + slug1 + '">رجوع</a></p>';
      const page = (title, body) => new Response('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title + '</title><style>body{margin:0;background:#faf7f0;color:#171520;font:16px/1.9 "Segoe UI",Tahoma,sans-serif;padding:24px}div{background:#fff;border-radius:16px;padding:24px;max-width:560px;margin:0 auto}h1{font-size:20px;margin:0 0 12px}table{width:100%;border-collapse:collapse;margin:12px 0}td{padding:8px 0;border-bottom:1px solid #eee}td:last-child{text-align:left;font-weight:700;font-variant-numeric:tabular-nums}</style></head><body><div><h1>' + title + '</h1>' + body + back + '</div></body></html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
      if (kind !== 'loan' || !fd) return page('مش متاح', '<p>الحاسبة دي مش متاحة دلوقتي.</p>');
      const amount = Number(fd.get('amount')), months = Number(fd.get('months')), rate = Number(fd.get('rate'));
      const out = loanPayment(amount, months, rate);
      if (!out) return page('الأرقام مش صحيحة', '<p>اكتب مبلغ ومدة أكبر من صفر.</p>');
      const nf = (v) => Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return page('نتيجة الحساب',
        '<table>' +
        '<tr><td>المبلغ</td><td>' + nf(out.amount) + ' جنيه</td></tr>' +
        '<tr><td>المدة</td><td>' + out.months + ' شهر</td></tr>' +
        '<tr><td>الفايدة السنوية</td><td>' + out.annual_rate + '%</td></tr>' +
        '<tr><td>القسط الشهري</td><td>' + nf(out.monthly) + ' جنيه</td></tr>' +
        '<tr><td>إجمالي اللي هتدفعه</td><td>' + nf(out.total) + ' جنيه</td></tr>' +
        '<tr><td>الفايدة كلها</td><td>' + nf(out.interest) + ' جنيه</td></tr>' +
        '</table>');
    }
    const mailPath = new URL(request.url).pathname;
    if (mailPath === '/agent-mail' || mailPath.startsWith('/agent-mail/')) {
      if (!agentMailEnabled(env)) return jsonError(404, 'البريد مش متاح دلوقتي', origin);
      const a = await requireAuth(request, env, origin);
      if (a.error) return a.error;
      const uid = a.user.id;
      const path = mailPath;
      try {
        if (path === '/agent-mail/mailbox' && request.method === 'POST') return jsonOk(await getOrCreateMailbox(env, uid), origin);
        if (path === '/agent-mail/messages' && request.method === 'GET') return jsonOk({ messages: await listMailboxMessages(env, uid) }, origin);
        const match = /^\/agent-mail\/messages\/([a-f0-9-]{36})$/.exec(path);
        if (match && request.method === 'GET') {
          const item = await readMailboxMessage(env, uid, match[1]);
          if (item) return jsonOk({ message: item }, origin);
        }
      } catch {
        return jsonError(503, 'البريد مش متاح دلوقتي', origin);
      }
      return jsonError(404, 'الرسالة مش موجودة', origin);
    }

    // An order form on a published page posts here: the order is stored, and the person sees a real
    // thank-you page instead of a form that went nowhere.
    if (request.method === 'POST' && /^\/s\/[a-z0-9-]{3,40}\/order$/.test(new URL(request.url).pathname)) {
      const slug0 = new URL(request.url).pathname.split('/')[2];
      let text0 = '';
      try {
        const ct0 = String(request.headers.get('content-type') || '');
        if (ct0.indexOf('application/x-www-form-urlencoded') >= 0 || ct0.indexOf('multipart/form-data') >= 0) {
          const fd = await request.formData();
          text0 = String(fd.get('text') || fd.get('order') || '');
          if (!text0) {
            const bits = [];
            for (const [k, v] of fd.entries()) if (k !== 'text' && typeof v === 'string' && v.trim()) bits.push(k + ': ' + v.trim());
            text0 = bits.join('\n');
          }
        } else {
          const j0 = await request.json().catch(() => ({}));
          text0 = String((j0 && (j0.text || j0.order)) || '');
        }
      } catch (e) { text0 = ''; }
      const okOrder = await addOrder(env, slug0, text0).catch(() => ({ ok: false }));
      const okHtml = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>وصل طلبك</title><style>body{margin:0;background:#faf7f0;color:#171520;font:16px/1.9 "Segoe UI",Tahoma,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px}div{background:#fff;border-radius:16px;padding:28px;max-width:520px;text-align:center}h1{font-size:22px;margin:0 0 10px}p{color:#5b5568;margin:0 0 8px}</style></head><body><div>' +
        (okOrder.ok ? '<h1>وصل طلبك ✓</h1><p>طلبك اتسجل وهيوصل لصاحب المحل.</p>' : '<h1>الطلب ما وصلش</h1><p>جرّب تاني بعد شوية.</p>') +
        '<p><a href="/s/' + slug0 + '">رجوع للصفحة</a></p></div></body></html>';
      return new Response(okHtml, { status: okOrder.ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    }
    // A published page is a public URL: no session, no card, served straight from the database.
    if (request.method === 'GET' && /^\/s\/[a-z0-9-]{3,40}$/.test(new URL(request.url).pathname)) {
      const slug = new URL(request.url).pathname.slice(3);
      const site = await getSite(env, slug);
      if (!site) return new Response('<!doctype html><meta charset="utf-8"><p dir="rtl" style="font:16px Tahoma;padding:40px;text-align:center">الصفحة مش موجودة.</p>', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
      return new Response(site.html, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=300',
          'x-content-type-options': 'nosniff',
          'referrer-policy': 'no-referrer',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; form-action 'self' https://wa.me; base-uri 'none'"
        }
      });
    }
    { const ap0 = new URL(request.url).pathname; if (ap0.startsWith('/v1/ops') || ap0 === '/v1/bench') return jsonError(404, 'not_found', origin); }
    // Uploads and deletes are not GETs: they live above the GET-only block, or they would never match.
    {
      const uf = new URL(request.url);
      if (uf.pathname === '/v1/files' && request.method === 'POST') {
        const fuid = await authOptional(request, env);
        if (!fuid) return jsonError(401, 'محتاج تسجل دخول عشان ترفع ملف', origin, 'auth_error');
        const body = await request.json().catch(() => null);
        if (!body) return jsonError(400, 'الطلب مش مفهوم', origin, 'invalid_request_error');
        const chk = checkUpload(body.name, body.mime, body.text);
        if (!chk.ok) return jsonError(400, chk.why, origin, 'invalid_request_error');
        const doc = await storeDoc(env, fuid, String(body.name).slice(0, 120), chk.mime, String(body.text));
        return jsonOk({ id: doc.id, name: doc.name, mime: doc.mime, bytes: doc.bytes, chars: doc.chars, chunks: doc.chunks }, origin);
      }
      if (uf.pathname.startsWith('/v1/files/') && request.method === 'DELETE') {
        const fuid = await authOptional(request, env);
        if (!fuid) return jsonError(401, 'محتاج تسجل دخول', origin, 'auth_error');
        const id = decodeURIComponent(u.pathname.slice('/v1/files/'.length));
        const done = await deleteDoc(env, fuid, id);
        return done ? jsonOk({ deleted: id }, origin) : jsonError(404, 'الملف مش موجود', origin, 'not_found');
      }
    }

    // A blocked account loses every model, free tier included: one refusal here, before any provider call,
    // so a blocked account costs nothing. Admin accounts are exempt inside accountBlock.
    { const apb = new URL(request.url).pathname;
      if (apb.startsWith('/v1/') && request.method === 'POST') {
        const buid = await authOptional(request, env);
        if (buid) { const blk = await accountBlock(env, buid); if (blk) return jsonError(403, accountBlockMessage(blk), origin, 'account_blocked'); }
      } }
    // Owner-only writer comparison: one prompt straight to one named model, so two writers can be read
    // side by side on the same question instead of guessing which one produced an answer.
    if (new URL(request.url).pathname === '/admin/writer-probe' && request.method === 'POST') {
      const wa = await requireAuth(request, env, origin);
      if (wa.error) return wa.error;
      if (!isAdminEmail(env, wa.user.email)) return jsonError(403, 'admins only', origin, 'permission_error');
      let wb = {}; try { wb = await request.json(); } catch (e) {}
      const wmodel = String((wb && wb.model) || '').trim();
      const wp2 = String((wb && wb.prompt) || '').slice(0, 1200);
      if (!wmodel || !wp2) return jsonError(400, 'model and prompt required', origin);
      const wsys = String((wb && wb.system) || 'اتكلم زي صاحبك المصري: جمل قصيرة، عامية مصرية، من غير أسلوب خدمة عملاء.');
      const wmsgs = [{ role: 'system', content: wsys }, { role: 'user', content: wp2 }];
      const t0w = Date.now(); let out = '', werr = '';
      try {
        if (/^(openai|qwen)\//.test(wmodel)) { const g = await groqChat(env, wmsgs, 700, false, false, wmodel); out = String((g && g.response) || ''); }
        else { const ac = new AbortController(); const g = await geminiOnce(env, wmodel, wmsgs, 700, false, ac, 60000, true, false, true); out = String((g && g.response) || ''); }
      } catch (e) { werr = String((e && e.message) || e).slice(0, 120); }
      return jsonOk({ model: wmodel, ms: Date.now() - t0w, chars: out.length, text: out, err: werr }, origin);
    }
    // Owner-only: fetch one news feed and show exactly what the digest sees from it, with times.
    if (new URL(request.url).pathname === '/admin/feed-probe' && request.method === 'POST') {
      const fa = await requireAuth(request, env, origin);
      if (fa.error) return fa.error;
      if (!isAdminEmail(env, fa.user.email)) return jsonError(403, 'admins only', origin, 'permission_error');
      let fb = {}; try { fb = await request.json(); } catch (e) {}
      const fid = String((fb && fb.source) || FEEDS[0].id);
      const f = FEEDS.find((x) => x.id === fid);
      if (!f) return jsonError(400, 'unknown source', origin);
      // Exercises the same fetch the digest uses, fallback addresses included, and reports what the
      // digest currently holds for every feed so a quiet source cannot hide.
      const t0f = Date.now(); const via = []; let items = [], ferr = '';
      try { items = await fetchFeed({ ...f, max: 5 }, via); } catch (e) { ferr = String((e && e.message) || e).slice(0, 120); }
      let rstat = null;
      if (fb && fb.refresh) {
        try {
          const d2 = await refreshDigest(env, { persist: false });
          rstat = { status: d2.status || null, err: d2.err || null, round: d2.round || null, counts: Object.fromEntries(Object.entries(d2.feeds || {}).map(([k, v]) => [k, (v || []).length])) };
        } catch (e) { rstat = { error: String((e && e.message) || e).slice(0, 160) }; }
      }
      let dstat = null;
      try { const d = await storeGet(env, 'digest', 'json'); if (d) dstat = { at: d.at, status: d.status || null, per_feed: Object.fromEntries(Object.entries(d.feeds || {}).map(([k, v]) => [k, (v || []).length])) }; } catch {}
      return jsonOk({ source: f.id, url: f.url, served: via.served || null, tried: via, ms: Date.now() - t0f, err: ferr, items: items.map((i) => ({ title: i.t, ts: i.ts, at: i.ts ? new Date(i.ts).toISOString() : null, age: ageLabel(i.ts) })), digest: dstat, refresh: rstat }, origin);
    }
    // Owner-only probe: how long does a line come out at, with which style line. No message is sent.
    if (new URL(request.url).pathname === '/admin/tts-probe' && request.method === 'POST') {
      const ta = await requireAuth(request, env, origin);
      if (ta.error) return ta.error;
      if (!isAdminEmail(env, ta.user.email)) return jsonError(403, 'admins only', origin, 'permission_error');
      let tb3 = {}; try { tb3 = await request.json(); } catch (e) {}
      const ttext2 = String((tb3 && tb3.text) || 'أهلاً بيك يا شنودة، ده صوتي الجديد.').slice(0, 600);
      const t0p = Date.now();
      const sp = await synthSpeech(env, ttext2, 'ar', { voice: String((tb3 && tb3.voice) || ''), style: (tb3 && tb3.style !== undefined) ? String(tb3.style) : undefined });
      const ms = Date.now() - t0p;
      if (!sp) return jsonError(503, 'tts unavailable', origin);
      let secs = 0;
      try {
        const dv = new DataView(sp.bytes.buffer, sp.bytes.byteOffset, sp.bytes.byteLength);
        if (dv.getUint32(0, false) === 0x52494646) { const br = dv.getUint32(28, true), ds = dv.getUint32(40, true); if (br > 0) secs = Math.round((ds / br) * 10) / 10; }
      } catch (e) {}
      return jsonOk({ engine: sp.engine, mime: sp.mime, bytes: sp.bytes.length, seconds: secs, ms, chars: ttext2.length }, origin);
    }
    // Owner-only: run one of the bot's signed self-test paths from here, so a test comes from the bot.
    if (new URL(request.url).pathname === '/admin/bot-selftest' && request.method === 'POST') {
      const ba = await requireAuth(request, env, origin);
      if (ba.error) return ba.error;
      if (!isAdminEmail(env, ba.user.email)) return jsonError(403, 'admins only', origin, 'permission_error');
      let bb = {}; try { bb = await request.json(); } catch (e) {}
      const bpath = String((bb && bb.path) || '/selftest/stream');
      if (!bpath.startsWith('/selftest/')) return jsonError(400, 'only selftest paths', origin);
      const bbody = JSON.stringify((bb && bb.body) || {});
      const bts = String(Math.floor(Date.now() / 1000));
      const bsig = await hmacHex(String(env.BOT_SECRET || ''), bts + '.' + await sha256Hex(bbody));
      const bh = { 'content-type': 'application/json', 'x-mz-bot': bts + '.' + bsig };
      let br = null;
      try { if (env.BOT && typeof env.BOT.fetch === 'function') br = await env.BOT.fetch(new Request('https://bot' + bpath, { method: 'POST', headers: bh, body: bbody })); } catch (e) { br = null; }
      if (!br) { try { br = await fetch('https://modrek-telegram.shenoudaemadofficialpage.workers.dev' + bpath, { method: 'POST', headers: bh, body: bbody }); } catch (e) { br = null; } }
      if (!br) return jsonError(502, 'bot unreachable', origin);
      return jsonOk({ status: br.status, bot: (await br.text()).slice(0, 800) }, origin);
    }
    // Owner-triggered voice note from the bot itself: the engine signs the call because it holds the
    // bot secret, so the note comes from the bot's own chat, not from an outside script.
    if (new URL(request.url).pathname === '/admin/voice-selftest' && request.method === 'POST') {
      const va = await requireAuth(request, env, origin);
      if (va.error) return va.error;
      if (!isAdminEmail(env, va.user.email)) return jsonError(403, 'admins only', origin, 'permission_error');
      let vb2 = {}; try { vb2 = await request.json(); } catch (e) {}
      const vtext = String((vb2 && vb2.text) || 'أهلاً يا شنودة، ده صوتي الجديد.').slice(0, 220);
      const vbody = JSON.stringify({ text: vtext, mode: String((vb2 && vb2.mode) || '') });
      const vts = String(Math.floor(Date.now() / 1000));
      const vsig = await hmacHex(String(env.BOT_SECRET || ''), vts + '.' + await sha256Hex(vbody));
      const vhdrs = { 'content-type': 'application/json', 'x-mz-bot': vts + '.' + vsig };
      let vr = null;
      try { if (env.BOT && typeof env.BOT.fetch === 'function') vr = await env.BOT.fetch(new Request('https://bot/selftest/voice', { method: 'POST', headers: vhdrs, body: vbody })); } catch (e) { vr = null; }
      if (!vr) { try { vr = await fetch('https://modrek-telegram.shenoudaemadofficialpage.workers.dev/selftest/voice', { method: 'POST', headers: vhdrs, body: vbody }); } catch (e) { vr = null; } }
      if (!vr) return jsonError(502, 'bot unreachable', origin);
      return jsonOk({ status: vr.status, bot: (await vr.text()).slice(0, 600) }, origin);
    }
    { const ap = new URL(request.url).pathname; if (ap === '/admin/security-report' || ap === '/admin/block' || ap === '/admin/unblock' || ap === '/admin/blocks' || ap === '/admin/notify-test') return handleSecurityRoutes(request, env, origin, AUTHDEPS, ap); if (ap.startsWith('/billing/')) return handleBilling(request, env, origin, AUTHDEPS, ap); if (ap.startsWith('/admin/')) return handleAdmin(request, env, origin, AUTHDEPS, ap); if (ap === '/flags' && request.method === 'GET') return jsonOk(await getFlags(env), origin); }
    if (request.method === 'GET') {
      const u = new URL(request.url);
      if (u.pathname === '/health') return jsonOk(await publicHealth(env), origin);
      // The model and provider inventory is internal: it answers only the owner's admin session and
      // looks like any other unknown path to everyone else.
      if (u.pathname === '/v1/providers') { const pa = await requireAuth(request, env, origin); if (pa.error || !isAdminEmail(env, pa.user.email)) return jsonError(404, 'not_found', origin, 'invalid_request_error'); try { env.__cool = await sharedCooldowns(env); } catch (e) {} return jsonOk(describeProviders(env), origin); }
      // Public: the two answer classes the product offers, never the provider inventory. A class with
      // no live model says so, so the UI can show Not configured instead of failing a send.
      if (u.pathname === '/v1/models') {
        try { env.__cool = await sharedCooldowns(env); } catch (e) {}
        const cool = env.__cool || {};
        const live = (t) => modelsFor(env, { tier: t }).filter((m) => !(Number(cool[m.key]) > Date.now())).length;
        const tiers = [{ id: 'fast', label: 'سريع' }, { id: 'strong', label: 'قوي' }].map((t) => {
          const n = live(t.id);
          return { id: t.id, label: t.label, available: n > 0, models: n };
        });
        const def = tiers.find((t) => t.id === 'fast' && t.available) ? 'fast' : (tiers.find((t) => t.available) || {}).id || 'none';
        return new Response(JSON.stringify({ tiers, default: def }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(origin) } });
      }
      // Documents: a text file in, chunks out, retrievable by question. The user must be signed in,
      // the type and size are checked before anything is stored, and what comes back out is data.
      if (u.pathname === '/v1/files' && request.method === 'GET') {
        const fuid = await authOptional(request, env);
        if (!fuid) return jsonError(401, 'محتاج تسجل دخول', origin, 'auth_error');
        return jsonOk({ files: await listDocs(env, fuid), limits: { maxChars: MAX_CHARS, types: ['txt', 'md', 'csv', 'json', 'html'] } }, origin);
      }
      if (u.pathname === '/v1/now') {
        try { env.__cool = await sharedCooldowns(env); } catch (e) {}
        const cool = env.__cool || {};
        const free = (k) => !(Number(cool[k]) > Date.now());
        let model = '', provider = '';
        const fast = GEMINI_ORDER.filter((o2) => !o2.strong).find((o2) => free('gemini:' + o2.m));
        const strong = GEMINI_ORDER.filter((o2) => o2.strong).find((o2) => free('gemini:' + o2.m));
        const gq = GROQ_MODELS.find((m) => free('groq:' + m));
        const orm = OR_MODELS.find((m) => free('openrouter:' + m));
        if (fast) { model = fast.m; provider = 'gemini'; }
        else if (strong) { model = strong.m; provider = 'gemini'; }
        else if (gq) { model = gq; provider = 'groq'; }
        else if (orm) { model = orm; provider = 'openrouter'; }
        else { model = ''; provider = 'none'; }
        return new Response(JSON.stringify({ model: 'Modrek Pro' }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(origin) } });
      }
      if (u.pathname === '/ai-status') {
        if (rateHit('st:' + (request.headers.get('CF-Connecting-IP') || 'unknown'), 6)) return jsonError(429, 'حاول بعد دقيقة', origin, 'rate_limit_error');
        if (env.GROQ_API_KEY) return jsonOk({ ok: true, ai: true }, origin);
        // Text is gateway-only now; a Workers AI ping here used to spend image neurons.
        try {
          if (await geminiChat(env, [{ role: 'user', content: 'hi' }], 5, false)) return jsonOk({ ok: true, ai: true }, origin);
          if (env.OPENROUTER_API_KEY) return jsonOk({ ok: true, ai: true }, origin);
          return jsonError(429, 'خلص الحد اليومي المجاني', origin, 'daily_limit_error');
        } catch (e) {
          return jsonOk({ ok: true, ai: false }, origin);
        }
      }
      if (u.pathname === '/auth/session') {
        const a = await requireAuth(request, env, origin);
        if (a.error) return a.error;
        return jsonOk({ user: { name: a.user.name, email: a.user.email, picture: a.user.picture }, is_admin: isAdminEmail(env, a.user.email), flags: await getFlags(env) }, origin);
      }
      if (u.pathname === '/connections') return handleConnectionsList(request, env, origin, AUTHDEPS);
      if (u.pathname === '/agent/log') {
        const a = await requireAuth(request, env, origin);
        if (a.error) return a.error;
        return jsonOk({ actions: await listActionLog(env, a.user.id, Number(u.searchParams.get('limit')) || 50) }, origin);
      }
      if (u.pathname === '/connect/google/callback') return handleConnectCallback(request, env, 'google', AUTHDEPS);
      if (u.pathname === '/connect/github/callback') return handleConnectCallback(request, env, 'github', AUTHDEPS);
      { const m = u.pathname.match(/^\/connect\/([a-z]+)\/callback$/); if (m) return handleConnectCallback(request, env, m[1], AUTHDEPS); }
      if (u.pathname === '/sync/data') return handleSyncGet(request, env, origin);
      if (u.pathname === '/sites') {
        const sa = await requireAuth(request, env, origin);
        if (sa.error) return sa.error;
        const origin0 = new URL(request.url).origin;
        const rows = await listSites(env, sa.user.id);
        return jsonOk({ sites: rows.map((r) => ({ ...r, url: origin0 + '/s/' + r.slug })) }, origin);
      }
      if (u.pathname === '/device/status') {
        const a = await requireAuth(request, env, origin);
        if (a.error) return a.error;
        const owner = await userIdForChat(env, String(env.OWNER_CHAT || ''));
        if (!owner || owner !== a.user.id) return jsonOk({ reachable: false, enrolled: false, online: false, last_seen: null, commands: [] }, origin);
        const status = await laptopStatus(env);
        return jsonOk({ reachable: status.ok, enrolled: status.ok, online: status.online,
          last_seen: status.last_seen === null ? null : new Date(status.last_seen).toISOString(),
          label: null, commands: [] }, origin);
      }
      if (u.pathname === '/watches') {
        const a = await requireAuth(request, env, origin);
        if (a.error) return a.error;
        return jsonOk({ watches: await websiteWatchList(env, a.user.id) }, origin);
      }
      if (u.pathname === '/memory') return handleMemory(request, env, origin, '/memory');
      if (u.pathname === '/facts-status' && env.DB) {
        const t0 = Date.now(); const d = await refreshFacts(env);
        return new Response(JSON.stringify({ ms: Date.now() - t0, lines: d.lines }), { headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) } });
      }
      if (u.pathname === '/trends-status' && env.DB) {
        const t0 = Date.now(); const d = await refreshTrends(env);
        return new Response(JSON.stringify({ ms: Date.now() - t0, status: d.status, counts: Object.fromEntries(Object.entries(d.items).map(([k, v]) => [k, v.length])) }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
      if (u.pathname === '/news-search') {
        const q = (u.searchParams.get('q') || '').slice(0, 80);
        let lines = [], err = ''; try { lines = q ? await liveNewsSearch(q) : []; } catch (e) { err = String((e && e.message) || e); }
        return new Response(JSON.stringify({ q, lines, err }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
      if (u.pathname === '/news-status' && env.DB) {
        const d = await storeGet(env, 'digest', 'json');
        // Every configured source is listed, working or not: a source that stopped has to be visible in the
        // count, not missing from it. Three failed rounds in a row is labelled متدهور.
        const fs = (d && d.fails) || {};
        const sources = FEEDS.map((f) => {
          const n = ((d && d.feeds && d.feeds[f.id]) || []).length;
          const fc = fs[f.id] || 0;
          return {
            id: f.id,
            name: f.name,
            group: f.group,
            items: n,
            fails: fc,
            state: fc >= 3 ? 'متدهور' : n ? 'سليم' : 'متوقف',
            lastOk: d && d.okAt && d.okAt[f.id] ? new Date(d.okAt[f.id]).toISOString() : null,
          };
        });
        return new Response(JSON.stringify(d ? {
          updated: new Date(d.at).toISOString(),
          total: FEEDS.length,
          working: sources.filter((s) => s.state === 'سليم').length,
          degraded: sources.filter((s) => s.state === 'متدهور').length,
          sources,
          status: d.status,
          counts: Object.fromEntries(Object.entries(d.feeds).map(([k, v]) => [k, v.length])),
        } : { empty: true, total: FEEDS.length, sources }), {
          headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) },
        });
      }
      if (u.pathname === '/reminders' || u.pathname === '/reminders/due') {
        const ra = await requireAuth(request, env, origin);
        if (ra.error) return ra.error;
        const ruid = ra.user.id;
        if (u.pathname === '/reminders') return jsonOk({ reminders: await listReminders(env, ruid) }, origin);
        return jsonOk({ due: await takeDueForUser(env, ruid) }, origin);
      }
      return new Response(JSON.stringify({ ok: true, service: 'modrek-ai' }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
      });
    }
    if (request.method === 'PUT') {
      const pu = new URL(request.url);
      if (pu.pathname === '/sync/data') return handleSyncPut(request, env, origin);
      return jsonError(405, 'Method not allowed', origin, 'invalid_request_error');
    }
    if (request.method !== 'POST') {
      return jsonError(405, 'Method not allowed', origin, 'invalid_request_error');
    }

    const reqUrl = new URL(request.url);
    // retired tooling and unknown API paths must not fall through to a handler
    if (reqUrl.pathname.startsWith('/v1/ops') || reqUrl.pathname === '/v1/bench') return jsonError(404, 'not_found', origin);
    // Ops: clear every provider cooldown after a burst, so the pool is not benched on stale health data.
    // Ops: run text through the real streaming path (liveSSE) and return what a user would see.
    // Ops: run the real agent loop for a real user with real tools (read-only tests). Guarded by the ops key.
    if (reqUrl.pathname === '/auth/google') return handleAuthGoogle(request, env, origin);
    if (reqUrl.pathname === '/auth/register') return handlePwAuth(request, env, origin, 'register');
    if (reqUrl.pathname === '/auth/login') return handlePwAuth(request, env, origin, 'login');
    if (reqUrl.pathname === '/connect/google/start') return handleConnectStart(request, env, origin, 'google', AUTHDEPS);
    if (reqUrl.pathname === '/connect/github/start') return handleConnectStart(request, env, origin, 'github', AUTHDEPS);
    { const m = reqUrl.pathname.match(/^\/connect\/([a-z]+)\/start$/); if (m) return handleConnectStart(request, env, origin, m[1], AUTHDEPS); }
    if (reqUrl.pathname === '/connections/disconnect') return handleDisconnect(request, env, origin, AUTHDEPS);
    { const am = reqUrl.pathname.match(/^\/agent\/actions\/([\w-]+)\/(confirm|cancel)$/); if (am) return handleActionDecision(request, env, origin, AUTHDEPS, am[1], am[2] === 'confirm'); }
    if (reqUrl.pathname === '/bot/link/code') {
      const a = await requireAuth(request, env, origin);
      if (a.error) return a.error;
      const c = await issueLinkCode(env, a.user.id, 'telegram');
      if (!c) return jsonError(500, 'تعذّر إنشاء الكود', origin, 'api_error');
      return jsonOk(c, origin);
    }
    // Telegram Mini App sign-in: the bot worker verifies initData with the bot token and signs this call.
    // Nothing here trusts the body on its own: no valid bot signature, no session.
    if (reqUrl.pathname === '/bot/telegram-login' && request.method === 'POST') {
      const raw = await request.clone().text();
      if (!(await botCallOk(request, env, raw))) return jsonError(403, 'forbidden', origin, 'auth_error');
      let b = {}; try { b = JSON.parse(raw || '{}'); } catch (e) { b = {}; }
      const tgId = String(b.tg_id || '').slice(0, 24);
      if (!/^\d{3,20}$/.test(tgId)) return jsonError(400, 'tg_id is required', origin, 'invalid_request_error');
      if (!env.DB || !env.SESSION_SECRET) return jsonError(503, 'خدمة الحسابات غير متاحة الآن', origin, 'auth_error');
      await ensureAdminSchema(env);
      const col = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('users') WHERE name = 'tg_id'").first();
      if (!col) await env.DB.prepare('ALTER TABLE users ADD COLUMN tg_id TEXT').run();
      let user = await env.DB.prepare('SELECT id, email, name, picture, disabled FROM users WHERE tg_id = ?').bind(tgId).first();
      let created = false;
      if (!user) {
        const id = crypto.randomUUID();
        const email = 'tg' + tgId + '@telegram.modrek';
        const name = String(b.first_name || 'صاحب مُدرِك').slice(0, 60);
        // google_sub is NOT NULL in this schema; a telegram account gets its own placeholder key.
        await env.DB.prepare("INSERT INTO users (id, tg_id, google_sub, email, name, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))").bind(id, tgId, 'tg:' + tgId, email, name).run();
        user = await env.DB.prepare('SELECT id, email, name, picture, disabled FROM users WHERE id = ?').bind(id).first();
        created = true;
      } else {
        try { await env.DB.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").bind(user.id).run(); } catch (e) {}
      }
      if (!user) return jsonError(500, 'تعذّر إنشاء الحساب', origin, 'auth_error');
      if (user.disabled) return jsonError(403, 'هذا الحساب موقوف. تواصل مع المسؤول.', origin, 'permission_error');
      const blk = await isBlocked(env, user.id);
      if (blk.blocked) return jsonError(403, 'الحساب ده محجوب: ' + blk.reason, origin, 'account_blocked');
      const now = Math.floor(Date.now() / 1000);
      const token = await signSession({ uid: user.id, iat: now, exp: now + SESSION_TTL_SEC }, env.SESSION_SECRET);
      let ent = null; try { ent = await entitlement(env, user.id); } catch (e) { ent = null; }
      return jsonOk({ token, created, user: { id: user.id, name: user.name, email: user.email }, tier: (ent && ent.tier) || 'free', limits: { replies_per_day: dailyLimit(ent) } }, origin);
    }
    if (reqUrl.pathname.startsWith('/bot/')) return handleBotRoute(request, env, origin, reqUrl.pathname);
    if (reqUrl.pathname === '/reminders/delete' && request.method === 'POST') {
      const ra = await requireAuth(request, env, origin);
      if (ra.error) return ra.error;
      let rb = {}; try { rb = await request.json(); } catch (e) {}
      return jsonOk(await deleteReminder(env, ra.user.id, rb.id), origin);
    }
    if (reqUrl.pathname === '/sites' && request.method === 'POST') {
      const sa = await requireAuth(request, env, origin);
      if (sa.error) return sa.error;
      let sb = {}; try { sb = await request.json(); } catch (e) {}
      // Either finished html, or the pieces of a page for the house template to lay out.
      const html = sb.html || (sb.page ? renderPage(sb.page) : '');
      const title = sb.title || (sb.page && (sb.page.title || sb.page.headline)) || 'صفحة';
      const made = await createSite(env, sa.user.id, title, html);
      if (!made.ok) return jsonError(400, made.error === 'too_big' ? 'الصفحة كبيرة أوي' : 'الصفحة فاضية', origin, 'invalid_request_error');
      return jsonOk({ slug: made.slug, url: new URL(request.url).origin + '/s/' + made.slug }, origin);
    }
    if (reqUrl.pathname === '/sites/build' && request.method === 'POST') {
      const sa = await requireAuth(request, env, origin);
      if (sa.error) return sa.error;
      let sb = {}; try { sb = await request.json(); } catch (e) {}
      const prompt = String(sb.prompt || '').trim().slice(0, 800);
      if (prompt.length < 4) return jsonError(400, 'اكتب اللي عايزه الأول', origin, 'invalid_request_error');
      let pieces = null;
      try { pieces = await buildPagePieces(env, prompt); } catch (e) { pieces = null; }
      // No echo page, ever: if the writing step fails, say so and publish nothing.
      if (!pieces || !(pieces.title || pieces.headline)) return jsonError(503, 'مش قادر أكتب الصفحة دلوقتي. جرّب تاني بعد شوية.', origin, 'api_error');
      const made = await createSite(env, sa.user.id, pieces.title || pieces.headline, renderPage(pieces));
      if (!made.ok) return jsonError(400, 'مقدرتش أعمل الصفحة', origin, 'api_error');
      return jsonOk({ slug: made.slug, url: new URL(request.url).origin + '/s/' + made.slug, title: pieces.title || pieces.headline, ask: pieces.askLine || '' }, origin);
    }
    if (reqUrl.pathname === '/sites/delete' && request.method === 'POST') {
      const sa = await requireAuth(request, env, origin);
      if (sa.error) return sa.error;
      let sb = {}; try { sb = await request.json(); } catch (e) {}
      return jsonOk(await deleteSite(env, sa.user.id, sb.slug), origin);
    }
    if (['/watches', '/watches/delete', '/watches/state'].includes(reqUrl.pathname)) {
      const a = await requireAuth(request, env, origin);
      if (a.error) return a.error;
      let b;
      try { b = await request.json(); } catch { return jsonError(400, 'بيانات المراقبة مش مكتملة', origin); }
      try {
        if (reqUrl.pathname === '/watches') {
          const chat = await env.DB.prepare('SELECT chat_id FROM bot_links WHERE user_id = ? LIMIT 1').bind(a.user.id).first();
          if (!chat?.chat_id) return jsonError(400, 'اربط المحادثة بحسابك الأول', origin);
          return jsonOk({ watch: await websiteWatchCreate(env, a.user.id, chat.chat_id, b) }, origin);
        }
        return jsonOk(await websiteWatchChange(env, a.user.id, b, reqUrl.pathname.endsWith('/delete')), origin);
      } catch { return jsonError(400, 'مقدرتش أعمل التغيير ده', origin); }
    }
    if (reqUrl.pathname === '/memory' || reqUrl.pathname.startsWith('/memory/')) return handleMemory(request, env, origin, reqUrl.pathname);
    if (reqUrl.pathname === '/account/delete') return handleAccountDelete(request, env, origin);
    if (reqUrl.pathname === '/account/logout-all') return handleLogoutAll(request, env, origin);
    // Vision: read a photo or screenshot the user sends. Gemini handles images on the free tier.
    if (reqUrl.pathname === '/v1/vision' && request.method === 'POST') {
      { const g = await gatePaid(request, env, origin); if (g) return g; }
      const b = await request.json().catch(() => ({}));
      let img = String(b.image || '');
      let mime = String(b.mime || 'image/jpeg');
      const dm = img.match(/^data:([^;]+);base64,([\s\S]*)$/);
      if (dm) { mime = dm[1]; img = dm[2]; }
      if (img.length < 100) return jsonError(400, 'image is required', origin, 'invalid_request_error');
      if (img.length > 6000000) return jsonError(400, 'الصورة كبيرة أوي، جرّب صورة أصغر من ٤ ميجا', origin, 'invalid_request_error');
      if (!env.GEMINI_API_KEY) return jsonError(503, 'قراءة الصور مش متاحة دلوقتي', origin, 'api_error');
      const ask = String(b.prompt || '').trim() || 'وصف اللي في الصورة بالتفصيل.';
      const sys = 'أنت مساعد بيقرا الصور. ردّ بالعامية المصرية، قول اللي شايفه بالظبط، ولو حاجة مش واضحة قول إنها مش واضحة ومتألفش.';
      const call = async (model) => {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GEMINI_API_KEY },
          body: JSON.stringify({ model, messages: [{ role: 'system', content: sys }, { role: 'user', content: [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + img } }] }], max_tokens: 900 }),
        });
        if (!r.ok) return { err: r.status, body: (await r.text()).slice(0, 200) };
        const j = await r.json().catch(() => ({}));
        const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
        return t ? { text: String(t), model } : { err: 'empty', body: '' };
      };
      let out = await call('gemini-3.5-flash-lite');
      if (!out.text) out = await call('gemini-3.1-flash-lite');
      if (!out.text) return jsonError(503, 'مقدرتش أقرا الصورة دلوقتي — جرّب تاني بعد شوية', origin, 'api_error');
      return jsonOk({ text: stripMetaLines(stripForeign(out.text)).trim(), model: out.model }, origin);
    }
    // Documents: read a PDF or text file the user sends. Gemini reads PDFs natively on the free tier.
    if (reqUrl.pathname === '/v1/doc' && request.method === 'POST') {
      { const g = await gatePaid(request, env, origin); if (g) return g; }
      const b = await request.json().catch(() => ({}));
      let data = String(b.file || b.image || '');
      let mime = String(b.mime || 'application/pdf');
      const dm = data.match(/^data:([^;]+);base64,([\s\S]*)$/);
      if (dm) { mime = dm[1]; data = dm[2]; }
      if (data.length < 20) return jsonError(400, 'file is required', origin, 'invalid_request_error');
      if (data.length > 12000000) return jsonError(400, 'الملف كبير أوي — أقصى حجم ٨ ميجا', origin, 'invalid_request_error');
      if (!env.GEMINI_API_KEY) return jsonError(503, 'قراءة الملفات مش متاحة دلوقتي', origin, 'api_error');
      const ask = String(b.prompt || '').trim() || 'لخص الملف ده في نقاط قصيرة.';
      const sys = 'أنت مساعد بيقرا مستندات. ردّ بالعامية المصرية. انقل الأرقام والتواريخ زي ما هي بالظبط من المستند، ولو حاجة مش موجودة فيه قول إنها مش موجودة ومتألفش.';
      const parts = [];
      if (/^text\//.test(mime)) {
        let txt = '';
        try { txt = decodeURIComponent(escape(atob(data))); } catch (e) { txt = atob(data); }
        parts.push({ text: 'المستند:\n' + txt.slice(0, 60000) + '\n\nالسؤال: ' + ask });
      } else {
        parts.push({ inline_data: { mime_type: mime, data } });
        parts.push({ text: ask });
      }
      const callDoc = async (model) => {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts }], generationConfig: { maxOutputTokens: 1200 } }),
        });
        if (!r.ok) return { err: r.status, body: (await r.text()).slice(0, 200) };
        const j = await r.json().catch(() => ({}));
        const c = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
        const t = Array.isArray(c) ? c.map((x) => x.text || '').join('').trim() : '';
        return t ? { text: t, model } : { err: 'empty', body: '' };
      };
      let out = await callDoc('gemini-3.5-flash-lite');
      if (!out.text) out = await callDoc('gemini-3.1-flash-lite');
      if (!out.text) return jsonError(503, 'مقدرتش أقرا الملف دلوقتي — جرّب تاني بعد شوية', origin, 'api_error');
      return jsonOk({ text: stripMetaLines(stripForeign(out.text)).trim(), model: out.model }, origin);
    }
    if (reqUrl.pathname === '/v1/images') {
      const ipi = request.headers.get('CF-Connecting-IP') || 'unknown';
      const nowi = Date.now();
      let bi = rateBuckets.get('img:' + ipi);
      if (!bi || nowi - bi.start > 60000) { bi = { start: nowi, count: 0 }; rateBuckets.set('img:' + ipi, bi); }
      if (++bi.count > 10) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
      const ibRaw = await request.clone().text();
      let imgBot = false;
      if (ibRaw && await botCallOk(request, env, ibRaw)) {
        request.__bot = true;
        const trip = await botCapTrip(env, origin);
        if (trip) return trip;
        imgBot = true;
      }
      let ib;
      try { ib = ibRaw ? JSON.parse(ibRaw) : {}; } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
      const prompt = String((ib && ib.prompt) || '').slice(0, 1000).trim();
      if (!prompt) return jsonError(400, 'prompt is required', origin, 'invalid_request_error');
      {
        const q = String((ib && ib.quality) || '').toLowerCase();
        const wantsUltra = ['ultra', 'best'].includes(q);
        const wantsPro = ['pro', 'high'].includes(q);
        if ((wantsUltra || wantsPro) && !imgBot) {
          const ent = await maxEnt(request, env);
          if (wantsUltra && !hasMax(ent)) return jsonError(402, MAX_FEATURE_MSG, origin, 'max_locked');
          if (!wantsUltra && !hasPro(ent)) return jsonError(402, PRO_FEATURE_MSG, origin, 'pro_locked');
        }
      }
      let capId = 'ip:' + ipi;
      try { const au = await authOptional(request, env); if (au) capId = 'u:' + (typeof au === 'object' ? (au.id || au.user_id || JSON.stringify(au).slice(0, 40)) : au); } catch (e) { /* ip fallback */ }
      return handleImage(env, prompt, ib, origin, capId);
    }
    if (reqUrl.pathname === '/v1/tts') {
      const ttsRaw = await request.clone().text();
      const ttsGate = await gatePaid(request, env, origin, ttsRaw);
      if (ttsGate) return ttsGate;
      const ttsBot = request.__bot === true;
      const ipt = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (rateHit('tts:' + ipt, 90)) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
      let tb;
      try { tb = ttsBot ? JSON.parse(ttsRaw) : await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
      const ttext = String((tb && tb.text) || '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '').slice(0, 600).trim();
      if (!ttext) return jsonError(400, 'text is required', origin, 'invalid_request_error');
      const tlang = tb && tb.lang === 'en' ? 'en' : 'ar';
      const tvoice = String((tb && tb.voice) || '').slice(0, 20).trim();
      const tformat = String((tb && tb.format) || '').slice(0, 8).toLowerCase();
      const tstyle = (tb && tb.style !== undefined) ? String(tb.style).slice(0, 400) : undefined;
      const speech = await synthSpeech(env, ttext, tlang, { voice: tvoice, format: tformat, style: tstyle });
      if (!speech) return jsonError(503, 'النطق غير متاح الآن', origin, 'api_error');
      return new Response(speech.bytes, {
        headers: { 'Content-Type': speech.mime, 'X-TTS-Engine': speech.engine, 'Cache-Control': 'no-store', ...corsHeaders(origin) },
      });
    }
    if (reqUrl.pathname === '/v1/transcribe') {
      if (hasMax(await maxEnt(request, env))) return handleTranscribe(request, env, origin);
      // The Telegram bot calls this with no user session: it signs the call instead of sending a token.
      const rawBody = await request.clone().text();
      if (await botCallOk(request, env, rawBody)) {
        request.__bot = true;
        const trip = await botCapTrip(env, origin);
        if (trip) return trip;
        let pre = null;
        try { pre = JSON.parse(rawBody); } catch (e) { pre = null; }
        return handleTranscribe(request, env, origin, pre);
      }
      return jsonError(402, MAX_FEATURE_MSG, origin, 'max_locked');
    }

    // basic per-IP rate limit (per isolate, best effort)
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const now = Date.now();
    let b = rateBuckets.get(ip);
    if (!b || now - b.start > 60000) {
      b = { start: now, count: 0 };
      rateBuckets.set(ip, b);
    }
    if (++b.count > RATE_LIMIT) {
      return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
    }

    const len = Number(request.headers.get('Content-Length') || 0);
    if (len > MAX_BODY) return jsonError(413, 'الطلب كبير جداً', origin, 'request_too_large');

    let chatBot = false;
    {
      const chatRaw = await request.clone().text();
      if (chatRaw && await botCallOk(request, env, chatRaw)) {
        request.__bot = true;
        const trip = await botCapTrip(env, origin);
        if (trip) return trip;
        chatBot = true;
      }
    }
    let body;
    let rawChatBody = '';
    try {
      rawChatBody = await request.text();
      body = JSON.parse(rawChatBody);
    } catch {
      return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error');
    }
    if (!body || !Array.isArray(body.messages) || !body.messages.length) {
      return jsonError(400, 'messages is required', origin, 'invalid_request_error');
    }

    let msgs = trimContext(toOpenAIMessages(body));
    // What he actually wrote, kept before the engine appends any instruction for the model. The
    // deterministic answers below (greeting, identity, price, arithmetic) judge his words, not the prompt.
    // The client marks an attached file with a bracketed line in the same message. That line is Arabic,
    // and reading the language off it made an English question look Arabic and answer in Arabic. His own
    // words decide the language; the file marker is dropped before anything judges them.
    const userRawAll = String((msgs[msgs.length - 1] || {}).content || '').trim();
    const userRaw = userRawAll.replace(/\[(?:ملف مرفوع|ملف|نهاية الملف)[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim() || userRawAll;
    // A caller may ask for one answer class by name ('fast' or 'strong'); anything else keeps the
    // automatic choice, so an old client never changes behaviour.
    const tierReq = String((body && body.tier) || '').toLowerCase();
    const hard = tierReq === 'strong' ? true : (tierReq === 'fast' ? false : isHard(msgs));
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') {
      return jsonError(400, 'A user message is required', origin, 'invalid_request_error');
    }
    const reqMax = Math.max(Number(body.max_tokens) || 512, 1);
    const light = reqMax <= LIGHT_MAX_TOKENS;
    let maxTokens = body.detail === true ? Math.min(reqMax, 2600) : Math.min(reqMax, MAX_OUTPUT_TOKENS);
    // An Arabic answer that stops mid-sentence is a defect he sees: leave room for the whole reply even
    // when the caller asked for a small budget.
    if (wantsArabicQuality(msgs)) maxTokens = Math.max(maxTokens, 2600);
    const wantsStream = body.stream === true;
    // Max is a paid tier; everyone else gets a fixed number of free replies per Cairo day.
    // Every user-facing reply counts, light or not. The only uncounted calls are the two invisible
    // plumbing helpers, matched by their exact shapes so the exemption cannot be used for real chat.
    {
      const bm = String(body.model || '');
      const maxReq = bm === MAX_MODEL || body.agent === true;
      const sysTxt = typeof body.system === 'string' ? body.system : (Array.isArray(body.system) ? body.system.map((s) => (s && s.text) || '').join(' ') : '');
      const lastU = String((((body.messages || []).slice().reverse().find((m) => m && m.role === 'user') || {}).content) || '');
      const auxTitle = bm === 'claude-haiku-5-5' && reqMax <= 40 && lastU.startsWith('اكتب عنواناً');
      const auxImgPrompt = bm === 'claude-haiku-5-5' && reqMax <= 320 && sysTxt.startsWith('حوّل طلب المستخدم');
      const countable = !maxReq && !auxTitle && !auxImgPrompt && bm !== 'modrek-code' && body.strong !== true;
      if (chatBot) {
        // The bot speaks for the owner, so it gets the widest context and no reply quota.
        request.__ctxBudget = BILLING_CONFIG.ctxMaxChars;
        // A Telegram chat is metered per person, not per bot: the bot names the Telegram user inside the
        // signed body. Every model is open, so the only ceilings are a per-minute limit and a daily cap
        // on the expensive tiers.
        const tgId = String((body && body.tg_user) || '').trim();
        if (/^\d{3,20}$/.test(tgId)) {
          const minLimit = Number(env.TG_MIN_LIMIT || 12) || 12;
          if (rateHit('tgu:' + tgId, minLimit)) return jsonError(429, 'هدّي شوية — بعتّ رسايل كتير في الدقيقة. استنى دقيقة وجرّب تاني.', origin, 'rate_limit_error');
          if (maxReq || bm === 'modrek-code') {
            const dayCap = Number(env.TG_MAX_DAY || 40) || 40;
            let okCap = true;
            try { okCap = await takeFree(env, 'tgmax:' + tgId, dayCap); } catch (e) { okCap = true; }
            if (!okCap) {
              console.log(JSON.stringify({ mz_tg_cap: { window: 'day', max: dayCap, tg: tgId.slice(0, 6) } }));
              return jsonError(429, 'خلصت حد موديل Max والكود النهاردة (' + dayCap + ' طلب). هيرجع بكرة، والموديلات التانية شغالة عادي.', origin, 'tg_daily_cap');
            }
          }
        }
      } else if (maxReq || countable || body.csagent === true || body.maxfeat) {
        const guid = await authOptional(request, env);
        let ent = null;
        if (guid) { try { ent = await entitlement(env, guid); } catch (e) { ent = null; } }
        const tier = (ent && ent.tier) || 'free';
        // Per-person limit: keyed on the account, not the IP, so a shared carrier NAT never throttles a whole building.
        if (guid && rateHit('u:' + guid, 40)) return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
        request.__ctxBudget = tier === 'max' ? BILLING_CONFIG.ctxMaxChars : tier === 'pro' ? BILLING_CONFIG.ctxProChars : BILLING_CONFIG.ctxFreeChars;
        if (guid) { const blk = await isBlocked(env, guid); if (blk.blocked) return jsonError(403, 'الحساب ده محجوب: ' + blk.reason, origin, 'account_blocked'); }
        // Telegram accounts have every model, so the only ceiling is the provider budget: a per-minute
        // rate limit for everything and a daily cap on the expensive tiers (Max and Code).
        if (ent && ent.telegram && guid) {
          const minLimit = Number(env.TG_MIN_LIMIT || 12) || 12;
          if (rateHit('tgu:' + guid, minLimit)) return jsonError(429, 'هدّي شوية — بعتّ رسايل كتير في الدقيقة. استنى دقيقة وجرّب تاني.', origin, 'rate_limit_error');
          if (maxReq || bm === 'modrek-code') {
            const dayCap = Number(env.TG_MAX_DAY || 40) || 40;
            let okCap = true;
            try { okCap = await takeFree(env, 'tgmax:' + guid, dayCap); } catch (e) { okCap = true; }
            if (!okCap) {
              console.log(JSON.stringify({ mz_tg_cap: { window: 'day', max: dayCap, uid: String(guid).slice(0, 8) } }));
              return jsonError(429, 'خلصت حد موديل Max والكود النهاردة (' + dayCap + ' طلب). هيرجع بكرة، والموديلات التانية شغالة عادي.', origin, 'tg_daily_cap');
            }
          }
        }
        if (maxReq && tier !== 'max') return jsonError(402, 'Modrek Max للمشتركين بس. اشترك عشان تفتحه.', origin, 'max_locked');
        if ((body.csagent === true || body.maxfeat) && tier !== 'max') return jsonError(402, MAX_FEATURE_MSG, origin, 'max_locked');
        if (countable) {
          const lim = dailyLimit(ent); // null = unlimited (Max and admin)
          if (lim !== null) {
            if (tier === 'free' && !(await lanePass(env))) return jsonError(429, 'ضغط عالي دلوقتي — جرّب بعد ثواني. مشتركين Pro و Max بيعدّوا الطابور دايمًا.', origin, 'rate_limit_error');
            const key = guid ? 'u:' + guid : 'ip:' + ip;
            let ok = true;
            try { ok = await takeFree(env, key, lim); } catch (e) { ok = true; }
            if (!ok) return jsonError(402, tier === 'pro'
              ? 'خلصت الـ ' + lim + ' رد بتوعك النهاردة. هترجع بكرة، أو اشترك في Max وتكلم من غير حد.'
              : 'خلصت الـ ' + lim + ' ردود المجانية النهاردة. اشترك في Pro أو Max عشان تكمل.', origin, 'free_limit');
            request.__bill = { key, day: cairoDay() };
          }
        }
      }
    }
    // Conversation memory is a tier feature: Max keeps the long context, free gets a shorter window.
    msgs = trimContext(msgs, request.__ctxBudget || CTX_CHAR_BUDGET);
    let memUid = null;
    let webSources = [];
    let noLive = false;
    // Pre-provider reads (cooldown KV, news context, auth + memory D1) run together, not one after another.
    const coolP = light ? null : sharedCooldowns(env).then((v) => { env.__cool = v; }).catch(() => {});
    const aiModel = light ? LIGHT_MODEL : MODEL;
    if (light) {
      // Short answers still carry the product facts, except the tiny plumbing calls (titles, image prompts).
      const lastUserL = String(msgs[msgs.length - 1].content || '');
      const priceTalkL = PRICE_Q_RE.test(lastUserL);
      const factsL = reqMax > 320 ? '\n\n' + (priceTalkL ? PRODUCT_FACTS : PRODUCT_FACTS.split('\n').filter((l) => !/^- (المجاني:|Pro:|Max:|الدفع:|لو طلب اشتراك|- مفيش أسعار)/.test(l)).join('\n')) + COLLOQUIAL_RULE : '';
      const sysL = msgs.find((m) => m.role === 'system');
      if (sysL) sysL.content += LIGHT_PERSONA + factsL; else msgs.unshift({ role: 'system', content: (LIGHT_PERSONA + factsL).trim() });
    }
    if (!light) {
      const lastUser = msgs[msgs.length - 1].content;
      const newsP = newsContext(env, ctx, String(lastUser).slice(0, 600));
      const memP = (async () => { const uid = await authOptional(request, env); let mx = ''; if (uid) { ctx.waitUntil(bumpUsage(env, uid)); try { mx = await memDigest(env, uid, String(lastUser).slice(0, 300)); } catch {} } return [uid, mx]; })();
      const brief = body.detail !== true && String(lastUser).length < 120 && !hard;
      const BUILD_HINT = body.build ? '\n[بناء مشروع] المستخدم طلب مشروع (موقع/تطبيق/سكريبت). ممنوع ترد بكود في المحادثة وبس. ابنِ المشروع فعلياً: اكتب كل ملف بين علامتين بالظبط بالشكل ده:\n<<<FILE:index.html>>>\nمحتوى الملف كامل\n<<<END>>>\nخلي الموقع بسيط ومركّز: صفحة واحدة في حدود 250 سطر، ملوش لازمة أي حاجة زيادة. وخلي التصميم قوي من الأول: متجاوب على الموبايل، RTL عربي، خط عربي مقروء، ألوان متناسقة، أقسام حقيقية (هيدر، محتوى، فوتر)، ومحتوى عربي واقعي بأسماء وأسعار حقيقية بدل أي placeholders أو lorem ipsum. لو المستخدم طلب مشروع متعدد الصفحات اكتب كل صفحة في ملفها واستخدم ملف style.css وملف script.js مشتركين. اكتب المشروع كله في ملف index.html واحد شامل (الـCSS جوه <style> والـJS جوه <script>) إلا لو المستخدم طلب صراحة ملفات منفصلة، واكتبه كامل بدون اختصارات أو placeholders أو تعليقات زي (باقي الكود)، وخلي index.html يشتغل لوحده في المعاينة. بعد آخر ملف اكتب سطرين بالعامية: المشروع بيعمل إيه وإزاي يشوفه. متكتبش الكود تاني بره العلامات.' : '';
    const EDIT_HINT = body.buildEdit ? '\n[تعديل مشروع موجود] المستخدم بيعدّل مشروع اتبنى قبل كده. رجّع كل الملفات المعدّلة كاملة بنفس علامات <<<FILE:>>>، حافظ على كل حاجة مش مطلوبة في التعديل زي ما هي، ومتغيّرش التصميم كله عشان طلب صغير.' : '';
    const extra = BUILD_HINT + EDIT_HINT + (body.detail === true ? DETAIL_HINT : (brief ? SHORT_HINT : CONCISE_HINT)) + PERSONA_HINT + RULES_HINT + `\n[الوقت دلوقتي في القاهرة: ${cairoLocalNow()}]` + (await newsP);
      let memExtra = '';
      [memUid, memExtra] = await memP; await coolP;
      let webExtra = '';
      webSources = [];
      // A message about how he feels is not a research question: searching first cost 6.7s of silence
      // on messages like "تعبان ومش عارف أبدأ منين". Only search when the message is actually about facts.
      const feeling = /(تعبان|تعبت|مضايق|زعلان|زهقان|حاسس|حاسسني|مبسوط|خايف|قلقان|مش عارف|مش قادر|محتار|فرحان|مكتئب|مليت|طفشت)/.test(lastUser);
      const wantsDeep = !feeling && !body.maxfeat && (body.deep === true || DEEP_RE.test(lastUser)) && !(body.agent === true && AGENT_RE.test(lastUser));
      if (wantsDeep) { try { const dr = await deepResearch(env, lastUser); webExtra = (dr && dr.notes) || ''; webSources = ASKED_SRC_RE.test(lastUser) ? ((dr && dr.sources) || []) : []; } catch {} }
      else if (SEARCH_RE.test(lastUser) && !feeling && !body.maxfeat && !(body.agent === true && AGENT_RE.test(lastUser))) { try { const gr = await groundedNotes(env, lastUser, msgs); webExtra = (gr && gr.notes) || ''; webSources = ASKED_SRC_RE.test(lastUser) ? ((gr && gr.sources) || []) : []; } catch {} }
      if (String(webExtra || '').trim().length >= 80) webExtra += '\n[قاعدة الأرقام] انقل أي رقم من البيانات الحية زي ما هو بالظبط. ممنوع تألف نطاق أو تحسب متوسط من عندك، وممنوع تجمع رقمين مختلفين في جملة واحدة. لو مفيش رقم واضح في البيانات، قول إنك مش شايف سعر حديث دلوقتي. ولو البيانات الحية كلها بتواريخ أقدم من النهاردة، اذكر الرقم مع تاريخه وقل إنه آخر رقم متاح، وممنوع تقدّمه على إنه رقم النهاردة أو رقم دلوقتي.';
      if ((SEARCH_RE.test(lastUser) || wantsDeep) && String(webExtra || '').trim().length < 80) webExtra += '\n[مفيش نتائج مؤكدة] البحث مجابش نتايج موثوقة. قول إنك مش متأكد ومتألفش أسماء أو أرقام أو نتايج؛ ولو ينفع اسأله يوضح أكتر.';
      noLive = !feeling && (SEARCH_RE.test(lastUser) || wantsDeep) && String(webExtra || '').trim().length < 80;
      if (noLive && typeof msgs[msgs.length - 1].content === 'string') {
        msgs[msgs.length - 1].content += '\n\n[قاعدة أخيرة وإلزامية] مفيش بيانات حية لهذا السؤال. ممنوع تذكر أي اسم شخص أو شركة أو رقم أو سعر أو نتيجة، وممنوع تنقل رأي حد. لو السؤال بيسأل مين الأحسن أو الأكبر أو الأغلى أو الأحدث، قول في سطر واحد إنك مش شايف ترتيب أو بيانات حديثة دلوقتي، واسأله سؤال واحد لو عايز تدور بطريقة تانية. الرد من غير أي اسم = صح، والرد فيه اسم = غلط.';
      }
      if (/[\u0600-\u06FF]/.test(lastUser) && !/فصحى|فصيح|إنجليزي|انجليزي|english|ترجم/i.test(lastUser) && typeof msgs[msgs.length - 1].content === 'string') msgs[msgs.length - 1].content += '\n\n(ردّ بالعامية المصرية زي كلام إسكندرية، جمل قصيرة، من غير فصحى ولا مقدمات ولا أسلوب أخبار.)';
      const sys = msgs.find((m) => m.role === 'system');
      // The plan list is only in front of the model when the question is about paying: otherwise it
      // gets pasted into answers that had nothing to do with it.
      const priceTalk = PRICE_Q_RE.test(String(lastUser || ''));
      const factsBlock = priceTalk ? PRODUCT_FACTS : PRODUCT_FACTS.split('\n')
        .filter((l) => !/^- (المجاني:|Pro:|Max:|الدفع:|لو طلب اشتراك|- مفيش أسعار)/.test(l)).join('\n');
      const facts = '\n\n' + factsBlock + COLLOQUIAL_RULE;
      if (sys) sys.content += extra + memExtra + webExtra + facts;
      else msgs.unshift({ role: 'system', content: (extra + memExtra + webExtra + facts).trim() });
    }
    // He wrote in English, so the answer is English from the first word to the last: the instruction is
    // explicit rather than left to the model's habit of answering in Arabic.
    {
      const lu = String(msgs[msgs.length - 1].content || '');
      if (langOfText(lu) === 'en') {
        const dir = '\n\n[LANGUAGE] The user wrote in English. Answer entirely in English, in English words only, with no Arabic words at all.';
        const sysm = msgs.find((m) => m.role === 'system');
        if (sysm) sysm.content += dir; else msgs.unshift({ role: 'system', content: dir.trim() });
      }
    }
    // The written words are what the voice reads, so they sound like a friend: short sentences, his
    // register, no help-desk voice.
    {
      const lu2 = String(msgs[msgs.length - 1].content || '');
      if (langOfText(lu2) === 'ar') {
        const dir2 = '\n\n[أسلوب] اتكلم زي صاحبك المصري: جمل قصيرة، عامية، من غير أسلوب خدمة عملاء، ومن غير «بكل سرور» أو «كمساعد». ولو مش بتعرف حاجة قولها ببساطة من غير سخرية ولا تقليل، ومتجيبش سيرة مشاريعه أو شغله من غير ما يسأل. ومتبعتش رقم ولا سعر ولا مبلغ ولا ميعاد هو مديهولكش، ولو عايز تدّي مثال بمبلغ قول الكلام من غير رقم. وخلي الرد على قد السؤال، أقصر ما ينفع. استخدم بس كلام القاهري بيقوله كل يوم، ولو الحاجة ليها اسم مصري معروف استخدم الاسم ده. ممنوع تنقل كلمة أجنبية بحروف عربية وممنوع تخترع كلمة عشان تكمل الجملة: لو مش لاقي الكلمة قول الحاجة بكلام بسيط حواليها.';
        const sys2 = msgs.find((m) => m.role === 'system');
        if (sys2) sys2.content += dir2; else msgs.unshift({ role: 'system', content: dir2.trim() });
      }
    }
    const model = body.model || 'modrek-ai';
    if (body.agent === true || REMINDER_RE.test(String(msgs[msgs.length - 1].content || ''))) {
      const au = await authOptional(request, env);
      const lastU = String(msgs[msgs.length - 1].content || '');
      const unsupported = UNSUPPORTED_RE.test(lastU);
      if (au && !body.maxfeat && unsupported) {
        const t = 'مفيش أداة لـ ده عندي لسه. اللي بشتغل عليه فعلاً: ' + SUPPORTED_LABEL + '. لو تحب أوصلك لحاجة منهم قولي.';
        if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
        return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
      if (au && !body.maxfeat && (AGENT_RE.test(lastU) || REMINDER_RE.test(lastU))) {
        const cat = toolCatalog(await listProviders(env, au));
        const accountTools = cat.filter((t) => t.provider !== 'public');
        if (!accountTools.length && ACCOUNT_RE.test(lastU)) {
          const t = 'عشان أنفّذ ده على حسابك، محتاج تربط الحساب الأول من الإعدادات ← الحسابات المتصلة (' + SUPPORTED_LABEL + '). بعد الربط أقدر أقرأ وأعمل الحاجة، وأي إرسال أو تعديل بيظهر لك للتأكيد قبل التنفيذ.';
          if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
          return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
        }
        if (cat.length) {
          const meta = {};
          let text; try { text = await runAgent(env, au, msgs, cat, 'site', meta); } catch (e) { text = 'حصلت مشكلة أثناء التنفيذ: ' + String((e && e.message) || e).slice(0, 200); }
          // A reminder that was really booked is confirmed with what was booked and when, in one line,
          // whatever the model said. That removes both the blank confirmation and a second booking.
          const booked = (meta.trace || []).some((t) => t.tool === 'reminder_add' && !t.error && !t.pending);
          if (booked) {
            try {
              const rows = await listReminders(env, au);
              const last = rows.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
              if (last) text = 'خلاص، سجلت التذكير: ' + last.text + ' — ' + last.due_local + '.';
            } catch (e) {}
          }
          // The planning pass can come back empty when its lane has no quota left. A reminder he stated
          // clearly is still booked from his own words, because a tool call that silently does nothing is
          // the worst thing this product can do. Only a time we can read is booked; anything else falls
          // through to the honest line below.
          if (!booked && !String(text || '').trim() && REMINDER_RE.test(lastU)) {
            try {
              const got = await bookReminderFromWords(env, au, lastU);
              if (got) text = 'خلاص، سجلت التذكير: ' + got.text + ' — ' + got.due_local + '.';
            } catch (e) {}
          }
          // An empty bubble is worse than an honest retry line: the person sees that nothing happened.
          if (!String(text || '').trim()) text = 'معلش، محصلش تنفيذ. قولها بصيغة تانية وأنا أنفذها، زي: «فكرني بكرة الساعة سبعة الصبح».';
          if (wantsStream) return new Response(textSSE(text, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
          return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
        }
      }
    }
    const lastQ = userRaw || String(msgs[msgs.length - 1].content || '');
    // Every reply path that can carry a document answer carries the file names with it, so the reader
    // always sees which file an answer came from, not only on the streaming lane.
    let docsHdr = {};
    // Documents attached to this turn: retrieve the passages that answer the question and hand them to
    // the model as data, wrapped and labelled. A file never speaks with the product's voice.
    let docHits = [];
    const docNums = new Set();
    let docText = '';
    if ((body.doc_ids || body.use_docs) && lastQ) {
      try {
        const duid = await authOptional(request, env);
        if (duid) docHits = await searchDocs(env, duid, lastQ, body.doc_ids, 6);
      } catch (e) { docHits = []; }
      if (docHits.length) {
        // Numbers written in the attached document are quotes, not inventions: the gate must know that.
        // "45,000" is one number: scan with the separators, then add the whole value and its parts, so
        // the gate recognises it whichever way the answer writes it.
        for (const h of docHits) {
          // Arabic-Indic digits and the Arabic thousands separator (٬) count the same as 45,000.
          for (const raw of String(h.text || '').match(/[0-9\u0660-\u0669][0-9\u0660-\u0669,.\u066c]*/g) || []) {
            const lat = String(raw).replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660));
            docNums.add(lat.replace(/[,.\u066c]/g, ''));
            for (const part of lat.split(/[,.\u066c]/)) if (part) docNums.add(part);
          }
        }
        docText = docHits.map((h) => String(h.text || '')).join('\n');
        const block = buildDocsContext(docHits);
        // The document rule is written in Arabic, so it pulls an English question back into Arabic. The
        // language rule is repeated after it, and on the user's own message, which the model weights most.
        const langRule = langOfText(lastQ) === 'en'
          ? '\n\n[LANGUAGE] The user asked in English. Answer entirely in English. Quote the file\'s numbers and names as they are, but the sentence around them is English, with no Arabic words.'
          : '';
        const sysm = msgs.find((m) => m.role === 'system');
        if (sysm) sysm.content += '\n\n' + block + langRule; else msgs.unshift({ role: 'system', content: block + langRule });
        if (langRule && typeof msgs[msgs.length - 1].content === 'string') msgs[msgs.length - 1].content += langRule;
        docsHdr = { 'X-Modrek-Docs': encodeURIComponent(JSON.stringify([...new Set(docHits.map((h) => h.name))].slice(0, 5))) };
        console.log(JSON.stringify({ mz_docs: { hits: docHits.length, files: [...new Set(docHits.map((h) => h.name))].slice(0, 5) } }));
      }
    }

    // Identity is settled here, before the answer cache and before the repeated-question short circuit:
    // asking "مين انت؟" three times must give the product's own identity three times, never an apology,
    // and no cached answer may stand in for it.
    if (isGreeting(lastQ)) {
      const t = langOfText(lastQ) === 'en' ? GREETING_LINE_EN : GREETING_LINE_AR;
      if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    if (IDENTITY_RE.test(lastQ) && lastQ.length <= 120) {
      const en = langOfText(lastQ) === 'en';
      const t = (en ? IDENTITY_EN_LINE : IDENTITY_LINE) + (FOREIGN_MODEL_RE.test(lastQ) ? (en ? " If there's something you need, tell me and I'll help." : ' لو تحب، قولي إيه اللي محتاجه وأنا أساعدك فيه.') : '');
      if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    // An answer that already passed the gate for this exact question, minutes ago, is sent again as it was.
    {
      const ck = String(lastQ || '').trim().slice(0, 300);
      const hit = ck ? GATED_CACHE.get(ck) : null;
      if (hit && hit.exp > Date.now()) {
        console.log(JSON.stringify({ mz_cache: { hit: true, chars: hit.text.length } }));
        if (wantsStream) return new Response(textSSE(hit.text, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
        return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: hit.text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
    }
    // What the product can do is a fact list, not something a model may improvise: he once got told about
    // file storage and an internal search engine that do not exist. This answer is fixed and true.
    {
      const fq = /(مميزات|ميزات|بتعمل ايه|بتعرف تعمل ايه|بتقدر تعمل ايه|خدمات|ايه اللي بتقدمه|ايه اللي بتعمله)/;
      if (fq.test(String(lastQ || '')) && String(lastQ || '').length < 120) {
        const tf = 'مُدرِك بيعمل معاك: كلام بالعامية المصرية، تذكيرات ومواعيد، صفحات ومحتوى لمشروعك، قراءة الصور والملفات، وردود صوتية على الخطة المدفوعة. ولو ربطت حسابك، بيقدر يشتغل على جيميل وكالندر ودرايف وجيتهاب. اللي مش موجود: مفيش تطبيق موبايل، ومفيش حجز مطاعم أو تاكسي، ومفيش تخزين ملفات خاص بيه.';
        if (wantsStream) return new Response(textSSE(tf, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
        return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: tf }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
    }
    // A question the gate held back twice within a minute gets the short line straight away, so the
    // third attempt does not spend the quota the fourth one needs.
    {
      const hk = String(lastQ || '').slice(0, 200);
      const rec = HELD_RECENT.get(hk);
      if (rec && rec.n >= 2 && Date.now() - rec.at < 60000) {
        const t = langOfText(lastQ) === 'ar' ? REJECT_AR_LINE : REJECT_EN_LINE;
        if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
        return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
    }
    // A discount percentage is arithmetic he can check himself, and a model has been seen writing
    // ١٠٪ next to its own correct working. Two numbers in the question are enough: it is computed here.
    {
      const disc = discountAnswer(lastQ);
      if (disc) {
        if (wantsStream) return new Response(textSSE(disc, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
        return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: disc }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
    }
    // A message with no letters in it cannot be answered by any model, and it is the one case where
    // he is the one who was unclear. Say so here instead of spending a call and blaming the pool.
    // A bare sum has no letters in it, and it is still the clearest question there is: the arithmetic
    // path gets it before the unclear-input line can call it unreadable.
    if (unclearInput(lastQ) && !arithAnswer(lastQ, undefined, langOfText(lastQ))) {
      const t = langOfText(lastQ) === 'en' ? SAFE_EN_LINE : SAFE_AR_LINE;
      if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    // A count, a duration, a percentage, a sum or an age is arithmetic, and arithmetic has one right
    // answer. The engine computes it here so no model can sound plausible and be wrong, and the
    // reviewer never sees it.
    {
      const ar = arithAnswer(lastQ, undefined, langOfText(lastQ));
      if (ar) {
        if (wantsStream) return new Response(textSSE(ar, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
        return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: ar }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
    }
    // Prices are product facts, not something a model may recall or guess: answer from the fact block.
    if (PRICE_Q_RE.test(lastQ) && lastQ.length <= 240) {
      const t = PRICING_ANSWER;
      if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    if (!light && ((noLive && liveFactQuestion(lastQ)) || SUPERLATIVE_RE.test(lastQ))) {
      const honest = 'مش شايف بيانات حديثة للسؤال ده دلوقتي، ومش هقول رقم ولا اسم من دماغي. تحب أدور تاني، ولا تقولي مصدر تثق فيه؟';
      if (wantsStream) return new Response(textSSE(honest, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: honest }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    // Nemotron, and only inside the scope he set: English or code, a signed bot call or a Max account.
    // Arabic never reaches it, so the Arabic order is exactly what it was.
    {
      const q0 = String(lastQ || '');
      if (env.NVIDIA_API_KEY && !ARABIC_RE.test(q0) && /[A-Za-z]{2,}/.test(q0)) {
        let nvOk = false;
        try { if (rawChatBody && await botCallOk(request, env, rawChatBody)) nvOk = true; } catch (e) {}
        if (!nvOk) { try { const e2 = await maxEnt(request, env); if (e2 && e2.tier === 'max') nvOk = true; } catch (e) {} }
        if (nvOk) {
          const nv = await nemotronChat(env, msgs, maxTokens);
          const nvt = String((nv && nv.response) || '');
          if (nvt) {
            console.log(JSON.stringify({ mz_nemotron: { chars: nvt.length, bot: !!(rawChatBody && await botCallOk(request, env, rawChatBody).catch(() => false)) } }));
            if (wantsStream) return new Response(textSSE(nvt, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
            return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: nvt }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
          }
        }
      }
    }
    let cleanStray = !new RegExp(STRAY_RE.source).test(String(msgs[msgs.length - 1].content || ''));
    // One decision for the whole request: does this question deserve the strong writer first?
    // Measured over ten advice questions: the strong writer answered inside a twelve-second deadline
    // once. Nine times the customer waited the full deadline and then got the fast writer's answer
    // anyway, which is a slower bot with the same words. The lane is off until the strong writer is
    // reliably faster; flip this to true to try it again.
    const STRONG_FIRST_ON = false;
    const strongFirst = STRONG_FIRST_ON && !light && wantsArabicQuality(msgs) && isAdviceAsk(lastQ);
    if (strongFirst) console.log(JSON.stringify({ mz_strong_first: { q: String(lastQ || '').slice(0, 40) } }));
    if (wantsStream && !light && body.agent !== true) {
      const st = await fastLane(env, msgs, maxTokens, hard, { strongFirst });
      const badFast = st ? guardAnswer(String(st), lastQ) : null;
      if (badFast) return new Response(textSSE(badFast, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      const msaFast = st ? await colloquialFix(env, String(st)) : null;
      if (msaFast) return new Response(textSSE(msaFast, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      if (st) {
        if (memUid && !(body.system_nomem)) {
          const ut = String(msgs[msgs.length - 1].content || '');
          ctx.waitUntil(extractMemory(env, memUid, ut).catch(() => {}));
        }
        return new Response(liveSSE(st, model, false, lastQ, (txt) => proofreadArabic(env, txt), wantsArabicQuality(msgs) ? (txt) => continueArabic(env, msgs, txt) : null, wantsArabicQuality(msgs) ? () => regenArabic(env, msgs) : null, env, docNums, docText), {
          headers: {
            'X-Modrek-Model': tierLabel(model), ...(docHits.length ? { 'X-Modrek-Docs': encodeURIComponent(JSON.stringify([...new Set(docHits.map((h) => h.name))].slice(0, 5))) } : {}), 'X-Modrek-First-Ms': String(lastGem.ms), 'X-Modrek-Attempt': String(lastAttempt), 'X-Modrek-Lane': 'race:' + lastLane, 'X-Modrek-CFErr': lastCfErr, ...srcHeader(webSources),
            'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no',
            ...corsHeaders(origin),
          },
        });
      }
    }

    let result;
    // Identical short questions get the same answer twice a day; cache them briefly so a
    // repeated ask (retry, double tap, the same greeting) costs no provider quota at all.
    const cacheable = !wantsStream && !body.strong && maxTokens <= 1024 && msgs.reduce((n, m) => n + String(m.content || '').length, 0) < 4000;
    let cacheKey = '';
    if (cacheable) {
      try {
        const raw = JSON.stringify({ m: msgs.map((x) => [x.role, String(x.content || '')]), k: maxTokens, t: model });
        const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        cacheKey = Array.from(new Uint8Array(d)).slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
        const hit = replyCache.get(cacheKey);
        if (hit && hit.exp > Date.now()) {
          return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model: tierLabel(model), content: [{ type: 'text', text: hit.text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', 'X-Modrek-Cache': 'hit', ...corsHeaders(origin) } });
        }
      } catch (e) { cacheKey = ''; }
    }
    // Opt-in strongest-model path (body.strong). The coding loop asks for it after the fast models keep
    // failing the same error: it tries the strongest free coding models directly, in order, before the
    // normal chain. Nothing changes for requests that do not set it.
    if (body.strong === true && !light) {
      const STRONG_GEMINI = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash'];
      for (const sm of STRONG_GEMINI) {
        if (!env.GEMINI_API_KEY || geminiCool.get(sm) > Date.now()) continue;
        try {
          const ac = new AbortController();
          const r0 = await geminiOnce(env, sm, msgs, maxTokens, wantsStream, ac, 60000, true, false, true);
          if (r0) { result = r0; lastGem = { model: sm, ms: 0 }; cleanStray = false; break; }
        } catch (e) { /* try the next strong model */ }
      }
      if (!result && env.GROQ_API_KEY) { try { const g1 = await groqChat(env, msgs, maxTokens, wantsStream, true); if (g1) { result = g1; cleanStray = false } } catch (e) {} }
    }
    if (env.GEMINI_API_KEY || env.GROQ_API_KEY || env.OPENROUTER_API_KEY) { try { const g0 = await anyChat(env, msgs, maxTokens, wantsStream, hard, { strongFirst }); if (g0) { result = g0; cleanStray = false; } } catch {} }
    if (result && cacheKey) { try { const t = typeof result === 'string' ? result : String(result.response || ''); if (t) { replyCache.set(cacheKey, { text: t, exp: Date.now() + 10 * 60 * 1000 }); if (replyCache.size > 200) { const first = replyCache.keys().next().value; replyCache.delete(first); } } } catch (e) {} }
    if (!result) try {
      // Last resort is the gateway again, never Workers AI text: those neurons are the image budget.
      const gz = await anyChat(env, msgs, maxTokens, wantsStream, hard);
      if (gz) { result = gz; cleanStray = false; } else throw new Error('quota exceeded (gateways)');
    } catch (e) {
      const m = (e && e.message) || 'unknown';
      if (/limit|quota|exceed|usage|allocation|neurons/i.test(m)) {
        // A spent free allocation comes back at the provider's own reset, not in 60 hours. Workers AI
        // neurons reset at 00:00 UTC, so that bucket waits for the reset and no longer. A gateway error
        // benches nothing here: the provider that actually failed benched itself at its own 429.
        const isCf = /neuron|workers ai|cloudflare|@cf\//i.test(m);
        const nowMs = Date.now();
        const nd = new Date(nowMs);
        const nextUtc = Date.UTC(nd.getUTCFullYear(), nd.getUTCMonth(), nd.getUTCDate() + 1);
        const benchSecs = Math.min(86400, Math.max(300, Math.round((nextUtc - nowMs) / 1000)));
        if (isCf && !/cached/.test(m)) { cfExhaustedUntil = nowMs + benchSecs * 1000; bucketDown(env, 'cloudflare', benchSecs, 'quota').catch(() => {}); ctx.waitUntil(storePut(env, 'cf_exhausted', '1', { expirationTtl: benchSecs }).catch(() => {})); }
        // A dry pool is worth a few seconds, not a lost answer: three tries over about eight seconds,
        // rotating providers, and only then the honest busy line. He never sees a bare error.
        let g = null;
        for (let attempt = 0; attempt < 3 && !g; attempt++) {
          if (attempt > 0) await new Promise((res) => setTimeout(res, 2500));
          try { g = await anyChat(env, msgs, maxTokens, wantsStream, true); } catch (e) { g = null; }
        }
        if (g) { result = g; cleanStray = false; }
        else {
          const busy = langOfText(String(msgs[msgs.length - 1].content || '')) === 'ar' ? BUSY_AR_LINE : BUSY_EN_LINE;
          console.log(JSON.stringify({ mz_busy: { tries: 3, cool: allBucketsCool(env) } }));
          if (wantsStream) return new Response(textSSE(busy, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
          return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, code: 'all_busy', content: [{ type: 'text', text: busy }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
        }
      } else {
        // The provider's own error text is internal: it can name buckets, keys or upstream endpoints.
        // The customer gets one fixed line; the detail stays in the worker log.
        try { console.error('chat_error', m); } catch (e2) {}
        return jsonError(503, 'حصلت مشكلة مؤقتة في الرد. جرّب تاني بعد شوية.', origin);
      }
    }

    if (memUid && !(body.system_nomem)) {
      const ut = String(msgs[msgs.length - 1].content || '');
      ctx.waitUntil(extractMemory(env, memUid, ut).catch(() => {}));
    }
    if (wantsStream) {
      const badStream = guardAnswer(String((result && result.response) || ''), lastQ);
      if (badStream) return new Response(textSSE(badStream, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      const msaStream = await colloquialFix(env, String((result && result.response) || ''));
      if (msaStream) return new Response(textSSE(msaStream, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...docsHdr, ...corsHeaders(origin) } });
      return new Response(liveSSE(result, model, cleanStray, lastQ, (txt) => proofreadArabic(env, txt), wantsArabicQuality(msgs) ? (txt) => continueArabic(env, msgs, txt) : null, wantsArabicQuality(msgs) ? () => regenArabic(env, msgs) : null, env, docNums, docText), {
        headers: {
          'X-Modrek-Model': tierLabel(model), ...(docHits.length ? { 'X-Modrek-Docs': encodeURIComponent(JSON.stringify([...new Set(docHits.map((h) => h.name))].slice(0, 5))) } : {}), 'X-Modrek-First-Ms': String(lastGem.ms), 'X-Modrek-Attempt': String(lastAttempt), ...srcHeader(webSources),
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'X-Accel-Buffering': 'no',
          ...corsHeaders(origin),
        },
      });
    }
    let text = (result && result.response) || '';
    text = stripForeign(stripMarks(stripMetaLines(text)));
    text = text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/<thought>[\s\S]*?(<\/thought>|$)/g, '').trim();
    if (cleanStray) text = text.replace(STRAY_RE, '').replace(/([\u0600-\u06FF])[A-Za-z]+/g, (m, a) => a);
    text = cleanAnswerTail(guardAnswer(text, lastQ) || text, lastQ);
    text = (await colloquialFix(env, text)) || text;
    {
      const g = langOfText(lastQ) === 'ar'
        ? await gateArabic(env, text, () => regenArabic(env, msgs), lastQ, docNums, docText)
        : await gateEnglish(env, text, () => regenEnglish(env, msgs), docNums, docText);
      text = g.text;
      if (g.held) { const hk = String(lastQ || '').slice(0, 200); const rec = HELD_RECENT.get(hk) || { n: 0, at: 0 }; HELD_RECENT.set(hk, { n: rec.n + 1, at: Date.now() }); }
      else { const ck3 = String(lastQ || '').trim().slice(0, 300); if (ck3 && g.text && g.text.length < 2000) GATED_CACHE.set(ck3, { text: finishTail(lintArabic(latinDigitsInCode(g.text), lastQ)), exp: Date.now() + GATED_TTL_MS }); }
    }
    text = finishTail(langOfText(lastQ) === 'en' ? latinDigitsInCode(text) : lintArabic(latinDigitsInCode(text), lastQ));
    if (docText) text = docVerbatimNumbers(text, docText);
    // One report per reply, from the rules that need no model: a wrong number, a wrong language, a
    // source claim with nothing behind it. It never rewrites the answer; it records what slipped through.
    try {
      const sr = hallucinationReport(lastQ, text, { docText, hasDocs: !!docText, sources: webSources });
      if (!sr.clean) console.log(JSON.stringify({ mz_safety: sr.issues }));
    } catch (e) {}
    const usage = result && result.usage;

    return new Response(
      JSON.stringify({
        id: 'msg_modrek', type: 'message', role: 'assistant', model: tierLabel(model),
        content: [{ type: 'text', text }],
        ...(docHits.length ? { docs: [...new Set(docHits.map((h) => h.name))].slice(0, 5) } : {}),
        stop_reason: 'end_turn', stop_sequence: null,
        usage: {
          input_tokens: (usage && usage.prompt_tokens) || 0,
          output_tokens: (usage && usage.completion_tokens) || 0,
        },
      }),
      { headers: { 'Content-Type': 'application/json', 'X-Modrek-Model': tierLabel(model), ...(docHits.length ? { 'X-Modrek-Docs': encodeURIComponent(JSON.stringify([...new Set(docHits.map((h) => h.name))].slice(0, 5))) } : {}), ...srcHeader(webSources), ...corsHeaders(origin) } }
    );
  },
};

