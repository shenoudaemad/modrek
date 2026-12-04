
// ════════════════════════════════════════════════════
// EXTENDED MEMORY SYSTEM
// ════════════════════════════════════════════════════
let memoryDB = [];                 // facts from GET /memory — the same list the model receives
let memoryCategory = 'all';
let memSessionCount = parseInt(localStorage.getItem('modrek_sessions') || '0');
let memState = 'idle';

function updateMemoryStats() {
  const total = memoryDB.length;
  const auto = memoryDB.filter(m => (m.source || 'auto') === 'auto').length;
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('memStatTotal', total); set('memStatPinned', auto); set('memStatSessions', total - auto);
  const badge = document.getElementById('memCountBadge');
  if (badge) badge.textContent = total;
}
function updateMemCountBadge() { updateMemoryStats(); }
function saveMemoryDB() { updateMemoryStats(); }

function memSearchVal() { const i = document.getElementById('memSearch'); return i ? i.value : ''; }

async function memRefresh() {
  const list = document.getElementById('memoryList');
  try {
    const j = await mzMemCall('/memory');
    memoryDB = (j && j.facts) || []; memState = 'ready';
  } catch (e) {
    memoryDB = []; memState = 'error';
    if (list) list.innerHTML = '<div style="text-align:center;padding:36px 20px;color:var(--muted);font-size:13px;line-height:1.9">سجّل الدخول بحسابك عشان تشوف ذاكرتك.<br>الذاكرة بتتحفظ في حسابك مش في المتصفح.</div>';
  }
  updateMemoryStats();
  if (memState === 'ready') renderMemories(memSearchVal());
}

function openMemoryPanel() {
  document.getElementById('memoryPanel').classList.add('open');
  document.getElementById('memPanelOverlay').style.display = 'block';
  const list = document.getElementById('memoryList');
  if (list) list.innerHTML = '<div style="text-align:center;padding:30px;color:var(--muted);font-size:13px">⏳ بجيب ذاكرتك...</div>';
  updateMemoryStats();
  memRefresh();
}

function closeMemoryPanel() {
  document.getElementById('memoryPanel').classList.remove('open');
  document.getElementById('memPanelOverlay').style.display = 'none';
}

function switchMemTab(btn, cat) {
  document.querySelectorAll('#memoryPanel .mem-tab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
  memoryCategory = cat;
  renderMemories(memSearchVal());
}

function filterMemories(q) { renderMemories(q); }

function formatMemDate(iso) {
  if (!iso) return '';
  const d = new Date(String(iso).replace(' ', 'T') + (String(iso).indexOf('Z') > -1 ? '' : 'Z'));
  if (isNaN(d.getTime())) return '';
  const diff = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diff < 1) return 'الآن';
  if (diff < 60) return diff + ' دقيقة';
  if (diff < 1440) return Math.floor(diff / 60) + ' ساعة';
  return Math.floor(diff / 1440) + ' يوم';
}

function renderMemories(query) {
  const list = document.getElementById('memoryList');
  if (!list) return;
  query = query || '';
  let items = memoryDB.slice();
  if (memoryCategory === 'auto') items = items.filter(m => (m.source || 'auto') === 'auto');
  if (memoryCategory === 'manual') items = items.filter(m => m.source === 'manual');
  if (query) { const q = query.toLowerCase(); items = items.filter(m => String(m.fact || '').toLowerCase().indexOf(q) > -1); }
  if (!items.length) {
    list.innerHTML = '<div style="text-align:center;padding:36px 20px;color:var(--muted);font-size:13px;line-height:1.9">' + (memoryDB.length ? 'مفيش معلومة مطابقة للبحث.' : 'لسه مفيش حاجة في ذاكرتك.<br>كل مرة تقول معلومة عنك، مُدرِك يفتكرها هنا.') + '</div>';
    return;
  }
  list.innerHTML = items.map(m => {
    const auto = (m.source || 'auto') === 'auto';
    return '<div class="memory-item">'
      + '<div class="memory-item-content" style="color:var(--text);font-size:13.5px;line-height:1.7">' + mzMemEsc(m.fact || '') + '</div>'
      + '<div style="display:flex;align-items:center;gap:8px;margin-top:8px">'
      + '<span class="mem-tag" style="background:rgba(43,95,217,0.1);color:var(--accent3);border-color:rgba(43,95,217,0.2)">' + (auto ? '🤖 تلقائي' : '✍️ يدوي') + '</span>'
      + '<span class="memory-item-time">' + formatMemDate(m.created_at) + '</span>'
      + '<button data-mid="' + mzMemEsc(m.id) + '" style="margin-right:auto;padding:3px 10px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:11px;cursor:pointer;font-family:inherit">حذف</button>'
      + '</div></div>';
  }).join('');
  list.querySelectorAll('button[data-mid]').forEach(b => { b.onclick = () => deleteMemory(b.dataset.mid); });
}

async function deleteMemory(id) {
  try {
    const j = await mzMemCall('/memory/delete/' + encodeURIComponent(id), 'POST');
    memoryDB = (j && j.facts) || memoryDB.filter(m => m.id !== id);
    updateMemoryStats(); renderMemories(memSearchVal());
    if (typeof showToast === 'function') showToast('اتمسحت من الذاكرة');
  } catch (e) { if (typeof showToast === 'function') showToast('تعذّر الحذف'); }
}

function showAddMemoryModal() {
  const m = document.getElementById('addMemModal');
  if (m) m.classList.add('open');
}

async function saveNewMemory() {
  const f = (document.getElementById('memAddContent') || {}).value || '';
  const v = f.trim();
  if (v.length < 4) { if (typeof showToast === 'function') showToast('اكتب معلومة أطول شوية'); return; }
  try {
    const j = await mzMemCall('/memory', 'POST', { fact: v });
    memoryDB = (j && j.facts) || memoryDB;
    document.getElementById('addMemModal').classList.remove('open');
    document.getElementById('memAddContent').value = '';
    updateMemoryStats(); renderMemories(memSearchVal());
    if (typeof showToast === 'function') showToast('اتحفظت في ذاكرتك');
  } catch (e) {
    if (typeof showToast === 'function') showToast(e && e.message ? e.message : 'تعذّرت الإضافة');
  }
}

/* kept so older markup/calls don't throw */
function selectMemCat() {}
function setMemImportance() {}
function togglePinMemory() {}
function updatePinnedBar() {}
function closePinnedBar() {}
function injectMemoryToChat() {}
function buildMemoryContext() { return ''; }        /* the worker injects memory server-side */
function autoSaveMemoryFromConversation() {}        /* the worker extracts facts server-side */

function saveSelectionAsMemory() {
  const sel = (window.getSelection() ? window.getSelection().toString() : '').trim();
  if (!sel) return;
  const fact = sel.slice(0, 200);
  mzMemCall('/memory', 'POST', { fact }).then(j => {
    memoryDB = (j && j.facts) || memoryDB; updateMemoryStats();
    if (typeof showToast === 'function') showToast('اتحفظ في ذاكرتك');
  }).catch(() => { if (typeof showToast === 'function') showToast('سجّل الدخول الأول'); });
}

// ════════════════════════════════════════════════════
// DATA ANALYTICS SYSTEM
// ════════════════════════════════════════════════════
let analyticsData = {
  sessions: 0, messages: 0, likes: 0, regens: 0,
  daily: {}, topics: {}, models: {}
};

function loadAnalyticsData() {
  const saved = localStorage.getItem('modrek_analytics');
  if (saved) analyticsData = {...analyticsData, ...JSON.parse(saved)};
  // Ensure today exists
  const today = new Date().toLocaleDateString('ar-SA');
  if (!analyticsData.daily[today]) analyticsData.daily[today] = { msgs: 0, sessions: 1 };
}

function saveAnalyticsData() {
  localStorage.setItem('modrek_analytics', JSON.stringify(analyticsData));
}

function trackMessage(role) {
  loadAnalyticsData();
  analyticsData.messages++;
  const today = new Date().toLocaleDateString('ar-SA');
  if (!analyticsData.daily[today]) analyticsData.daily[today] = { msgs: 0, sessions: 0 };
  analyticsData.daily[today].msgs++;
  saveAnalyticsData();
}

function openAnalytics() {
  loadAnalyticsData();
  document.getElementById('analyticsPanel').classList.add('open');
  renderAnalytics();
  mzMemCall('/memory').then(j => { memoryDB = (j && j.facts) || memoryDB; renderAnalytics(); }).catch(() => {});
}

function closeAnalytics() {
  document.getElementById('analyticsPanel').classList.remove('open');
}

function switchAnTab(btn, tab) {
  document.querySelectorAll('.an-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.an-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('an-'+tab);
  if (panel) panel.classList.add('active');
  if (tab === 'usage') renderUsageTable();
  if (tab === 'topics') renderTopics();
}

/* Everything below is counted from the chats actually saved on this device. Nothing is estimated. */
function anRealStats() {
  const out = { conv: 0, msgs: 0, perDay: {}, byModel: {} };
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k.indexOf('modrek_chats_v9_') !== 0) continue;
      const mdl = k.slice('modrek_chats_v9_'.length);
      let arr = [];
      try { arr = JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { arr = []; }
      arr.forEach(c => {
        out.conv++;
        out.byModel[mdl] = (out.byModel[mdl] || 0) + 1;
        const d = new Date(c.ts || Date.now());
        const dk = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
        if (!out.perDay[dk]) out.perDay[dk] = { chats: 0, msgs: 0 };
        out.perDay[dk].chats++;
        (c.msgs || []).forEach(m => { if (m.role === 'user') { out.msgs++; out.perDay[dk].msgs++; } });
      });
    }
  } catch (e) {}
  return out;
}

function renderAnalytics() {
  const st = anRealStats();
  const sessions = st.conv;
  const msgs = st.msgs;
  window.__anReal = st;
  const mems = memoryDB.length;
  const el = (id, v) => { const e = document.getElementById(id); if(e) e.textContent = v; };
  el('anKpiChats', sessions);
  el('anKpiMsgs', msgs);
  el('anKpiMem', mems);
  const autoN = memoryDB.filter(m => (m.source || 'auto') === 'auto').length;
  const manN = mems - autoN;
  const C = 2 * Math.PI * 50;
  const a1 = mems ? C * autoN / mems : 0;
  const arc1 = document.getElementById('donutArc1'), arc2 = document.getElementById('donutArc2');
  if (arc1) arc1.setAttribute('stroke-dasharray', a1 + ' ' + (C - a1));
  if (arc2) { arc2.setAttribute('stroke-dasharray', (C - a1) + ' ' + a1); arc2.setAttribute('stroke-dashoffset', -a1); }
  el('anDonutVal', mems); el('leg1', autoN); el('leg2', manN);
  renderBarChart(st);
}

function renderBarChart(st) {
  const container = document.getElementById('anBarChart');
  const labels = document.getElementById('anBarLabels');
  if (!container) return;
  st = st || window.__anReal || anRealStats();
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const dk = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  const vals = days.map(d => (st.perDay[dk(d)] || {}).chats || 0);
  const maxV = Math.max.apply(null, vals.concat([1]));
  container.innerHTML = vals.map(v => '<div class="an-bar-wrap"><div class="an-bar-outer"><div class="an-bar" style="height:' + Math.round((v / maxV) * 100) + '%" title="' + v + '"></div></div></div>').join('');
  if (labels) {
    const dayNames = ['أحد','اثن','ثلا','أرب','خمس','جمع','سبت'];
    labels.innerHTML = days.map(d => '<span>' + dayNames[d.getDay()] + '</span>').join('');
  }
}

function renderUsageTable() {
  const tbody = document.getElementById('anUsageTbody');
  if (!tbody) return;
  const st = anRealStats();
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const dk = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  tbody.innerHTML = days.map(d => {
    const r = st.perDay[dk(d)] || { chats: 0, msgs: 0 };
    return '<tr><td style="color:var(--text)">' + d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'short' }) + '</td><td>' + r.chats + '</td><td>' + r.msgs + '</td></tr>';
  }).join('');
}

function renderTopics() {
  const cloud = document.getElementById('anTopicClouds');
  const cards = document.getElementById('anTopicCards');
  if (!cloud) return;
  cloud.innerHTML = '<div style="padding:24px;text-align:center;color:var(--muted);font-size:13px;line-height:1.9">تصنيف المواضيع محتاج قراءة محادثاتك على السيرفر، وده لسه مش مفعّل.<br>اللي متاح دلوقتي بشكل حقيقي: عدد الرسائل لكل يوم، وتقسيم الذاكرة.</div>';
  if (cards) cards.innerHTML = '';
}

function refreshAnalytics() {
  loadAnalyticsData();
  renderAnalytics();
  if (typeof showToast==='function') showToast('🔄 التحليلات اتحدّثت');
}

function exportAnalytics() {
  loadAnalyticsData();
  const data = { generated: new Date().toISOString(), sessions: analyticsData.sessions, messages: analyticsData.messages, memory_count: memoryDB.length, daily: analyticsData.daily };
  const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'modrek_analytics.json'; a.click();
  URL.revokeObjectURL(url);
  if (typeof showToast==='function') showToast('📥 البيانات اتصدّرت');
}

async function handleAnFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  analyzeUploadedFile(file.name, text);
}

function handleAnFileDrop(event) {
  event.preventDefault();
  document.getElementById('anUploadZone').classList.remove('dragover');
  const file = event.dataTransfer.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => analyzeUploadedFile(file.name, e.target.result);
  reader.readAsText(file);
}

async function analyzeUploadedFile(name, content) {
  const resultDiv = document.getElementById('anFileResult');
  const output = document.getElementById('anFileOutput');
  if (!resultDiv || !output) return;
  resultDiv.style.display = 'block';
  output.innerHTML = '<div style="color:var(--muted);animation:typingBounce 1s infinite">⏳ يتم تحليل الملف...</div>';
  const apiKey = typeof getApiKey === 'function' ? getApiKey() : null;
  if (!apiKey) {
    output.innerHTML = `<div style="color:var(--muted)"><strong>معاينة الملف:</strong> ${name}<br><br>${content.slice(0,500)}${content.length>500?'...':''}<br><br><em style="color:var(--gold)">تعذّر التحليل الذكي الآن</em></div>`;
    return;
  }
  try {
    const resp = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body: JSON.stringify({
        model:'claude-sonnet-4-20250514', max_tokens:1000,
        messages:[{role:'user', content:`حلّل هذا الملف (${name}) وأعطني ملخصاً شاملاً بالعربية يشمل: 1) نوع البيانات وهيكلها 2) أهم الإحصاءات 3) الأنماط والرؤى المهمة 4) التوصيات.\n\nمحتوى الملف:\n${content.slice(0,3000)}`}]
      })
    });
    const data = await resp.json();
    const result = data.content?.map(b=>b.text||'').join('') || 'الذكاء الاصطناعي معرفش يحلّل';
    output.innerHTML = result.replace(/\n/g,'<br>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>');
    if (typeof showToast==='function') showToast('✅ الملف اتحلّل!');
  } catch(e) {
    output.innerHTML = `<div style="color:var(--danger)">خطأ في التحليل: ${e.message}</div>`;
  }
}

async function generateInsights() {
  const output = document.getElementById('anInsightsOutput');
  if (!output) return;
  output.innerHTML = '<div style="text-align:center;padding:30px;color:var(--muted)">⏳ يتم توليد الرؤى الذكية...</div>';
  const apiKey = typeof getApiKey === 'function' ? getApiKey() : null;
  if (!apiKey) {
    output.innerHTML = `<div style="text-align:center;padding:30px;color:var(--muted)">تعذّر توليد الرؤى الآن</div>`;
    return;
  }
  loadAnalyticsData();
  try { const mj = await mzMemCall('/memory'); memoryDB = (mj && mj.facts) || memoryDB; } catch(e) {}
  const summary = `عدد الرسائل المسجّلة على الجهاز: ${analyticsData.messages}، عدد المعلومات في الذاكرة: ${memoryDB.length}`;
  try {
    const resp = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body: JSON.stringify({
        model:'claude-sonnet-4-20250514', max_tokens:800,
        messages:[{role:'user', content:`بناءً على بيانات استخدام مُدرِك: ${summary}\n\nأعطني 5 رؤى ذكية وتوصيات عملية لتحسين الإنتاجية مع مُدرِك. الرد بالعربية بأسلوب احترافي ومفيد مع نقاط واضحة.`}]
      })
    });
    const data = await resp.json();
    const text = data.content?.map(b=>b.text||'').join('') || '';
    output.innerHTML = `<div style="line-height:1.9;font-size:13px">${text.replace(/\n/g,'<br>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/^[-•]\s(.+)$/gm,'<div style="margin:6px 0;padding-right:12px;border-right:2px solid var(--accent)">$1</div>')}</div>`;
  } catch(e) {
    output.innerHTML = `<div style="color:var(--danger)">خطأ: ${e.message}</div>`;
  }
}

// ════════════════════════════════════════════════════
// CURSOR AI FEATURES
// ════════════════════════════════════════════════════
let selectedText = '';
let cursorToolbarTimeout = null;

// Monitor text selection in the chat area
document.addEventListener('mouseup', (e) => {
  const sel = window.getSelection();
  const text = sel.toString().trim();
  if (text.length > 10) {
    selectedText = text;
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    showCursorToolbar(rect.left, rect.bottom + window.scrollY + 8);
  } else {
    hideCursorToolbar();
  }
});

document.addEventListener('keyup', (e) => {
  const sel = window.getSelection().toString().trim();
  if (sel.length > 10) selectedText = sel;
  else if (!['Shift','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) hideCursorToolbar();
});

function showCursorToolbar(x, y) {
  clearTimeout(cursorToolbarTimeout);
  const tb = document.getElementById('cursorToolbar');
  if (!tb) return;
  tb.style.left = Math.min(x, window.innerWidth - 360) + 'px';
  tb.style.top = Math.min(y, window.innerHeight - 100) + 'px';
  tb.style.position = 'fixed';
  tb.classList.add('show');
}

function hideCursorToolbar() {
  clearTimeout(cursorToolbarTimeout);
  cursorToolbarTimeout = setTimeout(() => {
    const tb = document.getElementById('cursorToolbar');
    if (tb) tb.classList.remove('show');
  }, 200);
}

document.getElementById('cursorToolbar')?.addEventListener('mouseenter', () => clearTimeout(cursorToolbarTimeout));
document.getElementById('cursorToolbar')?.addEventListener('mouseleave', () => hideCursorToolbar());

async function ctAction(action) {
  if (!selectedText) { if(typeof showToast==='function') showToast('⚠️ حدّد نص الأول'); return; }
  const apiKey = typeof getApiKey === 'function' ? getApiKey() : null;
  if (!apiKey) { if(typeof showToast==='function') void 0; return; }
  const prompts = {
    improve: `حسّن هذا النص مع الحفاظ على معناه: "${selectedText}"`,
    fix: `صحّح الأخطاء النحوية والإملائية في: "${selectedText}"`,
    translate: `ترجم إلى الإنجليزية: "${selectedText}"`,
    explain: `اشرح هذا النص بالتفصيل: "${selectedText}"`,
    shorten: `اختصر هذا النص: "${selectedText}"`,
    expand: `وسّع وأثرِ هذا النص: "${selectedText}"`,
    'tone-formal': `حوّل هذا النص لأسلوب رسمي: "${selectedText}"`,
    formal: `حوّل هذا النص لأسلوب رسمي: "${selectedText}"`,
    code: `حوّل هذا الوصف إلى كود برمجي مناسب: "${selectedText}"`,
  };
  const prompt = prompts[action] || `عالج هذا النص: "${selectedText}"`;
  hideCursorToolbar();
  if(typeof showToast==='function') showToast('⏳ مُدرِك شغّال...');
  try {
    const resp = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body: JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:600, messages:[{role:'user', content:prompt}] })
    });
    const data = await resp.json();
    const result = data.content?.map(b=>b.text||'').join('') || '';
    // Inject result into input field
    const field = document.getElementById('inputField');
    if (field) field.value = result;
    if(typeof showToast==='function') showToast('✅ خلصنا! النتيجة في صندوق الكتابة');
    if(field) field.focus();
  } catch(e) {
    if(typeof showToast==='function') showToast('❌ خطأ: ' + e.message);
  }
}

function showAiEditBox() {
  hideCursorToolbar();
  const box = document.getElementById('aiEditBox');
  if (!box) return;
  box.style.position = 'fixed';
  box.style.left = '50%';
  box.style.top = '50%';
  box.style.transform = 'translate(-50%,-50%)';
  box.classList.add('show');
  document.getElementById('aiEditPrompt').focus();
}

function hideAiEditBox() {
  const box = document.getElementById('aiEditBox');
  if (box) box.classList.remove('show');
  const result = document.getElementById('aiEditResult');
  if (result) { result.classList.remove('show'); result.textContent = ''; }
}

async function runAiEdit() {
  const prompt = document.getElementById('aiEditPrompt').value.trim();
  if (!prompt) return;
  const apiKey = typeof getApiKey === 'function' ? getApiKey() : null;
  if (!apiKey) { if(typeof showToast==='function') void 0; return; }
  const resultEl = document.getElementById('aiEditResult');
  resultEl.textContent = '⏳ يعمل...';
  resultEl.classList.add('show');
  try {
    const resp = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body: JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:600, messages:[{role:'user', content:`النص الأصلي: "${selectedText||'مفيش نص متحدد'}"\n\nالتعديل المطلوب: ${prompt}\n\nنفّذ التعديل المطلوب فقط، بدون شرح إضافي.`}] })
    });
    const data = await resp.json();
    const result = data.content?.map(b=>b.text||'').join('') || '';
    resultEl.innerHTML = `<strong style="color:var(--success)">✅ النتيجة:</strong><br>${result.replace(/\n/g,'<br>')}`;
    const field = document.getElementById('inputField');
    if (field) field.value = result;
  } catch(e) {
    resultEl.textContent = '❌ ' + e.message;
  }
}

// Slash Commands
function setupSlashCommands() {
  const field = document.getElementById('inputField');
  const slashMenu = document.getElementById('slashMenu');
  if (!field || !slashMenu) return;
  
  // Place slash menu relative to input area
  const inputArea = field.closest('.input-box') || field.parentElement;
  if (inputArea && slashMenu.parentElement !== inputArea) {
    inputArea.style.position = 'relative';
    inputArea.appendChild(slashMenu);
  }

  field.addEventListener('input', function() {
    const val = this.value;
    if (val.startsWith('/') && val.length >= 1) {
      const query = val.slice(1).toLowerCase();
      const items = slashMenu.querySelectorAll('.slash-item');
      let visible = 0;
      items.forEach(item => {
        const name = item.querySelector('.slash-name').textContent.slice(1);
        const show = name.startsWith(query) || query === '';
        item.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      slashMenu.classList.toggle('show', visible > 0);
    } else {
      slashMenu.classList.remove('show');
    }
  });

  field.addEventListener('keydown', function(e) {
    if (slashMenu.classList.contains('show')) {
      const items = [...slashMenu.querySelectorAll('.slash-item:not([style*="none"])')];
      const selected = slashMenu.querySelector('.slash-item.selected');
      let idx = items.indexOf(selected);
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(idx+1, items.length-1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(idx-1, 0); }
      else if (e.key === 'Enter' && selected) { e.preventDefault(); selected.click(); return; }
      else if (e.key === 'Escape') { slashMenu.classList.remove('show'); return; }
      items.forEach(i => i.classList.remove('selected'));
      if (items[idx]) items[idx].classList.add('selected');
    }
  });

  field.addEventListener('blur', () => setTimeout(() => slashMenu.classList.remove('show'), 200));
}

function useSlashCmd(cmd) {
  const field = document.getElementById('inputField');
  const slashMenu = document.getElementById('slashMenu');
  const cmdMap = {
    '/code': 'اكتب كوداً بلغة ',
    '/explain': 'اشرح لي بالتفصيل: ',
    '/analyze': 'حلّل هذا: ',
    '/translate': 'ترجم إلى الإنجليزية: ',
    '/summarize': 'لخّص هذا: ',
    '/imagine': 'صف صورة احترافية لـ: ',
    '/debug': 'ابحث عن الأخطاء في هذا الكود:\n```\n\n```',
    '/email': 'اكتب بريداً إلكترونياً احترافياً عن: ',
    '/memory': 'تذكر أن: ',
  };
  if (field) {
    field.value = cmdMap[cmd] || cmd.slice(1) + ' ';
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    if (typeof autoResize === 'function') autoResize(field);
  }
  if (slashMenu) slashMenu.classList.remove('show');
}

// Context menu (right-click)
function openCursorFeatures() {
  document.getElementById('cursorInfoModal').classList.add('open');
}

document.addEventListener('contextmenu', (e) => {
  const inChat = e.target.closest('.chat-area, .msg-bubble-ai, .msg-bubble-user');
  if (!inChat) return;
  const sel = window.getSelection().toString().trim();
  if (!sel) return;
  e.preventDefault();
  selectedText = sel;
  const menu = document.getElementById('ctxMenu');
  if (menu) {
    menu.style.left = Math.min(e.clientX, window.innerWidth - 200) + 'px';
    menu.style.top = Math.min(e.clientY, window.innerHeight - 250) + 'px';
    menu.classList.add('show');
  }
});

document.addEventListener('click', () => closeCtxMenu());

function closeCtxMenu() {
  const menu = document.getElementById('ctxMenu');
  if (menu) menu.classList.remove('show');
}

function clearCtxSelection() {
  selectedText = '';
  window.getSelection().removeAllRanges();
}

// ════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════
(function init() {
  // Increment session count
  memSessionCount = parseInt(localStorage.getItem('modrek_sessions')||'0') + 1;
  localStorage.setItem('modrek_sessions', memSessionCount);
  
  loadAnalyticsData();
  updateMemCountBadge();
  updatePinnedBar();
  
  // Setup slash commands after DOM ready
  setTimeout(setupSlashCommands, 800);

  // Intercept sendMessage to track analytics and memory
  const origSend = window.sendMessage;
  if (typeof origSend === 'function') {
    window.sendMessage = async function() {
      const field = document.getElementById('inputField');
      const userMsg = field ? field.value.trim() : '';
      await origSend.apply(this, arguments);
      trackMessage('user');
      // Auto-save memory from conversation if relevant
      setTimeout(() => {
        const aiMsgs = document.querySelectorAll('.msg-bubble-ai');
        const lastAi = aiMsgs[aiMsgs.length-1];
        if (lastAi && userMsg) autoSaveMemoryFromConversation(userMsg, lastAi.textContent);
      }, 3000);
    };
  }
})();
