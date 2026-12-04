
// ════════════════════════════════════════════════════
//  MODREK EDITS — نانو بنانا + AI Features
//  بدون تعديل الكود الأصلي
// ════════════════════════════════════════════════════

// ── Panel Toggle ──
function toggleMePanel() {
  const panel = document.getElementById('mePanel');
  panel.classList.toggle('open');
}

function switchMeTab(tab) {
  document.querySelectorAll('.me-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.me-panel-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('me-tab-' + tab).classList.add('active');
  document.getElementById('mepanel-' + tab).classList.add('active');
}

// ── Nano Toast ──
function showNanoToast(msg) {
  const t = document.getElementById('nanoToast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

// ── Nano Editor Core ──
let nanoOriginalText = '';
let nanoEditedText = '';

function nanoQuickAction(instruction) {
  const input = document.getElementById('nanoTargetInput');
  const text = input.value.trim();
  if (!text) {
    showNanoToast('⚠️ الصق أو اكتب النص أولاً');
    return;
  }
  nanoCallAI(text, instruction);
}

function nanoCustomEdit() {
  const input = document.getElementById('nanoTargetInput');
  const instr = document.getElementById('nanoCustomInstruct');
  const text = input.value.trim();
  const inst = instr.value.trim();
  if (!text) { showNanoToast('⚠️ الصق النص أولاً'); return; }
  if (!inst) { showNanoToast('⚠️ اكتب تعليماً أولاً'); return; }
  nanoCallAI(text, inst);
}

async function nanoCallAI(text, instruction) {
  const output = document.getElementById('nanoOutput');
  const outputText = document.getElementById('nanoOutputText');
  const diffView = document.getElementById('nanoDiffView');
  nanoOriginalText = text;
  output.classList.add('show');
  diffView.classList.remove('show');
  outputText.innerHTML = '<span style="display:inline-flex;align-items:center;gap:6px;color:var(--muted)">جاري التحرير <span class="me-loading-dots"><span class="me-loading-dot"></span><span class="me-loading-dot"></span><span class="me-loading-dot"></span></span></span>';

  try {
    const apiKey = localStorage.getItem('modrek_api_key') || '';
    const res = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system: 'أنت محرر نصوص ذكي. اتبع التعليمات بدقة وأعد النص المعدّل فقط بدون أي تفسير أو مقدمة.',
        messages: [{ role: 'user', content: `التعليم: ${instruction}\n\nالنص:\n${text}` }]
      })
    });
    const data = await res.json();
    nanoEditedText = data.content?.[0]?.text || '';
    outputText.innerHTML = nanoEditedText.replace(/\n/g, '<br>');
  } catch(e) {
    outputText.innerHTML = '<span style="color:var(--danger)">⚠️ خطأ في الاتصال. جرّب تاني بعد شوية</span>';
  }
}

function nanoAccept() {
  if (nanoEditedText) {
    const input = document.getElementById('nanoTargetInput');
    input.value = nanoEditedText;
    document.getElementById('nanoOutput').classList.remove('show');
    showNanoToast('✅ تم قبول التعديل!');
    // Insert into chat if possible
    const chatField = document.getElementById('inputField');
    if (chatField && !chatField.value) chatField.value = nanoEditedText;
  }
}

function nanoReject() {
  document.getElementById('nanoOutput').classList.remove('show');
  nanoEditedText = '';
}

function showNanoDiff() {
  const diffView = document.getElementById('nanoDiffView');
  if (!nanoOriginalText || !nanoEditedText) return;
  const orig = nanoOriginalText.split(' ');
  const edit = nanoEditedText.split(' ');
  let diffHtml = '<span style="font-size:10px;color:var(--muted);display:block;margin-bottom:6px">الأصل → التعديل</span>';
  diffHtml += '<span class="nano-del">' + nanoOriginalText.substring(0,120) + (nanoOriginalText.length>120?'...':'') + '</span><br><br>';
  diffHtml += '<span class="nano-add">' + nanoEditedText.substring(0,120) + (nanoEditedText.length>120?'...':'') + '</span>';
  diffView.innerHTML = diffHtml;
  diffView.classList.toggle('show');
}

// ── Nano Quick Actions ──
function nanoGenerateIdeas() {
  const field = document.getElementById('inputField');
  if (field) { field.value = 'أعطني 5 أفكار إبداعية مميزة حول: '; field.focus(); }
  showNanoToast('💡 جاهز لتوليد الأفكار!');
}

function nanoContinue() {
  const input = document.getElementById('nanoTargetInput');
  const text = input.value.trim();
  if (!text) { showNanoToast('⚠️ ضع النص في صندوق التحرير أولاً'); return; }
  nanoCallAI(text, 'أكمل هذا النص بأسلوب مشابه ومناسب');
}

function nanoRephrase() {
  const input = document.getElementById('nanoTargetInput');
  const text = input.value.trim();
  if (!text) { showNanoToast('⚠️ ضع النص أولاً'); return; }
  nanoCallAI(text, 'أعد صياغة هذا النص بأسلوب مختلف مع الحفاظ على المعنى');
}

function nanoSummarize() {
  const input = document.getElementById('nanoTargetInput');
  const text = input.value.trim();
  if (!text) { showNanoToast('⚠️ ضع النص أولاً'); return; }
  nanoCallAI(text, 'لخّص هذا النص في 3 نقاط رئيسية');
}

function nanoBulletize() {
  const input = document.getElementById('nanoTargetInput');
  const text = input.value.trim();
  if (!text) { showNanoToast('⚠️ ضع النص أولاً'); return; }
  nanoCallAI(text, 'حوّل هذا النص لقائمة نقاط واضحة ومنظمة');
}

// ── Nano Inline Overlay ──
function openNanoOverlay() {
  const sel = window.getSelection().toString().trim();
  if (sel) document.getElementById('nbSelectedPreview').textContent = sel;
  document.getElementById('nbOverlay').classList.add('show');
  setTimeout(() => document.getElementById('nbInstruction').focus(), 100);
}

function closeNanoOverlay() {
  document.getElementById('nbOverlay').classList.remove('show');
  document.getElementById('nbResultPreview').classList.remove('show');
}

function setNbInstruction(val) {
  document.getElementById('nbInstruction').value = val;
  document.getElementById('nbInstruction').focus();
}

async function runNanoInline() {
  const preview = document.getElementById('nbSelectedPreview');
  const instr = document.getElementById('nbInstruction').value.trim();
  const text = preview.textContent.trim();
  const resultDiv = document.getElementById('nbResultPreview');
  const resultText = document.getElementById('nbResultText');
  if (!text || text === 'حدّد نصاً من المحادثة أو الصقه هنا...') { showNanoToast('⚠️ الصق نصاً أولاً'); return; }
  if (!instr) { showNanoToast('⚠️ اكتب تعليماً'); return; }
  resultDiv.classList.add('show');
  resultText.innerHTML = '<span style="color:var(--muted)">⏳ جاري التحرير...</span>';
  try {
    const apiKey = localStorage.getItem('modrek_api_key') || '';
    const res = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system: 'محرر نصوص ذكي. أعد النص المعدّل فقط بدون شرح.',
        messages: [{ role: 'user', content: `${instr}:\n\n${text}` }]
      })
    });
    const data = await res.json();
    resultText.innerHTML = (data.content?.[0]?.text || '').replace(/\n/g, '<br>');
    window._nbLastResult = data.content?.[0]?.text || '';
  } catch(e) {
    resultText.innerHTML = '<span style="color:var(--danger)">⚠️ خطأ</span>';
  }
}

function nbAcceptResult() {
  if (window._nbLastResult) {
    const field = document.getElementById('inputField');
    if (field) field.value = window._nbLastResult;
    showNanoToast('✅ تم نسخ النتيجة للصندوق!');
    closeNanoOverlay();
  }
}

// Ctrl+K shortcut for Nano Edit
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    const sel = window.getSelection().toString().trim();
    if (sel) {
      e.preventDefault();
      openNanoOverlay();
    }
  }
});

// ── Smart Compose ──
let scMode = 'بريد إلكتروني';
function setScMode(btn) {
  document.querySelectorAll('.sc-mode-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const modes = {'sc-email':'بريد إلكتروني احترافي','sc-report':'تقرير رسمي','sc-story':'قصة قصيرة','sc-post':'منشور سوشيال ميديا','sc-code':'كود برمجي'};
  scMode = modes[btn.id] || 'نص';
}

async function runSmartCompose() {
  const input = document.getElementById('scInput').value.trim();
  const result = document.getElementById('scResult');
  if (!input) { showNanoToast('⚠️ اكتب موضوعاً أولاً'); return; }
  result.classList.add('show');
  result.innerHTML = '<span style="color:var(--muted)">✍️ جاري الكتابة...</span>';
  try {
    const apiKey = localStorage.getItem('modrek_api_key') || '';
    const res = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 800,
        system: 'كاتب محترف. اكتب المطلوب مباشرة بدون مقدمات.',
        messages: [{ role: 'user', content: `اكتب ${scMode} عن: ${input}` }]
      })
    });
    const data = await res.json();
    result.innerHTML = '<div style="direction:rtl;line-height:1.8">' + (data.content?.[0]?.text || '').replace(/\n/g, '<br>') + '</div><div style="display:flex;gap:6px;margin-top:10px"><button data-onclick="copyToClipboard(document.getElementById(\'scResult\').innerText)" style="flex:1;padding:7px;border-radius:8px;border:none;background:linear-gradient(135deg,var(--accent),var(--accent3));color:#fff;font-family:inherit;font-size:11px;font-weight:700;cursor:pointer">📋 نسخ</button><button data-onclick="document.getElementById(\'inputField\').value=document.getElementById(\'scResult\').innerText.split(\'نسخ\')[0].trim()" style="flex:1;padding:7px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--muted);font-family:inherit;font-size:11px;cursor:pointer">→ المحادثة</button></div>';
  } catch(e) { result.innerHTML = '<span style="color:var(--danger)">⚠️ خطأ</span>'; }
}

function clearSc() {
  document.getElementById('scInput').value = '';
  const r = document.getElementById('scResult');
  r.classList.remove('show');
  r.innerHTML = '';
}

// ── Prompt Enhancer ──
async function runPromptEnhancer() {
  const input = document.getElementById('peInput').value.trim();
  const result = document.getElementById('peResult');
  if (!input) { showNanoToast('⚠️ اكتب برومبت أولاً'); return; }
  result.classList.add('show');
  result.innerHTML = '<span style="color:var(--muted)">🚀 جاري تحسين البرومبت...</span>';
  try {
    const apiKey = localStorage.getItem('modrek_api_key') || '';
    const res = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 600,
        system: 'خبير prompt engineering. حوّل البرومبت لنسخة احترافية ومفصّلة. أعطِ البرومبت المحسّن فقط.',
        messages: [{ role: 'user', content: `حسّن هذا البرومبت:\n${input}` }]
      })
    });
    const data = await res.json();
    const enhanced = data.content?.[0]?.text || '';
    result.innerHTML = '<div style="direction:rtl;line-height:1.8;color:var(--text)"><strong style="color:var(--success);font-size:11px">✅ البرومبت المحسّن:</strong><br><br>' + enhanced.replace(/\n/g,'<br>') + '</div><div style="display:flex;gap:6px;margin-top:10px"><button data-onclick="document.getElementById(\'inputField\').value=\'' + enhanced.replace(/'/g,"\\'").replace(/\n/g,' ') + '\'" style="flex:1;padding:7px;border-radius:8px;border:none;background:linear-gradient(135deg,var(--success),#9168c0);color:#fff;font-family:inherit;font-size:11px;font-weight:700;cursor:pointer">→ استخدم الآن</button></div>';
  } catch(e) { result.innerHTML = '<span style="color:var(--danger)">⚠️ خطأ</span>'; }
}

// ── AI Feature Actions ──
function activateCoT() {
  const field = document.getElementById('inputField');
  if (field) {
    field.value = 'فكّر خطوة بخطوة (Chain of Thought) وأجب: ';
    field.focus();
    showNanoToast('🧠 وضع التفكير المتسلسل نشط!');
  }
}

function openPersonaSelector() { switchMeTab('tools'); }

function openRagUpload() {
  // RAG is not built yet, so the button sends the user to what does work: upload a document and ask about it.
  pickDoc();
}

// ── AI Tools ──
async function meToolAction(tool) {
  const field = document.getElementById('inputField');
  const chatArea = document.getElementById('chatArea');
  const lastMsg = chatArea ? chatArea.querySelectorAll('.msg-bubble-user') : [];
  const lastText = lastMsg.length ? lastMsg[lastMsg.length-1].textContent.trim() : '';
  if (!lastText) { showNanoToast('⚠️ أرسل رسالة أولاً للتحليل'); return; }

  const actions = {
    readability: 'حلّل مستوى سهولة قراءة هذا النص وأعطِ تقييماً من 1-10 مع اقتراحات',
    sentiment: 'حلّل مشاعر هذا النص (إيجابي/سلبي/محايد) مع نسبة مئوية ولماذا',
    keywords: 'استخرج أهم 5-8 كلمات مفتاحية من هذا النص مع شرح قصير لكل كلمة',
    translate: 'ترجم هذا النص للإنجليزية بدقة مع الحفاظ على الأسلوب والمعنى',
    grammar: 'افحص الأخطاء النحوية والإملائية وصحّحها مع شرح التصحيحات',
    hashtags: 'أنشئ 10 هاشتاقات مناسبة لهذا النص للسوشيال ميديا',
    title: 'اقترح 5 عناوين جذابة مختلفة الأسلوب لهذا المحتوى',
    cta: 'اكتب 3 دعوات للعمل (CTA) احترافية ومقنعة مناسبة لهذا المحتوى'
  };

  if (field) {
    field.value = `${actions[tool]}:\n\n"${lastText.substring(0,200)}"`;
    showNanoToast('✅ الطلب جاهز — اضغط إرسال!');
  }
}

// ── Voice Mode ──
let meVoiceActive = false;
function toggleMeVoice() {
  if (window.openVoiceChat) window.openVoiceChat(); else if (window.startVoice) window.startVoice();
}

// ── Personas ──
let mePersonaActive = null;
function setMePersona(id, name) {
  mePersonaActive = id;
  const personas = {
    expert: 'أنت خبير تقني ومبرمج متمرس. تتحدث بدقة تقنية ووضوح.',
    lawyer: 'أنت محامي محترف. تتحدث بدقة قانونية وتستشهد بالقوانين.',
    doctor: 'أنت طبيب متخصص. تشرح بطريقة علمية مبسطة.',
    writer: 'أنت كاتب إبداعي موهوب. تكتب بأسلوب أدبي جذاب.',
    coach: 'أنت مدرب حياة محفّز. تتحدث بطاقة إيجابية.',
    analyst: 'أنت محلل بيانات خبير. تقدم إحصائيات وتحليلات دقيقة.'
  };
  localStorage.setItem('modrek_persona', personas[id]);
  localStorage.setItem('modrek_persona_name', name);
  const status = document.getElementById('mePersonaStatus');
  const pName = document.getElementById('mePersonaName');
  status.style.display = 'block';
  pName.textContent = name;
  showNanoToast(`🎭 تم تفعيل شخصية: ${name}`);
}

function clearMePersona() {
  mePersonaActive = null;
  localStorage.removeItem('modrek_persona');
  localStorage.removeItem('modrek_persona_name');
  document.getElementById('mePersonaStatus').style.display = 'none';
  showNanoToast('🎭 تم إلغاء الشخصية');
}

// ── Copy Helper ──
function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => showNanoToast('📋 اتنسخ!'));
}

// ── On Load: Restore persona if set ──
(function restorePersona() {
  const name = localStorage.getItem('modrek_persona_name');
  if (name) {
    document.getElementById('mePersonaStatus').style.display = 'block';
    document.getElementById('mePersonaName').textContent = name;
  }
})();

// ── Patch sendMessage to inject persona ──
const _origSendME = window.sendMessage;
window.sendMessage = async function() {
  const persona = localStorage.getItem('modrek_persona');
  if (persona) {
    const field = document.getElementById('inputField');
    if (field && field.value && !field.value.startsWith('[شخصية]')) {
      // prepend persona to system context via a hidden marker
      field.dataset.persona = persona;
    }
  }
  if (typeof _origSendME === 'function') return _origSendME.apply(this, arguments);
};

