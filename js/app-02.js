
// ═══════════════════════════════════════════════
//  LOGIN SYSTEM — مُدرِك (Google Sign-In + cloud sync)
// ═══════════════════════════════════════════════
const MODREK_API_BASE = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev';
const GOOGLE_CLIENT_ID = '897527312401-atn2281rhbgjhmvnurduo8ps921s3ir8.apps.googleusercontent.com';
const CHAT_KEY_PREFIX = 'modrek_chats_v9_';
const SYNC_SETTING_KEYS = ['modrek_theme', 'modrek_fs', 'modrek_persona', 'modrek_persona_name', 'modrek_model_v9', 'modrek_memory'];
let modrekSyncTimer = null;
let gisReady = false;

function gisInit() {
  if (window.ModrekNative) {
    if (gisReady) return;
    gisReady = true;
    const h = document.getElementById('googleBtnHost');
    if (h) {
      h.innerHTML = '<button type="button" id="nativeGoogleBtn" style="width:300px;max-width:100%;height:44px;border-radius:999px;border:1px solid #444;background:#1f1f1f;color:#fff;font:600 15px system-ui,Tahoma,sans-serif;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-4 6.9-9.9 7-17.1z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.6 2.3-8.6 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg><span>' + (document.documentElement.getAttribute('lang') === 'en' ? 'Continue with Google' : 'المواصلة باستخدام Google') + '</span></button>';
      document.getElementById('nativeGoogleBtn').onclick = function () { try { ModrekNative.googleSignIn(); } catch (e) {} };
    }
    return;
  }
  if (window.google && google.accounts && google.accounts.id) {
    if (gisReady) return;
    gisReady = true;
    google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onGoogleCredential, locale: (document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'ar') });
    const host = document.getElementById('googleBtnHost');
    if (host) {
      try {
        google.accounts.id.renderButton(host, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'pill', locale: (document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'ar'), width: 300 });
      } catch(e) { document.getElementById('googleFallback').style.display = 'block'; }
    }
  } else {
    setTimeout(gisInit, 400);
  }
}

function startGoogleSignIn() {
  if (gisReady) google.accounts.id.prompt();
}

async function onGoogleCredential(resp) {
  const errEl = document.getElementById('loginError');
  errEl.classList.remove('show');
  const bar = document.getElementById('loginProgressBar');
  if (bar) bar.style.width = '40%';
  try {
    const r = await fetch(MODREK_API_BASE + '/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: resp.credential })
    });
    const j = await r.json();
    if (!r.ok || !j.token) throw new Error((j.error && j.error.message) || 'auth failed');
    const session = {
      name: j.user.name || j.user.email.split('@')[0],
      email: j.user.email,
      photo: j.user.picture || '',
      plan: 'مجاني', loginTime: Date.now(), method: 'google', token: j.token
    };
    claimLocalData(j.user.email);
    localStorage.setItem('modrek_session', JSON.stringify(session));
    if (bar) bar.style.width = '70%';
    await syncNow({ boot: true });
    applySession(session, true);
  } catch(e) {
    if (bar) bar.style.width = '0';
    errEl.textContent = '⚠️ تعذّر تسجيل الدخول — تحقق من الاتصال وحاول مجدداً';
    errEl.classList.add('show');
  }
}

// ── Session boot ──
(function() {
  const session = localStorage.getItem('modrek_session');
  if (session) {
    try {
      const s = JSON.parse(session);
      if (s && s.name && s.token && Date.now() - s.loginTime < 30 * 24 * 60 * 60 * 1000) {
        applySession(s, false);
        validateSession(s);
        setTimeout(function(){ syncFromServer(); }, 0);
        return;
      }
    } catch(e) {}
  }
  // Opened from Telegram: the head script signs the person in, so the password form never appears there.
  if (document.documentElement.getAttribute('data-tg-login') === '1') return;
  document.getElementById('loginPage').style.display = 'flex';
  gisInit();
})();

async function validateSession(s) {
  try {
    const r = await fetch(MODREK_API_BASE + '/auth/session', { headers: { 'Authorization': 'Bearer ' + s.token } });
    if (r.status === 401) { modrekLogout(true); }
  } catch(e) {}
}

function applySession(session, animate) {
  if (animate) {
    document.getElementById('loginSuccess').classList.add('show');
    document.getElementById('loginProgressBar').style.width = '100%';
    setTimeout(() => enterApp(session), 2000);
  } else {
    document.getElementById('loginPage').style.display = 'none';
    updateAppUser(session);
  }
}

function enterApp(session) {
  localStorage.setItem('modrek_session', JSON.stringify(session));
  updateAppUser(session);
  const page = document.getElementById('loginPage');
  page.classList.add('hidden');
  setTimeout(() => { page.style.display = 'none'; }, 650);
}

function updateAppUser(session) {
  const nameEl = document.getElementById('sidebarUserName');
  if (!nameEl) {
    document.addEventListener('DOMContentLoaded', function() { updateAppUser(session); });
    return;
  }
  const planEl = document.getElementById('sidebarUserPlan');
  const avatarEl = document.getElementById('sidebarUserAvatar');
  if (nameEl) nameEl.textContent = session.name;
  if (planEl) planEl.textContent = session.plan || 'مجاني';
  if (avatarEl) {
    avatarEl.textContent = session.name ? session.name[0] : 'م';
    if (session.photo) {
      avatarEl.innerHTML = `<img src="${session.photo}" style="width:100%;height:100%;border-radius:10px;object-fit:cover">`;
    }
  }
}

// ── Cloud sync (chats + settings) ──
// Every cycle: GET remote -> merge with local -> (if changed) PUT with compare-and-set version. Chats merge by id,
// deletions travel as tombstones, settings merge per key by timestamp. Failed saves stay "dirty" and retry.
const SYNC_META_KEY = 'modrek_sync_meta', TOMB_KEY = 'modrek_tombs', SET_TS_KEY = 'modrek_set_ts', OWNER_KEY = 'modrek_sync_owner';
const rawSet = Storage.prototype.setItem.bind(localStorage);
let syncBusy = false, syncAgain = false, syncRetryMs = 0, syncRetryTimer = null, lastPull = 0, pendingReload = false;

function authToken() {
  try { const s = JSON.parse(localStorage.getItem('modrek_session') || '{}'); return s.token || null; } catch(e) { return null; }
}
function jget(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch(e) { return d; } }
function syncMeta() { return jget(SYNC_META_KEY, { ver: 0, dirty: false }); }
function setSyncMeta(m) { try { rawSet(SYNC_META_KEY, JSON.stringify(m)); } catch(e) {} }

function syncUi(state) {
  let el = document.getElementById('mzSyncPill');
  if (!el) {
    if (!document.body) return;
    el = document.createElement('div');
    el.id = 'mzSyncPill';
    el.style.cssText = 'position:fixed;left:12px;top:72px;z-index:9999;padding:6px 12px;border-radius:999px;font:600 12px/1.4 inherit;font-family:inherit;background:rgba(20,22,30,.92);color:#e8eaf0;border:1px solid rgba(255,255,255,.14);box-shadow:0 4px 14px rgba(0,0,0,.35);opacity:0;transition:opacity .25s;pointer-events:none;direction:rtl';
    document.body.appendChild(el);
  }
  const t = { syncing: '☁️ جاري المزامنة…', ok: '✓ تم الحفظ في حسابك', offline: '⚠️ مش متصل، المحادثات محفوظة عندك وهتتزامن لما النت يرجع', error: '⚠️ تعذّرت المزامنة، هنعيد المحاولة تلقائياً', big: '⚠️ حجم البيانات كبير، بعض المرفقات القديمة مش هتتزامن', auth: '⚠️ انتهت الجلسة، سجّل الدخول من جديد للمزامنة' }[state] || '';
  el.textContent = t;
  el.dataset.state = state;
  el.style.opacity = t ? '1' : '0';
  clearTimeout(el._h);
  if (state === 'ok' || state === 'syncing') el._h = setTimeout(function(){ el.style.opacity = '0'; }, state === 'ok' ? 2200 : 8000);
}

function localChatKeys() {
  const ks = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(CHAT_KEY_PREFIX)) ks.push(k); }
  return ks;
}
function collectLocalData() {
  const chats = {}, settings = {};
  localChatKeys().forEach(function(key) {
    try { const v = JSON.parse(localStorage.getItem(key)); if (Array.isArray(v)) chats[key.slice(CHAT_KEY_PREFIX.length)] = v; } catch(e) {}
  });
  chats._tombs = jget(TOMB_KEY, {});
  SYNC_SETTING_KEYS.forEach(function(k) { const v = localStorage.getItem(k); if (v !== null) settings[k] = v; });
  settings._ts = jget(SET_TS_KEY, {});
  return { chats: chats, settings: settings };
}

function chatTs(c) { return Number(c && c.ts) || 0; }
function mergeData(L, R) {
  const tombs = Object.assign({}, R.chats._tombs || {});
  Object.keys(L.chats._tombs || {}).forEach(function(id) { tombs[id] = Math.max(Number(tombs[id]) || 0, Number(L.chats._tombs[id]) || 0); });
  const cutoff = Date.now() - 90 * 86400000;
  Object.keys(tombs).forEach(function(id) { if ((Number(tombs[id]) || 0) < cutoff) delete tombs[id]; });
  const out = {};
  const models = {};
  Object.keys(L.chats).concat(Object.keys(R.chats)).forEach(function(m) { if (m !== '_tombs' && (Array.isArray(L.chats[m]) || Array.isArray(R.chats[m]))) models[m] = 1; });
  Object.keys(models).sort().forEach(function(m) {
    const byId = {};
    (R.chats[m] || []).concat(L.chats[m] || []).forEach(function(c) {
      if (!c || c.id === undefined || c.id === null) return;
      const id = String(c.id), o = byId[id];
      if (!o || chatTs(c) > chatTs(o) || (chatTs(c) === chatTs(o) && (c.msgs || []).length > (o.msgs || []).length)) byId[id] = c;
    });
    const arr = Object.keys(byId).map(function(id) { return byId[id]; }).filter(function(c) {
      const t = Number(tombs[String(c.id)]) || 0;
      return !(t && t >= chatTs(c));
    });
    arr.sort(function(a, b) { return chatTs(b) - chatTs(a); });
    out[m] = arr.slice(0, 100);
  });
  out._tombs = sortObj(tombs);
  const ts = {}, st = {};
  const lts = L.settings._ts || {}, rts = R.settings._ts || {};
  SYNC_SETTING_KEYS.forEach(function(k) {
    const lh = k in L.settings, rh = k in R.settings;
    if (!lh && !rh) return;
    const lt = Number(lts[k]) || 0, rt = Number(rts[k]) || 0;
    const useLocal = lh && (!rh || lt > rt);
    st[k] = useLocal ? L.settings[k] : R.settings[k];
    ts[k] = useLocal ? lt : rt;
  });
  st._ts = sortObj(ts);
  return { chats: sortObj(out), settings: sortObj(st) };
}

function fitForSync(d) {
  let s = JSON.stringify(d.chats);
  if (s.length <= 1500 * 1024) return { data: d, trimmed: false };
  const c = JSON.parse(s);
  Object.keys(c).forEach(function(m) { if (Array.isArray(c[m])) c[m].forEach(function(ch) { (ch.msgs || []).forEach(function(x) { if (x.files) delete x.files; }); }); });
  s = JSON.stringify(c);
  let guard = 400;
  while (s.length > 1500 * 1024 && guard-- > 0) {
    let big = null;
    Object.keys(c).forEach(function(m) { if (Array.isArray(c[m]) && c[m].length > 1 && (!big || c[m].length > c[big].length)) big = m; });
    if (!big) break;
    c[big].pop();
    s = JSON.stringify(c);
  }
  return { data: { chats: c, settings: d.settings }, trimmed: true };
}

function applyMerged(m) {
  let changed = false;
  Object.keys(m.chats).forEach(function(mod) {
    if (!Array.isArray(m.chats[mod])) return;
    const key = CHAT_KEY_PREFIX + mod, v = JSON.stringify(m.chats[mod]);
    if (localStorage.getItem(key) !== v) { try { rawSet(key, v); changed = true; } catch(e) {} }
  });
  localChatKeys().forEach(function(key) { if (!(key.slice(CHAT_KEY_PREFIX.length) in m.chats)) { try { localStorage.removeItem(key); changed = true; } catch(e) {} } });
  try { rawSet(TOMB_KEY, JSON.stringify(m.chats._tombs || {})); rawSet(SET_TS_KEY, JSON.stringify(m.settings._ts || {})); } catch(e) {}
  SYNC_SETTING_KEYS.forEach(function(k) {
    if (k in m.settings && localStorage.getItem(k) !== m.settings[k]) { try { rawSet(k, m.settings[k]); changed = true; } catch(e) {} }
  });
  return changed;
}
function refreshUi() {
  if (typeof window.__loadChats === 'function') {
    window.__loadChats();
    if (typeof window.__side === 'function') try { window.__side(''); } catch(e) {}
  }
}

async function syncNow(opts) {
  opts = opts || {};
  const token = authToken();
  if (!token) return;
  if (syncBusy) { syncAgain = true; return; }
  if (typeof isTyping !== 'undefined' && isTyping) { setTimeout(function(){ syncNow(opts); }, 4000); return; } // never merge under a reply that is being written
  syncBusy = true;
  const hdr = { 'Authorization': 'Bearer ' + token };
  try {
    let meta = syncMeta();
    if (meta.dirty || opts.boot) syncUi('syncing');
    for (let attempt = 0; attempt < 4; attempt++) {
      const url = MODREK_API_BASE + '/sync/data' + (!meta.dirty && !opts.boot && meta.ver ? '?since=' + meta.ver : '');
      const g = await fetch(url, { headers: hdr });
      if (g.status === 401) { syncUi('auth'); syncBusy = false; return; }
      if (!g.ok) throw new Error('get ' + g.status);
      const rj = await g.json();
      lastPull = Date.now();
      if (rj.unchanged) { meta.ver = rj.ver; setSyncMeta(meta); break; }
      const R = { chats: rj.chats || {}, settings: rj.settings || {} };
      R.chats._tombs = R.chats._tombs || {}; R.settings._ts = R.settings._ts || {};
      const L = collectLocalData();
      const merged = mergeData(L, R);
      const fit = fitForSync(merged);
      const same = JSON.stringify(sortObj(fit.data.chats)) === JSON.stringify(sortObj(R.chats)) && JSON.stringify(sortObj(fit.data.settings)) === JSON.stringify(sortObj(R.settings));
      // apply to this device (only when no reply is being generated right now)
      if (typeof isTyping !== 'undefined' && isTyping) { pendingReload = true; } else if (applyMerged(merged)) refreshUi();
      if (same) { meta.ver = Number(rj.ver) || 0; meta.dirty = false; setSyncMeta(meta); break; }
      // Send only what changed: one conversation after one message, not the whole account.
      const J = JSON.stringify, dChats = {}, dSets = {}, delKeys = [];
      Object.keys(fit.data.chats).forEach(function(k) { if (J(sortObj(fit.data.chats[k])) !== J(sortObj(R.chats[k] || null))) dChats[k] = fit.data.chats[k]; });
      Object.keys(R.chats).forEach(function(k) { if (!(k in fit.data.chats)) delKeys.push(k); });
      Object.keys(fit.data.settings).forEach(function(k) { if (J(fit.data.settings[k]) !== J(R.settings[k])) dSets[k] = fit.data.settings[k]; });
      const fullBody = J({ chats: fit.data.chats, settings: fit.data.settings, base: Number(rj.ver) || 0 });
      const patchBody = J({ chats: dChats, settings: dSets, del: delKeys, base: Number(rj.ver) || 0, patch: true });
      const p = await fetch(MODREK_API_BASE + '/sync/data', { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, hdr), body: (patchBody.length < fullBody.length * 0.8 ? patchBody : fullBody) });
      if (p.status === 409) { meta.ver = 0; meta.dirty = true; continue; } // somebody else wrote first: merge again
      if (p.status === 401) { syncUi('auth'); syncBusy = false; return; }
      if (p.status === 413) { syncUi('big'); meta.dirty = false; setSyncMeta(meta); break; }
      if (!p.ok) throw new Error('put ' + p.status);
      const pj = await p.json();
      meta.ver = Number(pj.ver) || 0; meta.dirty = false; setSyncMeta(meta);
      if (fit.trimmed) syncUi('big'); else syncUi('ok');
      break;
    }
    syncRetryMs = 0;
    if (!document.getElementById('mzSyncPill') || document.getElementById('mzSyncPill').dataset.state === 'syncing') syncUi('ok');
  } catch(e) {
    const m = syncMeta(); m.dirty = true; setSyncMeta(m);
    syncUi(navigator.onLine === false ? 'offline' : 'error');
    syncRetryMs = Math.min(syncRetryMs ? syncRetryMs * 2 : 5000, 300000);
    clearTimeout(syncRetryTimer);
    syncRetryTimer = setTimeout(function(){ syncNow(); }, syncRetryMs);
  }
  syncBusy = false;
  if (syncAgain) { syncAgain = false; syncNow(); }
}
function sortObj(o) { const r = {}; Object.keys(o || {}).sort().forEach(function(k) { r[k] = o[k]; }); return r; }

function scheduleSyncPush() {
  const m = syncMeta(); m.dirty = true; setSyncMeta(m);
  clearTimeout(modrekSyncTimer);
  modrekSyncTimer = setTimeout(function(){ syncNow(); }, 2000);
}
function pushSync() { scheduleSyncPush(); }
function syncFromServer() { return syncNow({ boot: true }); }

// record who owns the local data; never mix two accounts' chats on one device
function claimLocalData(email) {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== email) wipeLocalData();
  try { rawSet(OWNER_KEY, email); } catch(e) {}
  if (owner && owner !== email) refreshUi();
}
function wipeLocalData() {
  localChatKeys().forEach(function(k) { localStorage.removeItem(k); });
  [TOMB_KEY, SET_TS_KEY, SYNC_META_KEY, OWNER_KEY].concat(SYNC_SETTING_KEYS).forEach(function(k) { localStorage.removeItem(k); });
}
// deletions must be remembered so other devices don't bring the chat back
window.__tomb = function(id) { const t = jget(TOMB_KEY, {}); t[String(id)] = Date.now(); try { rawSet(TOMB_KEY, JSON.stringify(t)); } catch(e) {} };
window.__tombAll = function() { const t = jget(TOMB_KEY, {}); localChatKeys().forEach(function(k) { try { (JSON.parse(localStorage.getItem(k)) || []).forEach(function(c) { t[String(c.id)] = Date.now(); }); } catch(e) {} }); try { rawSet(TOMB_KEY, JSON.stringify(t)); } catch(e) {} scheduleSyncPush(); };

// Hook chat saving + settings changes into cloud sync once the app scripts are ready
window.addEventListener('load', function() {
  localStorage.setItem = function(k, v) {
    rawSet(k, v);
    if (SYNC_SETTING_KEYS.indexOf(k) >= 0) { const t = jget(SET_TS_KEY, {}); t[k] = Date.now(); try { rawSet(SET_TS_KEY, JSON.stringify(t)); } catch(e) {} }
    if (SYNC_SETTING_KEYS.indexOf(k) >= 0 || (k && k.startsWith(CHAT_KEY_PREFIX))) scheduleSyncPush();
  };
});
// pick up changes from other devices; retry unsent changes when back online / when the tab returns
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible' && authToken() && Date.now() - lastPull > 15000) syncNow();
});
window.addEventListener('online', function() { if (authToken()) syncNow(); });
setInterval(function() { if (document.visibilityState === 'visible' && authToken() && !syncBusy) syncNow(); }, 45000);

// ── Logout function (available in main app) ──
async function modrekLogout(auto) {
  // user-initiated logout: push unsent changes first, then remove this account's data from the device.
  // automatic logout (expired session): keep local data so nothing is lost; it is tagged with its owner.
  if (auto !== true) {
    try { if (authToken() && syncMeta().dirty) await Promise.race([syncNow(), new Promise(function(r){ setTimeout(r, 4000); })]); } catch(e) {}
    wipeLocalData();
  }
  localStorage.removeItem('modrek_session');
  location.reload();
}

// ── Per-user memory UI ──
function mzMemEsc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
async function mzMemCall(path, method, body){
  const t = authToken(); if (!t) throw new Error('auth');
  const r = await fetch(MODREK_API_BASE + path, { method: method || 'GET', headers: Object.assign({ 'Authorization': 'Bearer ' + t }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(function(){ return {}; });
  if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
  return j;
}
async function modrekOpenMemory(){
  try { document.getElementById('userMenu').style.display = 'none'; } catch(e) {}
  let m = document.getElementById('mzMemModal');
  if (m) m.remove();
  m = document.createElement('div');
  m.id = 'mzMemModal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:300;display:flex;align-items:center;justify-content:center;padding:16px';
  m.innerHTML = '<div dir="rtl" style="background:var(--surface2,#1e1e1e);color:var(--text,#eee);border:1px solid var(--border,#333);border-radius:16px;width:min(520px,100%);max-height:85vh;display:flex;flex-direction:column;padding:18px;font-family:inherit">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:16px">🧠 ذاكرتي</b><button id="mzMemX" style="background:none;border:none;color:inherit;font-size:20px;cursor:pointer">✕</button></div>'
    + '<div style="font-size:12px;color:var(--muted,#999);margin-bottom:10px">اللي مدرك فاكره عنك عشان يرد عليك أحسن. خاصة بحسابك بس، وتقدر تضيف أو تمسح أي حاجة.</div>'
    + '<div style="display:flex;gap:6px;margin-bottom:10px"><input id="mzMemIn" maxlength="200" placeholder="أضف معلومة (مثلاً: بدرس هندسة في إسكندرية)" style="flex:1;padding:9px;border-radius:9px;border:1px solid var(--border,#333);background:transparent;color:inherit;font-family:inherit"><button id="mzMemAdd" style="padding:9px 14px;border-radius:9px;border:none;background:var(--accent,#10a37f);color:#fff;font-family:inherit;cursor:pointer">إضافة</button></div>'
    + '<div id="mzMemList" style="overflow:auto;flex:1;min-height:60px"></div>'
    + '<button id="mzMemClear" style="margin-top:10px;padding:8px;border-radius:9px;border:1px solid var(--border,#333);background:transparent;color:#f6aea9;font-family:inherit;cursor:pointer">مسح كل الذاكرة</button></div>';
  document.body.appendChild(m);
  const listEl = m.querySelector('#mzMemList');
  function render(facts){
    if (!facts.length) { listEl.innerHTML = '<div style="color:var(--muted,#999);font-size:13px;padding:14px;text-align:center">لسه مفيش حاجة محفوظة. كلّم مدرك عن نفسك وهيفتكر.</div>'; return; }
    listEl.innerHTML = facts.map(function(f){ return '<div style="display:flex;gap:8px;align-items:flex-start;padding:8px 4px;border-bottom:1px solid var(--border2,#2a2a2a);font-size:14px"><span style="flex:1">' + mzMemEsc(f.fact) + '</span><button data-id="' + mzMemEsc(f.id) + '" style="background:none;border:none;color:var(--muted,#999);cursor:pointer;font-size:15px" title="حذف">🗑</button></div>'; }).join('');
    listEl.querySelectorAll('button[data-id]').forEach(function(b){ b.onclick = async function(){ try { render((await mzMemCall('/memory/delete/' + b.dataset.id, 'POST')).facts); } catch(e) { alert('تعذّر الحذف'); } }; });
  }
  m.onclick = function(e){ if (e.target === m) m.remove(); };
  m.querySelector('#mzMemX').onclick = function(){ m.remove(); };
  m.querySelector('#mzMemAdd').onclick = async function(){
    const inp = m.querySelector('#mzMemIn'); const v = inp.value.trim(); if (v.length < 4) return;
    try { render((await mzMemCall('/memory', 'POST', { fact: v })).facts); inp.value = ''; } catch(e) { alert(e.message || 'تعذّرت الإضافة'); }
  };
  m.querySelector('#mzMemClear').onclick = async function(){
    if (!confirm('مسح كل ما يعرفه مدرك عنك؟')) return;
    try { render((await mzMemCall('/memory/clear', 'POST')).facts); } catch(e) { alert('تعذّر المسح'); }
  };
  try { render((await mzMemCall('/memory')).facts); } catch(e) { listEl.textContent = 'سجّل الدخول بجوجل أولاً'; }
}
async function modrekDeleteAccount() {
  if (!confirm('سيتم حذف حسابك وكل محادثاتك وإعداداتك نهائياً من الخادم ومن هذا المتصفح. لا يمكن التراجع. تحب نكمّل؟')) return;
  try {
    const s = JSON.parse(localStorage.getItem('modrek_session') || '{}');
    const r = await fetch(MODREK_API_BASE + '/account/delete', { method: 'POST', headers: { 'Authorization': 'Bearer ' + s.token } });
    if (!r.ok) { alert('تعذّر حذف الحساب الآن، جرّب تاني'); return; }
    Object.keys(localStorage).filter(function (k) { return /^modrek/i.test(k); }).forEach(function (k) { localStorage.removeItem(k); });
    try { sessionStorage.clear(); } catch (e) {}
    alert('تم حذف حسابك وبياناتك');
    location.reload();
  } catch (e) { alert('تعذّر حذف الحساب الآن، جرّب تاني'); }
}
