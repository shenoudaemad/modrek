import { handleConnectStart, handleConnectCallback, handleConnectionsList, handleDisconnect, listProviders } from './connect.js';
import { synthSpeech } from './tts.js';
import { PRODUCT_FACTS, PRICING_ANSWER, PRICE_Q_RE, guardAnswer, COLLOQUIAL_RULE, MSA_RE } from './facts.js';
import { handleBench } from './bench.js';
import { groundedNotes, SEARCH_RE } from './search.js';
import { deepResearch, DEEP_RE } from './research.js';
// Sources are only shown when the person actually asked for research or search.
// Chips render only when the words ask for sources or references. Research mode and comparison do not.
const ASKED_SRC_RE = /(مصادر|مصدر|مراجع|المراجع|روابط|لينكات|\bsources?\b|\breferences?\b)/i;
import { PERSONA, LIGHT_PERSONA } from './persona.js';
import { sharedCooldowns, markCool, isCool, describe as describeProviders, bucketDown, noteCall, allBucketsCool, bucketReport, simDown } from './router.js';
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
import { fireDue, takeDueForUser, takeDueForBot, markBotDelivered, listReminders, deleteReminder, cairoLocalNow } from './reminders.js';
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
  'who\\s+are\\s+you|what\\s+model|who\\s+made\\s+you|who\\s+built\\s+you|are\\s+you\\s+(chatgpt|gpt|gemini|claude)'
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
const RULES_HINT = '\n[ممنوع أي سطر داخلي] متكتبش أي سطر شرح لخطتك أو نيتك زي «النية الظاهرة:» أو «الهدف:» أو «الخطة:» أو «ملاحظة داخلية:». الكلام ده داخلي ومش بيتعرض للمستخدم، ولو ظهر يعتبر خطأ. اكتب الرد النهائي بس.';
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
    'Access-Control-Expose-Headers': 'x-modrek-model, x-modrek-first-ms, x-modrek-attempt, x-modrek-lane, x-modrek-sources',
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
const GROQ_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];
const groqCool = new Map();
async function groqChat(env, msgs, maxTokens, stream, hard) {
  if (!env.GROQ_API_KEY) return null;
  for (const model of GROQ_MODELS) {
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
async function anyChat(env, msgs, maxTokens, stream, hard) {
  const small = msgs.reduce((n, m) => n + String(m.content).length, 0) < 24000;
  if (hard && small) { const g = await groqChat(env, msgs, maxTokens, stream, true); if (g) return g; }
  const r = await geminiChat(env, msgs, maxTokens, stream, hard);
  if (r) return r;
  const g2 = small ? await groqChat(env, msgs, maxTokens, stream, hard) : null;
  if (g2) return g2;
  return orChat(env, msgs, maxTokens, stream, hard);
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
async function fastLane(env, msgs, maxTokens, hard) {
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
    start(() => anyChat(env, msgs, maxTokens, true, hard), 'engine');
    timers.push(setTimeout(() => { if (!won && !done) start(() => groqHedge(env, msgs, maxTokens), 'hedge'); }, 1100));
    timers.push(setTimeout(() => { if (!done) finish(null); }, 6500));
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
  let base = hard ? [...GEMINI_ORDER.filter((o) => o.strong), ...GEMINI_ORDER.filter((o) => !o.strong)].map((o, i) => ({ ...o, at: i * 1500 })) : GEMINI_ORDER;
  let order = base.filter((o) => !(geminiCool.get(o.m) > now) && !isCool(env, 'gemini:' + o.m));
  // Every model cooling: do not call one anyway. Return at once so the next provider answers.
  if (!order.length) return null;
  // shift start times so cooled-down models do not leave a gap
  const step = order.map((o, i) => ({ ...o, at: Math.min(o.at, i * 150) }));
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
function liveSSE(aiStream, model, clean, userText) {
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const send = (c, o) => c.enqueue(enc.encode(sseEvent(o)));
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
        if (!t.includes('`')) t = t.replace(/(^|[\s\u0600-\u06FF])[a-z]{1,6}(?=$|[\s\u0600-\u06FF.,،؟!:])/g, '$1').replace(/ {2,}/g, ' ');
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
        send(c, { type: 'error', error: { type: 'api_error', message: 'AI stream error: ' + ((e && e.message) || 'unknown') } });
      }
      // A currency figure that slipped through mid-stream never stands alone: follow it with the fixed answer.
      const fix = guardAnswer(emitted, userText);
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
  { id: 'youm7', name: 'اليوم السابع', group: 'egypt', url: 'https://m.youm7.com/rss/SectionRss?SectionID=319', max: 5 },
  { id: 'masry', name: 'المصري اليوم', group: 'egypt', url: 'https://www.almasryalyoum.com/rss/rssfeeds', max: 3 },
  { id: 'veto', name: 'فيتو', group: 'egypt', url: 'https://www.vetogate.com/rss.aspx', max: 4 },
  { id: 'egind', name: 'Egypt Independent', group: 'egypt', url: 'https://www.egyptindependent.com/feed/', max: 3 },
];
const NEWS_RE = /خبر|أخبار|اخبار|عاجل|آخر|اخر|أخر|احدث|أحدث|جديد|حصل|حصلت|بيحصل|يحدث|يحصل|حاصل|النهارده|النهاردة|اليوم|الليلة|الليله|دلوقتي|دلوقت|حالياً|حاليا|الآن|الان|هذا الأسبوع|الأسبوع|الاسبوع|الشهر|السنة|2025|2026|مؤخر|قريب|مستجد|مباراة|ماتش|نتيجة|دوري|كأس|سعر|أسعار|اسعار|الدولار|الذهب|الجنيه|بورصة|طقس|الجو|رئيس|وزير|انتخاب|حرب|غزة|اسرائيل|إسرائيل|أوكرانيا|السودان|إيران|ايران|اليمن|سوريا|لبنان|ترامب|news|latest|headline|breaking|happening|today|tonight|now|current|currently|recent|update|score|price|weather|president|war|election|who won|202[5-9]/i;
const TREND_RE = /تريند|ترند|trend|الأكثر بحث|الاكثر بحث|مشهور|رايج|بيتكلموا|بيتحدثوا|سوشيال|فيسبوك|تويتر|تيك ?توك|viral|فيروس/i;
const UA = 'Mozilla/5.0 (compatible; ModrekNewsBot/1.0)';
async function getText(url, accept) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept || '*/*' }, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 300 } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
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
    const ts = dm ? Date.parse(dm[1]) : NaN;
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
    const dm = /<pubDate>([^<]+)<\/pubDate>/.exec(m[0]); const ts = dm ? Date.parse(dm[1]) : NaN;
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
async function fetchFeed(f) {
  const r = await fetch(f.url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ModrekNewsBot/1.0)', Accept: 'application/rss+xml, application/xml, text/xml, */*' },
    signal: AbortSignal.timeout(8000),
    cf: { cacheTtl: 300 },
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return parseItems(await r.text(), f.max);
}
async function refreshDigest(env) {
  const res = await Promise.allSettled(FEEDS.map(fetchFeed));
  const feeds = {};
  const status = {};
  res.forEach((r, i) => {
    const f = FEEDS[i];
    if (r.status === 'fulfilled' && r.value.length) {
      feeds[f.id] = r.value;
      status[f.id] = r.value.length;
    } else status[f.id] = 'fail: ' + ((r.reason && r.reason.message) || 'empty');
  });
  // keep previous items for feeds that failed this round
  let prev = null;
  try { prev = await storeGet(env, 'digest', 'json'); } catch {}
  const doc = { at: Date.now(), feeds: {}, status };
  for (const f of FEEDS) {
    if (feeds[f.id]) doc.feeds[f.id] = feeds[f.id];
    else if (prev && prev.feeds && prev.feeds[f.id]) doc.feeds[f.id] = prev.feeds[f.id];
  }
  if (Object.keys(feeds).length) await storePut(env, 'digest', JSON.stringify(doc));
  try { await refreshTrends(env); } catch {}
  try { await refreshFacts(env); } catch {}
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
    const lines = items.map((it) => `- ${it.t}${it.ts ? ' (' + ageLabel(it.ts) + (it.n > 1 ? '، ورد في ' + it.n + ' مصادر' : '') + ')' : ''}`);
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
async function runAgent(env, uid, msgs, cat, channel) {
  const work = msgs.map((m) => ({ ...m }));
  const sys = work.find((m) => m.role === 'system');
  const _rp = await listProviders(env, uid).catch(() => []);
  if (sys) sys.content += agentSystem(cat, _rp); else work.unshift({ role: 'system', content: agentSystem(cat, _rp) });
  const r = await agentLoop({
    llm: (w) => llmOnce(env, w, 1400),
    exec: (tool, args) => execTool(env, uid, tool, args, channel || 'site'),
    cat, msgs: work, maxSteps: 6,
  });
  return r.text;
}
// A reply that slipped into MSA gets rewritten once, in colloquial Egyptian, before anyone sees it.
async function colloquialFix(env, text) {
  const t0 = String(text || '');
  if (!t0 || !MSA_RE.test(t0)) return null;
  let out = '';
  try {
    out = await llmOnce(env, [
      { role: 'system', content: 'حوّل النص ده لعامية مصرية زي كلام الناس في إسكندرية: جمل قصيرة، من غير فصحى ولا أسلوب أخبار، وحافظ على نفس المعنى وكل رقم زي ما هو. رجّع النص بس.' },
      { role: 'user', content: t0 },
    ], 900);
  } catch (e) { out = ''; }
  const t = String(out || '').trim();
  if (t.length < 10) return null;
  console.log(JSON.stringify({ mz_msa_rewrite: { before: t0.length, after: t.length } }));
  return t;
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
  if (path === '/bot/alerts/ack') return jsonOk(await ackAlerts(env, chat || String(env.OWNER_CHAT || ''), b.ids), origin);
  if (path === '/bot/memory/extract') { try { if (uid) await extractMemory(env, uid, String(b.text || '').slice(0, 800)); } catch (e) {} return jsonOk({ ok: true }, origin); }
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

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(fireDue(env));
    ctx.waitUntil(refreshDigest(env));
    ctx.waitUntil(drainEmailOutbox(env));
    ctx.waitUntil(evaluateDue(env).catch(() => {}));
  },

  async fetch(request, env, ctx) {
    const res = await this._fetch(request, env, ctx);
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
    { const ap0 = new URL(request.url).pathname; if (ap0.startsWith('/v1/ops') || ap0 === '/v1/bench') return jsonError(404, 'not_found', origin); }
    // A blocked account loses every model, free tier included: one refusal here, before any provider call,
    // so a blocked account costs nothing. Admin accounts are exempt inside accountBlock.
    { const apb = new URL(request.url).pathname;
      if (apb.startsWith('/v1/') && request.method === 'POST') {
        const buid = await authOptional(request, env);
        if (buid) { const blk = await accountBlock(env, buid); if (blk) return jsonError(403, accountBlockMessage(blk), origin, 'account_blocked'); }
      } }
    { const ap = new URL(request.url).pathname; if (ap === '/admin/security-report' || ap === '/admin/block' || ap === '/admin/unblock' || ap === '/admin/blocks' || ap === '/admin/notify-test') return handleSecurityRoutes(request, env, origin, AUTHDEPS, ap); if (ap.startsWith('/billing/')) return handleBilling(request, env, origin, AUTHDEPS, ap); if (ap.startsWith('/admin/')) return handleAdmin(request, env, origin, AUTHDEPS, ap); if (ap === '/flags' && request.method === 'GET') return jsonOk(await getFlags(env), origin); }
    if (request.method === 'GET') {
      const u = new URL(request.url);
      if (u.pathname === '/v1/providers') { try { env.__cool = await sharedCooldowns(env); } catch (e) {} return jsonOk(describeProviders(env), origin); }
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
        return new Response(JSON.stringify({ model: 'Modrek Pro', provider }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(origin) } });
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
        return new Response(JSON.stringify(d ? { updated: new Date(d.at).toISOString(), status: d.status, counts: Object.fromEntries(Object.entries(d.feeds).map(([k, v]) => [k, v.length])) } : { empty: true }), {
          headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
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
      const speech = await synthSpeech(env, ttext, tlang, { voice: tvoice, format: tformat });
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
    try {
      body = await request.json();
    } catch {
      return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error');
    }
    if (!body || !Array.isArray(body.messages) || !body.messages.length) {
      return jsonError(400, 'messages is required', origin, 'invalid_request_error');
    }

    let msgs = trimContext(toOpenAIMessages(body));
    const hard = isHard(msgs);
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') {
      return jsonError(400, 'A user message is required', origin, 'invalid_request_error');
    }
    const reqMax = Math.max(Number(body.max_tokens) || 512, 1);
    const light = reqMax <= LIGHT_MAX_TOKENS;
    const maxTokens = body.detail === true ? Math.min(reqMax, 2600) : Math.min(reqMax, MAX_OUTPUT_TOKENS);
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
      const factsL = reqMax > 320 ? '\n\n' + PRODUCT_FACTS + COLLOQUIAL_RULE : '';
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
      const facts = '\n\n' + PRODUCT_FACTS + COLLOQUIAL_RULE;
      if (sys) sys.content += extra + memExtra + webExtra + facts;
      else msgs.unshift({ role: 'system', content: (extra + memExtra + webExtra + facts).trim() });
    }
    const model = body.model || 'modrek-ai';
    if (body.agent === true || REMINDER_RE.test(String(msgs[msgs.length - 1].content || ''))) {
      const au = await authOptional(request, env);
      const lastU = String(msgs[msgs.length - 1].content || '');
      const unsupported = UNSUPPORTED_RE.test(lastU);
      if (au && !body.maxfeat && unsupported) {
        const t = 'مفيش أداة لـ ده عندي لسه. اللي بشتغل عليه فعلاً: ' + SUPPORTED_LABEL + '. لو تحب أوصلك لحاجة منهم قولي.';
        if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
        return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
      }
      if (au && !body.maxfeat && (AGENT_RE.test(lastU) || REMINDER_RE.test(lastU))) {
        const cat = toolCatalog(await listProviders(env, au));
        const accountTools = cat.filter((t) => t.provider !== 'public');
        if (!accountTools.length && ACCOUNT_RE.test(lastU)) {
          const t = 'عشان أنفّذ ده على حسابك، محتاج تربط الحساب الأول من الإعدادات ← الحسابات المتصلة (' + SUPPORTED_LABEL + '). بعد الربط أقدر أقرأ وأعمل الحاجة، وأي إرسال أو تعديل بيظهر لك للتأكيد قبل التنفيذ.';
          if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
          return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
        }
        if (cat.length) {
          let text; try { text = await runAgent(env, au, msgs, cat); } catch (e) { text = 'حصلت مشكلة أثناء التنفيذ: ' + String((e && e.message) || e).slice(0, 200); }
          if (wantsStream) return new Response(textSSE(text, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
          return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
        }
      }
    }
    const lastQ = String(msgs[msgs.length - 1].content || '');
    // Prices are product facts, not something a model may recall or guess: answer from the fact block.
    if (PRICE_Q_RE.test(lastQ) && lastQ.length <= 240) {
      const t = PRICING_ANSWER;
      if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    // Identity is a product rule, not a model behaviour: answer it here so no provider,
    // cache or light model can name another company's model or claim to be ChatGPT.
    if (IDENTITY_RE.test(lastQ) && lastQ.length <= 120) {
      const t = IDENTITY_LINE + (FOREIGN_MODEL_RE.test(lastQ) ? ' لو تحب، قولي إيه اللي محتاجه وأنا أساعدك فيه.' : '');
      if (wantsStream) return new Response(textSSE(t, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    if (!light && ((noLive && liveFactQuestion(lastQ)) || SUPERLATIVE_RE.test(lastQ))) {
      const honest = 'مش شايف بيانات حديثة للسؤال ده دلوقتي، ومش هقول رقم ولا اسم من دماغي. تحب أدور تاني، ولا تقولي مصدر تثق فيه؟';
      if (wantsStream) return new Response(textSSE(honest, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
      return new Response(JSON.stringify({ id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: honest }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
    }
    let cleanStray = !new RegExp(STRAY_RE.source).test(String(msgs[msgs.length - 1].content || ''));
    if (wantsStream && !light && body.agent !== true) {
      const st = await fastLane(env, msgs, maxTokens, hard);
      const badFast = st ? guardAnswer(String(st), lastQ) : null;
      if (badFast) return new Response(textSSE(badFast, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
      const msaFast = st ? await colloquialFix(env, String(st)) : null;
      if (msaFast) return new Response(textSSE(msaFast, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
      if (st) {
        if (memUid && !(body.system_nomem)) {
          const ut = String(msgs[msgs.length - 1].content || '');
          ctx.waitUntil(extractMemory(env, memUid, ut).catch(() => {}));
        }
        return new Response(liveSSE(st, model, false, lastQ), {
          headers: {
            'X-Modrek-Model': tierLabel(model), 'X-Modrek-First-Ms': String(lastGem.ms), 'X-Modrek-Attempt': String(lastAttempt), 'X-Modrek-Lane': 'race:' + lastLane, 'X-Modrek-CFErr': lastCfErr, ...srcHeader(webSources),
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
    if (env.GEMINI_API_KEY || env.GROQ_API_KEY || env.OPENROUTER_API_KEY) { try { const g0 = await anyChat(env, msgs, maxTokens, wantsStream, hard); if (g0) { result = g0; cleanStray = false; } } catch {} }
    if (result && cacheKey) { try { const t = typeof result === 'string' ? result : String(result.response || ''); if (t) { replyCache.set(cacheKey, { text: t, exp: Date.now() + 10 * 60 * 1000 }); if (replyCache.size > 200) { const first = replyCache.keys().next().value; replyCache.delete(first); } } } catch (e) {} }
    if (!result) try {
      // Last resort is the gateway again, never Workers AI text: those neurons are the image budget.
      const gz = await anyChat(env, msgs, maxTokens, wantsStream, hard);
      if (gz) { result = gz; cleanStray = false; } else throw new Error('quota exceeded (gateways)');
    } catch (e) {
      const m = (e && e.message) || 'unknown';
      if (/limit|quota|exceed|usage|allocation|neurons/i.test(m)) {
        const hrs = /neuron/i.test(m) ? 3600 : 60;
        if (!/cached/.test(m)) { cfExhaustedUntil = Date.now() + hrs * 1000; bucketDown(env, 'cloudflare', hrs * 3600, 'quota').catch(() => {}); ctx.waitUntil(storePut(env, 'cf_exhausted', '1', { expirationTtl: hrs }).catch(() => {})); }
        const g = await anyChat(env, msgs, maxTokens, wantsStream, hard);
        if (g) { result = g; cleanStray = false; }
        else if (allBucketsCool(env)) return jsonError(429, 'الموديلات المجانية مشغولة دلوقتي، جرب بعد دقيقة', origin, 'rate_limit_error');
        else return jsonError(429, 'خلص الحد اليومي المجاني — بيتجدد الساعة 00:00 UTC (٢ الفجر بتوقيت القاهرة)', origin, 'daily_limit_error');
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
      if (badStream) return new Response(textSSE(badStream, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
      const msaStream = await colloquialFix(env, String((result && result.response) || ''));
      if (msaStream) return new Response(textSSE(msaStream, model), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', ...corsHeaders(origin) } });
      return new Response(liveSSE(result, model, cleanStray, lastQ), {
        headers: {
          'X-Modrek-Model': tierLabel(model), 'X-Modrek-First-Ms': String(lastGem.ms), 'X-Modrek-Attempt': String(lastAttempt), ...srcHeader(webSources),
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
    text = guardAnswer(text, lastQ) || text;
    text = (await colloquialFix(env, text)) || text;
    const usage = result && result.usage;

    return new Response(
      JSON.stringify({
        id: 'msg_modrek', type: 'message', role: 'assistant', model: tierLabel(model),
        content: [{ type: 'text', text }],
        stop_reason: 'end_turn', stop_sequence: null,
        usage: {
          input_tokens: (usage && usage.prompt_tokens) || 0,
          output_tokens: (usage && usage.completion_tokens) || 0,
        },
      }),
      { headers: { 'Content-Type': 'application/json', 'X-Modrek-Model': tierLabel(model), ...srcHeader(webSources), ...corsHeaders(origin) } }
    );
  },
};

