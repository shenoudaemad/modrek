// modrek-ai: admin API. Admin identity = verified Google email in ADMIN_EMAILS, checked on every request.
// Exposes account metadata and usage counts only. Never chat content, memory facts, or connection tokens.
import { EVAL_DDL, isAdditive } from './eval-schema.js';
import { GOLDEN, scoreCase, summarize, runRows, insertStatements } from './eval.js';
import { DOC_DDL } from './docs.js';
import { adminListPayments, adminDecide, liftSubmitBlock, setSubmitBlock, accountBlock, accountBlockMessage, REJECT_BLOCK_DAYS, REJECT_PERMANENT_AT, BILLING_CONFIG } from './billing.js';
import { sharedCooldowns } from './router.js';
import { drainEmailOutbox, ensureEmailSchema } from './notify_email.js';
import { storeGet, storePut, storeDel } from './store.js';
let adminSchemaOk = false;
export async function ensureAdminSchema(env) {
  if (adminSchemaOk) return;
  try {
    const c = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('users') WHERE name = 'disabled'").first();
    if (!c) await env.DB.prepare('ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0').run();
  } catch (e) { /* concurrent isolate */ }
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS usage_daily (user_id TEXT NOT NULL, day TEXT NOT NULL, requests INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day))').run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_email TEXT NOT NULL, action TEXT NOT NULL, target TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))").run();
  adminSchemaOk = true;
}
export async function bumpUsage(env, uid) {
  try {
    await ensureAdminSchema(env);
    await env.DB.prepare("INSERT INTO usage_daily (user_id, day, requests) VALUES (?, date('now'), 1) ON CONFLICT(user_id, day) DO UPDATE SET requests = requests + 1").bind(uid).run();
  } catch (e) { /* never block chat on stats */ }
}
export function adminEmails(env) {
  return String(env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}
export function isAdminEmail(env, email) {
  return !!email && adminEmails(env).includes(String(email).toLowerCase());
}
export async function getFlags(env) {
  let f = {};
  try { f = JSON.parse((await storeGet(env, 'admin_flags')) || '{}'); } catch (e) { f = {}; }
  return { signups_open: f.signups_open !== false, announcement: String(f.announcement || '').slice(0, 300) };
}
async function audit(env, email, action, target) {
  try { await env.DB.prepare('INSERT INTO admin_audit (admin_email, action, target) VALUES (?, ?, ?)').bind(email, action, target || null).run(); } catch (e) {}
}
// Opened as a plain link, a navigation cannot carry an Authorization header and there may be no page key in
// the URL. So the page boots as a tiny shell: it reads the admin session the app already stores, asks for a
// page key, and replaces itself with the real page. A non-admin gets a clear refusal instead of a blank page.
const BOOTSTRAP_PAGE = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>طلبات الدفع — Modrek</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0912;color:#ece7fb;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,sans-serif;text-align:center;padding:24px}
p{font-size:14px;color:#a9a3bd;margin:0}a{color:#b79cff}</style></head>
<body><p id="m">بفتح الصفحة…</p>
<script>
(function(){
  var t='';try{t=(JSON.parse(localStorage.getItem('modrek_session')||'{}').token)||''}catch(e){}
  var EP='https://modrek-ai.shenoudaemadofficialpage.workers.dev';
  var m=document.getElementById('m');
  if(!t){m.innerHTML='محتاج تسجل دخول من التطبيق الأول. <a href="https://modrek.pages.dev/app">افتح التطبيق</a>';return}
  fetch(EP+'/admin/page-key',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+t},body:'{}'})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));return j})})
    .then(function(j){location.replace(j.url)})
    .catch(function(e){m.innerHTML='مش مصرح لك بالصفحة دي. <a href="https://modrek.pages.dev/app">رجوع للتطبيق</a><br><span style="font-size:12px;color:#6f6a80">'+String(e.message).slice(0,80)+'</span>'});
})();
</script></body></html>`;
const REQUESTS_PAGE = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>طلبات الدفع — Modrek</title>
<style>
:root{--bg:#0b0912;--card:#141122;--card2:#1b1730;--line:rgba(183,156,255,.18);--txt:#ece7fb;--mut:#a9a3bd;--gold:#d9b866;--vio:#b79cff;--ok:#4ec98a;--warn:#e0b34d;--bad:#e06c6c}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(900px 420px at 85% -10%,rgba(124,92,219,.18),transparent 60%),var(--bg);color:var(--txt);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,sans-serif;padding:16px}
h1{font-size:18px;margin:0 0 2px}.sub{color:var(--mut);font-size:12.5px;margin-bottom:14px}
.top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.count{background:linear-gradient(135deg,var(--gold),var(--vio));color:#150f06;font-weight:800;border-radius:999px;padding:5px 12px;font-size:13px}
.tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}
.tab{background:var(--card);border:1px solid var(--line);color:var(--txt);border-radius:999px;padding:6px 14px;font-size:13px;cursor:pointer}
.tab.on{background:rgba(183,156,255,.16);border-color:var(--vio)}
.row{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-bottom:10px}
.hd{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
.who b{font-size:14.5px;unicode-bidi:plaintext;text-align:start}.who span{display:block;color:var(--mut);font-size:12px;unicode-bidi:plaintext;text-align:start}
.st{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap}
.st.pending{background:rgba(224,179,77,.16);color:var(--warn)}.st.approved{background:rgba(78,201,138,.16);color:var(--ok)}.st.rejected{background:rgba(224,108,108,.16);color:var(--bad)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:10px}
.k{font-size:11px;color:var(--mut);margin-bottom:2px}.v{font-size:13.5px;font-weight:600}.v.ltr{direction:ltr;text-align:right;font-family:ui-monospace,Menlo,monospace}
.acts{display:flex;gap:8px}
button.act{border:0;border-radius:10px;padding:8px 16px;font-size:13px;font-weight:700;cursor:pointer}
.ok{background:var(--ok);color:#06150d}.no{background:rgba(224,108,108,.18);color:#ffb3b3;border:1px solid rgba(224,108,108,.45)}
.empty{color:var(--mut);text-align:center;padding:30px;font-size:13.5px}
.note{color:var(--mut);font-size:12px;margin-top:6px}
</style></head><body>
<h1>طلبات الدفع</h1><div class="sub">فودافون كاش · مراجعة يدوية · <a href="https://modrek.pages.dev/app" style="color:#b79cff">رجوع للتطبيق</a></div>
<div class="top"><div class="count" id="pend">…</div><div class="sub" style="margin:0">طلب مستني المراجعة</div></div>
<div class="tabs"><button class="tab on" data-s="all">الكل</button><button class="tab" data-s="pending">قيد المراجعة</button><button class="tab" data-s="approved">مقبول</button><button class="tab" data-s="rejected">مرفوض</button><button class="tab" data-s="blocked" id="btab">محظور</button></div>
<div id="list" class="empty">جاري التحميل…</div>
<script src="https://modrek-ai.shenoudaemadofficialpage.workers.dev/admin/requests.js?v=1"></script></body></html>`;
const REQUESTS_JS = String.raw`var TOK='';try{TOK=(JSON.parse(localStorage.getItem('modrek_session')||'{}').token)||''}catch(e){}
var PK='';try{PK=(new URLSearchParams(location.search).get('k'))||''}catch(e){}
var API='https://modrek-ai.shenoudaemadaofficiapage.workers.dev';
var EP='https://modrek-ai.shenoudaemadofficialpage.workers.dev';
var cur='all';
function tok(){return TOK}
function fmt(ms){try{return new Date(Number(ms)).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var LBL={pro_monthly:'Pro شهري',pro_yearly:'Pro سنوي',monthly:'Max شهري',yearly:'Max سنوي'};
function badge(s){return '<span class="st '+s+'">'+(s==='pending'?'قيد المراجعة':s==='approved'?'مقبول':'مرفوض')+'</span>'}
function row(p){
  var name=p.name&&String(p.name).trim()?p.name:'—';
  var h='<div class="row"><div class="hd"><div class="who"><b dir="auto">'+esc(name)+'</b><span dir="ltr">'+esc(p.email||'')+'</span></div>'+badge(p.status)+'</div>';
  h+='<div class="grid">'
   +'<div><div class="k">الباقة</div><div class="v">'+esc(LBL[p.plan]||p.plan)+'</div></div>'
   +'<div><div class="k">المبلغ</div><div class="v">'+esc(p.amount)+' جنيه</div></div>'
   +'<div><div class="k">رقم فودافون</div><div class="v ltr">'+esc(p.sender)+'</div></div>'
   +'<div><div class="k">رقم العملية</div><div class="v ltr">'+esc(p.ref)+'</div></div>'
   +'<div><div class="k">تاريخ التقديم</div><div class="v">'+fmt(p.created_at)+'</div></div>'
   +(p.decided_at?'<div><div class="k">تاريخ المراجعة</div><div class="v">'+fmt(p.decided_at)+'</div></div>':'')
   +(p.decided_by?'<div><div class="k">بواسطة</div><div class="v ltr">'+esc(p.decided_by)+'</div></div>':'')
   +'</div>';
  if(p.note)h+='<div class="note">ملاحظة: '+esc(p.note)+'</div>';
  if(p.status==='pending')h+='<div class="acts"><button class="act ok" data-a="approve" data-i="'+p.id+'">موافقة</button><button class="act no" data-a="reject" data-i="'+p.id+'">رفض</button></div>';
  return h+'</div>';
}
function hdrs(){var h={};if(tok())h.Authorization='Bearer '+tok();if(PK)h['X-Modrek-Page-Key']=PK;return h}
function get(u){return fetch(EP+u,{headers:hdrs(),cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})}
function sbRow(x){
  var nm=x.name&&String(x.name).trim()?x.name:(x.email||x.user_id);
  var perm=!!x.permanent;
  var tag=perm?'دائم':(Number(x.minutes_left)>0?('باقي '+esc(x.minutes_left)+' دقيقة'):('باقي '+esc(x.days_left)+' يوم'));
  return '<div class="row" style="border-color:'+(perm?'rgba(224,108,108,.55)':'rgba(224,179,77,.45)')+'"><div class="hd"><div class="who"><b dir="auto">'+esc(nm)+'</b><span dir="ltr">'+esc(x.email||'')+'</span></div><span class="st '+(perm?'rejected':'pending')+'">ممنوع من طلبات الدفع · '+tag+'</span></div>'
    +'<div class="grid"><div><div class="k">عدد الرفض</div><div class="v">'+esc(x.reject_count)+' مرة</div></div><div><div class="k">السبب</div><div class="v">'+esc(x.reason||'-')+'</div></div><div><div class="k">'+(perm?'الحالة':'بينتهي')+'</div><div class="v">'+(perm?'دائم — مش بينتهي لوحده':fmt(x.until))+'</div></div><div><div class="k">محجوب من</div><div class="v">'+fmt(x.created_at)+'</div></div></div>'
    +((x.last_ref||x.last_decided_at)?('<div class="note">الرفض اللي سببه: '+esc(LBL[x.last_plan]||x.last_plan||'')+' · '+esc(x.last_amount)+' جنيه · رقم العملية '+esc(x.last_ref||'-')+' · '+fmt(x.last_decided_at)+'</div>'):'')
    +'<div class="acts"><button class="act '+(perm?'ok':'no')+'" data-sb="'+esc(x.user_id)+'">'+(perm?'فك الحجب الدائم':'فك الحجب قبل الميعاد')+'</button></div></div>';
}
function sbHost(){
  var h=document.getElementById('sbh');
  if(!h){h=document.createElement('div');h.id='sbh';var l=document.getElementById('list');l.parentNode.insertBefore(h,l)}
  return h;
}
function sbWire(){
  document.querySelectorAll('button[data-sb]').forEach(function(b){b.onclick=function(){
    if(!confirm('فك الحجب عن الحساب ده؟ عدد الرفض هيفضل زي ما هو.'))return;
    b.disabled=true;b.textContent='…';
    fetch(EP+'/admin/submit-block',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},hdrs()),body:JSON.stringify({user_id:b.getAttribute('data-sb')})})
      .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));return j})})
      .then(function(){load()}).catch(function(err){alert('فشل: '+err.message);b.disabled=false;b.textContent='فك الحجب قبل الميعاد'});
  }});
}
function load(){
  if(cur==='blocked'){blocksView();return}
  var l=document.getElementById('list');l.className='empty';l.textContent='جاري التحميل…';
  get('/admin/payments?status='+cur).then(function(j){
    var ps=j.payments||[];document.getElementById('pend').textContent=String(j.pending||0);
    var sbs=j.submit_blocks||[];
    var host=sbHost();
    host.innerHTML=sbs.length?('<div class="sub" style="margin:14px 0 6px">ممنوعين من تقديم طلبات دفع — '+esc(j.reject_block_days||10)+' أيام بعد الرفض، والدائم بعد '+esc(j.reject_permanent_at||3)+' رفض</div>'+sbs.map(sbRow).join('')):'';
    sbWire();
    if(!ps.length){l.className='empty';l.textContent='مفيش طلبات في القسم ده.';return}
    l.className='';l.innerHTML=ps.map(row).join('');
  }).catch(function(e){l.className='empty';l.textContent='مش قادر أجيب الطلبات ('+e.message+')'});
}
document.querySelectorAll('.tab').forEach(function(t){t.onclick=function(){document.querySelectorAll('.tab').forEach(function(x){x.classList.remove('on')});t.classList.add('on');cur=t.getAttribute('data-s');load()}});
document.addEventListener('click',function(e){
  var b=e.target.closest('button.act');if(!b)return;
  var id=Number(b.getAttribute('data-i')),act=b.getAttribute('data-a');
  var note='',cust='';
  if(act==='reject'){note=prompt('سبب الرفض الداخلي (مش بيوصل للعميل)')||'';cust=prompt('السبب للعميل (اختياري — لو سايبه فاضي هيتبعت رد مهذب ثابت)')||'';}
  b.disabled=true;b.textContent='…';
  fetch(EP+'/admin/payment',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},hdrs()),body:JSON.stringify({id:id,action:act,note:note,note_customer:cust})})
   .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));return j})})
   .then(function(){load()}).catch(function(err){alert('فشل: '+err.message);b.disabled=false;b.textContent=act==='approve'?'موافقة':'رفض'});
});
function setBlockTab(n){
  var t=document.getElementById('btab');if(t)t.textContent='محظور'+(n?' ('+n+')':'');
}
function blockRow(x){
  var nm=x.name&&String(x.name).trim()?x.name:(x.email||x.user_id);
  return '<div class="row" style="border-color:rgba(224,108,108,.45)"><div class="hd"><div class="who"><b dir="auto">'+esc(nm)+'</b><span dir="ltr">'+esc(x.email||'')+'</span></div><span class="st rejected">محجوب</span></div>'
    +'<div class="grid"><div><div class="k">السبب</div><div class="v">'+esc(x.reason)+'</div></div><div><div class="k">الدليل</div><div class="v ltr">'+esc(x.evidence||'-')+'</div></div><div><div class="k">التاريخ</div><div class="v">'+fmt(x.created_at)+'</div></div><div><div class="k">بواسطة</div><div class="v">'+esc(x.by||'auto')+'</div></div></div>'
    +'<div class="acts"><button class="act ok" data-u="'+esc(x.user_id)+'">فك الحجب</button></div></div>';
}
function wireUnblock(host){
  host.querySelectorAll('button[data-u]').forEach(function(b){b.onclick=function(){
    if(!confirm('فك الحجب عن الحساب ده؟'))return;b.disabled=true;b.textContent='…';
    fetch(EP+'/admin/unblock',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},hdrs()),body:JSON.stringify({user_id:b.getAttribute('data-u')})})
      .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));return j})})
      .then(function(){blocksView()}).catch(function(e){alert('فشل: '+e.message);b.disabled=false;b.textContent='فك الحجب'});
  }});
}
function blocksView(){
  var l=document.getElementById('list');l.className='empty';l.textContent='جاري التحميل…';
  get('/admin/blocks').then(function(j){
    var bs=(j.blocks||[]).filter(function(x){return x.active});
    setBlockTab(bs.length);
    if(!bs.length){l.className='empty';l.textContent='مفيش حسابات محجوبة.';return}
    l.className='';
    l.innerHTML='<div style="margin:2px 0 10px;font-size:12px;font-weight:700;color:#ffb3b3">حسابات محجوبة ('+bs.length+')</div>'+bs.map(blockRow).join('');
    wireUnblock(l);
  }).catch(function(e){l.className='empty';l.textContent='مش قادر أجيب المحجوبين ('+e.message+')'});
}
function blockCount(){get('/admin/blocks').then(function(j){setBlockTab((j.blocks||[]).filter(function(x){return x.active}).length)}).catch(function(){})}
load();blockCount();`;


// Short-lived page key: the admin page is opened by a real browser navigation, which cannot carry an
// Authorization header. The app mints this key from an admin session; it is scoped to the admin routes and
// expires in ten minutes.
async function pageKeySig(env, payload) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(env.SESSION_SECRET || 'k')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function mintPageKey(env, uid, email) {
  const exp = Date.now() + 10 * 60 * 1000;
  const payload = String(uid) + '.' + exp;
  return payload + '.' + (await pageKeySig(env, payload));
}
export async function verifyPageKey(env, token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const uid = parts[0], exp = parts[1], sig = parts[2];
    if (!(Number(exp) > Date.now())) return null;
    if ((await pageKeySig(env, uid + '.' + exp)) !== sig) return null;
    const u = await env.DB.prepare('SELECT id, email FROM users WHERE id = ?').bind(uid).first();
    if (!u || !isAdminEmail(env, u.email)) return null;
    return { uid: u.id, email: u.email };
  } catch (e) { return null; }
}

export async function handleAdmin(request, env, origin, deps, path) {
  const { requireAuth, jsonOk, jsonError } = deps;
  // The page's script is code, not data: a <script src> cannot carry a header, so it is served before the auth check.
  // Everything it reads still goes through the gated JSON routes below.
  if (path === '/admin/requests.js' && request.method === 'GET') return new Response(REQUESTS_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
  // The page itself: served before the auth gate so a plain link (and the Pages redirect) opens a real page.
  // It carries no data; the JSON routes below still require an admin session or a valid page key.
  if (path === '/admin/requests' && request.method === 'GET') {
    const u0 = new URL(request.url);
    const pk0 = u0.searchParams.get('k') || request.headers.get('X-Modrek-Page-Key') || '';
    let authed = false;
    if (pk0) { try { authed = !!(await verifyPageKey(env, pk0)); } catch (e) {} }
    if (!authed) { try { const a0 = await requireAuth(request, env, origin); if (!a0.error && a0.user && isAdminEmail(env, a0.user.email)) authed = true; } catch (e) {} }
    const h = { 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': origin || 'https://modrek.pages.dev', 'Vary': 'Origin' };
    return new Response(authed ? REQUESTS_PAGE : BOOTSTRAP_PAGE, { headers: h });
  }
  const a = await requireAuth(request, env, origin);
  let adminEmail = (!a.error && a.user && isAdminEmail(env, a.user.email)) ? a.user.email : '';
  if (!adminEmail) {
    const pk = request.headers.get('X-Modrek-Page-Key') || new URL(request.url).searchParams.get('k') || '';
    if (pk) { const v = await verifyPageKey(env, pk); if (v) adminEmail = v.email; }
  }
  if (!adminEmail) return a.error || jsonError(403, 'غير مصرح', origin, 'permission_error');
  await ensureAdminSchema(env);
  const me = adminEmail.toLowerCase();
  const url = new URL(request.url);
  if (path === '/admin/overview' && request.method === 'GET') {
    const q = async (sql) => (await env.DB.prepare(sql).first()) || {};
    const u = await q("SELECT COUNT(*) total, SUM(created_at >= datetime('now','-1 day')) new1, SUM(created_at >= datetime('now','-7 day')) new7, SUM(last_login_at >= datetime('now','-1 day')) act1, SUM(last_login_at >= datetime('now','-7 day')) act7, SUM(disabled=1) disabled FROM users");
    const d = await q('SELECT COUNT(*) rows_, COALESCE(SUM(length(chats_json)),0) bytes FROM user_data');
    const r = await q("SELECT COALESCE(SUM(CASE WHEN day = date('now') THEN requests END),0) today, COALESCE(SUM(requests),0) week FROM usage_daily WHERE day >= date('now','-6 day')");
    let conns = [];
    try { conns = (await env.DB.prepare('SELECT provider, COUNT(*) n FROM connections GROUP BY provider ORDER BY n DESC').all()).results || []; } catch (e) {}
    const series = (await env.DB.prepare("SELECT day, SUM(requests) n FROM usage_daily WHERE day >= date('now','-6 day') GROUP BY day ORDER BY day").all()).results || [];
    return jsonOk({ users: u, storage: d, requests: r, connections: conns, series, flags: await getFlags(env) }, origin);
  }
  // A read-only export of the database, admin only: the schema plus one table at a time, paged. It is
  // how a real backup is taken from the same source of truth without a separate database credential.
  // Every statement here is a SELECT, the table name is checked against sqlite_master, and a page is
  // capped at 500 rows.
  if (path === '/admin/export' && request.method === 'GET') {
    const meta = (await env.DB.prepare(
      "SELECT type, name, sql FROM sqlite_master WHERE type IN ('table','index') AND name NOT LIKE 'sqlite_%' ORDER BY type DESC, name"
    ).all()).results || [];
    const tables = meta.filter((m) => m.type === 'table').map((m) => m.name);
    const t = String(url.searchParams.get('table') || '');
    if (!t) return jsonOk({ tables, schema: meta }, origin);
    if (!/^[a-z_][a-z0-9_]*$/.test(t) || !tables.includes(t)) return jsonError(400, 'جدول غير معروف', origin);
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 500, 1), 500);
    const offset = Math.max(Number(url.searchParams.get('cursor')) || 0, 0);
    let count = null;
    try { const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM "' + t + '"').first(); count = c ? c.n : null; } catch (e) {}
    let rows = [];
    let note = '';
    try {
      rows = (await env.DB.prepare('SELECT * FROM "' + t + '" ORDER BY rowid LIMIT ? OFFSET ?').bind(limit, offset).all()).results || [];
    } catch (e) {
      // A WITHOUT ROWID table has no rowid to order by; page it as the engine returns it.
      try { rows = (await env.DB.prepare('SELECT * FROM "' + t + '" LIMIT ? OFFSET ?').bind(limit, offset).all()).results || []; note = 'no-rowid'; }
      catch (e2) { return jsonError(500, 'تعذر تصدير الجدول: ' + String((e2 && e2.message) || e2).slice(0, 120), origin); }
    }
    return jsonOk({ table: t, limit, offset, count, rows, note, next: rows.length === limit ? offset + limit : null }, origin);
  }
  // Runs the evaluation tables' additive DDL. The statements are a fixed list in eval-schema.js and each
  // one is checked to be a CREATE ... IF NOT EXISTS before it runs: this endpoint cannot alter or delete.
  if (path === '/admin/migrate-eval' && request.method === 'POST') {
    const done = [];
    for (const sql of [...EVAL_DDL, ...DOC_DDL]) {
      if (!isAdditive(sql)) return jsonError(400, 'رفضت جملة غير إضافية', origin);
      await env.DB.prepare(sql).run();
      done.push(sql.split('\n')[0].slice(0, 80));
    }
    return jsonOk({ applied: done.length, statements: done }, origin);
  }
  // The golden set, without the answers: the caller runs the cases against the real chat endpoint and
  // posts the raw answers back, so scoring stays in one place (eval.js) and the dataset never leaves here.
  if (path === '/admin/eval/cases' && request.method === 'GET') {
    const n = Math.min(Math.max(Number(url.searchParams.get('limit')) || 6, 1), 10);
    const seen = new Set();
    const first = [];
    for (const c of GOLDEN) { if (seen.has(c.category)) continue; seen.add(c.category); first.push(c); }
    const picked = first.concat(GOLDEN.filter((c) => !first.includes(c))).slice(0, n);
    return jsonOk({ cases: picked.map((c) => ({ id: c.id, lang: c.lang, category: c.category, prompt: c.prompt })), cap: 10 }, origin);
  }
  // Scores the answers that came back and stores the run. The caller sends raw text, latency and tokens;
  // the rubric, the floors and the storage rows all come from eval.js.
  if (path === '/admin/eval/ingest' && request.method === 'POST') {
    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.answers) || !body.answers.length) return jsonError(400, 'مفيش إجابات', origin);
    const byId = new Map(GOLDEN.map((c) => [c.id, c]));
    const results = [];
    for (const a of body.answers.slice(0, 10)) {
      const c = byId.get(String(a && a.caseId));
      if (!c) continue;
      // Cost is about what the answer costs to write, not what the prompt costs to send: output tokens only.
      const outTok = Number(a.outputTokens != null ? a.outputTokens : a.tokens) || 0;
      results.push(scoreCase(c, String(a.text || ''), { ms: Number(a.ms) || 0, tokens: outTok }));
    }
    if (!results.length) return jsonError(400, 'مفيش حالة معروفة في الإجابات', origin);
    const nowIso = new Date().toISOString();
    const run = {
      runId: 'run-' + Date.now().toString(36),
      tag: String(body.tag || 'live').slice(0, 40),
      startedAt: body.startedAt || nowIso,
      finishedAt: nowIso,
      results,
      summary: summarize(results),
    };
    const rows = runRows(run);
    for (const st of insertStatements(rows)) await env.DB.prepare(st.sql).bind(...st.params).run();
    return jsonOk({ runId: run.runId, cases: run.summary.cases, passed: run.summary.passed, score: run.summary.score }, origin);
  }
  // Evaluation runs. The tables are created by migrations/0003_eval.sql; until that has run this answers
  // with migrated:false instead of an error, so the dashboard can say so plainly.
  if (path === '/admin/eval' && request.method === 'GET') {
    try {
      const runs = (await env.DB.prepare(
        'SELECT id, tag, started_at, finished_at, cases, passed, score, tokens, latency_avg_ms, latency_p95_ms, summary_json FROM eval_runs ORDER BY started_at DESC LIMIT 20'
      ).all()).results || [];
      if (!runs.length) return jsonOk({ migrated: true, runs: [], latest: null, results: [] }, origin);
      const latest = runs[0];
      const results = (await env.DB.prepare(
        'SELECT case_id, lang, category, score, passed, criteria_json, latency_ms, tokens, output, note, err FROM eval_results WHERE run_id = ? ORDER BY id'
      ).bind(latest.id).all()).results || [];
      return jsonOk({ migrated: true, runs, latest, results }, origin);
    } catch (e) {
      const m = String((e && e.message) || e);
      if (/no such table/i.test(m)) return jsonOk({ migrated: false, runs: [], latest: null, results: [] }, origin);
      return jsonError(500, 'تعذر قراءة نتائج التقييم', origin);
    }
  }
  if (path === '/admin/users' && request.method === 'GET') {
    const term = '%' + String(url.searchParams.get('q') || '').slice(0, 60).toLowerCase() + '%';
    const rows = (await env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.picture, u.created_at, u.last_login_at, u.disabled,
        COALESCE((SELECT length(chats_json) FROM user_data d WHERE d.user_id = u.id),0) chats_bytes,
        COALESCE((SELECT requests FROM usage_daily g WHERE g.user_id = u.id AND g.day = date('now')),0) req_today,
        COALESCE((SELECT SUM(requests) FROM usage_daily g WHERE g.user_id = u.id AND g.day >= date('now','-6 day')),0) req_week,
        COALESCE((SELECT group_concat(provider) FROM connections c WHERE c.user_id = u.id),'') providers
       FROM users u WHERE lower(u.email) LIKE ? OR lower(COALESCE(u.name,'')) LIKE ? ORDER BY u.created_at DESC LIMIT 200`
    ).bind(term, term).all()).results || [];
    rows.forEach((x) => { x.is_admin = isAdminEmail(env, x.email); x.providers = x.providers ? x.providers.split(',') : []; });
    return jsonOk({ users: rows }, origin);
  }
  // Every account with what the admin needs at a glance: tier, when it ends, how many rejections, block state.
  // Health surface: what is running, what is cooling down, what broke today, and what is waiting for him.
  if (path === '/admin/health' && request.method === 'GET') {
    const now = Date.now();
    const day = new Date().toISOString().slice(0, 10);
    let cool = {};
    try { cool = await sharedCooldowns(env); } catch (e) {}
    const buckets = Object.keys(cool || {}).map((k) => ({ bucket: k, seconds_left: Math.max(0, Math.round((Number(cool[k]) - now) / 1000)) })).filter((b) => b.seconds_left > 0).sort((a, b) => b.seconds_left - a.seconds_left);
    const q = async (sql) => (await env.DB.prepare(sql).first()) || {};
    const usage = await q("SELECT COALESCE(SUM(requests),0) req_today, COUNT(DISTINCT user_id) users_today FROM usage_daily WHERE day = date('now')");
    const usage7 = await q("SELECT COALESCE(SUM(requests),0) req_week, COUNT(DISTINCT user_id) users_week FROM usage_daily WHERE day >= date('now','-6 day')");
    const people = await q("SELECT COUNT(*) total, SUM(created_at >= datetime('now','-1 day')) new1, SUM(last_login_at >= datetime('now','-1 day')) act1 FROM users");
    const pay = await q("SELECT SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) pending, SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) approved, SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) rejected, SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END) total FROM payment_requests");
    let blocks = 0;
    try { blocks = Number((await env.DB.prepare('SELECT COUNT(*) n FROM payment_submit_blocks WHERE permanent = 1 OR until > ?').bind(now).first()).n) || 0; } catch (e) {}
    // "Today" is the Cairo day, the same day the customer sees in the app. Egypt is UTC+2 in winter.
    let dayStart = now - 86400000;
    try { const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); dayStart = Date.parse(d + 'T00:00:00+02:00'); } catch (e) {}
    let rejectedToday = 0, blocksToday = 0;
    try { rejectedToday = Number((await env.DB.prepare("SELECT COUNT(*) n FROM payment_requests WHERE status = 'rejected' AND decided_at >= ?").bind(dayStart).first()).n) || 0; } catch (e) {}
    try { blocksToday = Number((await env.DB.prepare('SELECT COUNT(*) n FROM payment_submit_blocks WHERE created_at >= ?').bind(dayStart).first()).n) || 0; } catch (e) {}
    let errorsToday = 0, cfExhausted = false;
    try { errorsToday = Number(await storeGet(env, 'errs:' + day)) || 0; cfExhausted = (await storeGet(env, 'cf_exhausted')) === '1'; } catch (e) {}
    let flags = {};
    try { flags = await getFlags(env); } catch (e) {}
    return jsonOk({
      at: now,
      ok: errorsToday < 20 && !cfExhausted,
      errors_today: errorsToday,
      cf_exhausted: cfExhausted,
      providers: { cooling: buckets, cooling_count: buckets.length },
      usage: { today: Number(usage.req_today) || 0, users_today: Number(usage.users_today) || 0, week: Number(usage7.req_week) || 0, users_week: Number(usage7.users_week) || 0 },
      people: { total: Number(people.total) || 0, new_today: Number(people.new1) || 0, active_today: Number(people.act1) || 0 },
      payments: { pending: Number(pay.pending) || 0, approved: Number(pay.approved) || 0, rejected: Number(pay.rejected) || 0, collected: Number(pay.total) || 0, blocks, rejected_today: rejectedToday, blocks_today: blocksToday },
      flags,
    }, origin);
  }
  if (path === '/admin/accounts' && request.method === 'GET') {
    const now = Date.now();
    const rows = (await env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.created_at, u.last_login_at, u.disabled, s.plan, s.expires_at,
        COALESCE((SELECT b.reject_count FROM payment_submit_blocks b WHERE b.user_id = u.id),0) reject_count,
        COALESCE((SELECT b.permanent FROM payment_submit_blocks b WHERE b.user_id = u.id),0) block_permanent,
        COALESCE((SELECT b.until FROM payment_submit_blocks b WHERE b.user_id = u.id),0) block_until,
        COALESCE((SELECT b.reason FROM payment_submit_blocks b WHERE b.user_id = u.id),'') block_reason,
        COALESCE((SELECT COUNT(*) FROM payment_requests p WHERE p.user_id = u.id AND p.status = 'rejected'),0) rejected_total,
        COALESCE((SELECT COUNT(*) FROM payment_requests p WHERE p.user_id = u.id AND p.status = 'pending'),0) pending_total
       FROM users u LEFT JOIN subscriptions s ON s.user_id = u.id ORDER BY u.created_at DESC LIMIT 200`
    ).all()).results || [];
    const accounts = rows.map((x) => {
      const admin = isAdminEmail(env, x.email);
      const exp = Number(x.expires_at) || 0;
      const active = exp > now;
      const cfg = x.plan ? BILLING_CONFIG.plans[x.plan] : null;
      const tier = admin ? 'max' : (active ? ((cfg && cfg.tier) || 'max') : 'free');
      const until = Number(x.block_until) || 0;
      const permanent = Number(x.block_permanent) === 1;
      return {
        id: x.id, email: x.email || '', name: x.name || '', created_at: Number(x.created_at) || 0, disabled: Number(x.disabled) === 1,
        admin, tier, plan: x.plan || null, expires_at: exp, active,
        reject_count: Number(x.reject_count) || 0, rejected_total: Number(x.rejected_total) || 0, pending_total: Number(x.pending_total) || 0,
        blocked: permanent || until > now, permanent, block_until: until, block_reason: x.block_reason || '',
        days_left: (permanent || until <= now) ? null : Math.max(1, Math.ceil((until - now) / 86400000)),
        minutes_left: (permanent || until <= now) ? null : Math.max(1, Math.ceil((until - now) / 60000)),
      };
    });
    return jsonOk({ accounts, count: accounts.length }, origin);
  }
  // One log for the things that must never be a mystery: every rejection, every block, every manual lift.
  if (path === '/admin/log' && request.method === 'GET') {
    const rej = (await env.DB.prepare("SELECT p.decided_at at, p.id ref, p.plan, p.amount, p.note reason, p.decided_by by, u.email, u.name FROM payment_requests p LEFT JOIN users u ON u.id = p.user_id WHERE p.status = 'rejected' ORDER BY p.decided_at DESC LIMIT 100").all()).results || [];
    // Approvals are in the same log: what was accepted, for how much, and by which admin.
    const appr = (await env.DB.prepare("SELECT p.decided_at at, p.id ref, p.plan, p.amount, p.decided_by by, u.email, u.name FROM payment_requests p LEFT JOIN users u ON u.id = p.user_id WHERE p.status = 'approved' ORDER BY p.decided_at DESC LIMIT 100").all()).results || [];
    const blk = (await env.DB.prepare('SELECT b.created_at at, b.reason, b.reject_count, b.permanent, b.by, u.email, u.name FROM payment_submit_blocks b LEFT JOIN users u ON u.id = b.user_id ORDER BY b.created_at DESC LIMIT 100').all()).results || [];
    const lifts = (await env.DB.prepare("SELECT a.created_at at, a.action, a.target, a.admin_email, u.email, u.name FROM admin_audit a LEFT JOIN users u ON u.id = a.target WHERE a.action IN ('submit_block_lift','unblock') ORDER BY a.id DESC LIMIT 100").all()).results || [];
    // admin_audit.created_at is a SQLite datetime string; the payment rows are epoch ms. One timestamp for both.
    const ts = (v) => { const n = Number(v); if (Number.isFinite(n) && n > 0) return n; const d = Date.parse(String(v || '')); return Number.isFinite(d) ? d : 0; };
    const events = [];
    appr.forEach((r) => events.push({ kind: 'approve', at: ts(r.at), email: r.email || '', name: r.name || '', plan: r.plan || '', amount: Number(r.amount) || 0, by: r.by || '', ref: r.ref }));
    rej.forEach((r) => events.push({ kind: 'reject', at: ts(r.at), email: r.email || '', name: r.name || '', plan: r.plan || '', amount: Number(r.amount) || 0, reason: r.reason || '', by: r.by || '', ref: r.ref }));
    blk.forEach((b) => events.push({ kind: 'block', at: ts(b.at), email: b.email || '', name: b.name || '', permanent: Number(b.permanent) === 1, reject_count: Number(b.reject_count) || 0, reason: b.reason || '', by: b.by || '' }));
    lifts.forEach((l) => events.push({ kind: 'lift', at: ts(l.at), email: l.email || '', name: l.name || '', by: l.admin_email || '', what: l.action }));
    events.sort((x, y) => y.at - x.at);
    return jsonOk({ events: events.slice(0, 100) }, origin);
  }
  if (path === '/admin/audit' && request.method === 'GET') {
    const rows = (await env.DB.prepare('SELECT admin_email, action, target, created_at FROM admin_audit ORDER BY id DESC LIMIT 50').all()).results || [];
    return jsonOk({ audit: rows }, origin);
  }
  // Did the email actually leave? The outbox row carries the provider's message id once it did.
  if (path === '/admin/email-outbox' && request.method === 'GET') {
    await ensureEmailSchema(env);
    const lim = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const rows = (await env.DB.prepare('SELECT id, user_id, to_email, kind, plan, amount, reason, status, attempts, provider_id, last_error, created_at, sent_at FROM email_outbox ORDER BY id DESC LIMIT ?').bind(lim).all()).results || [];
    return jsonOk({ count: rows.length, rows }, origin);
  }
  // What the chat gate would answer for this account right now: same function, same status, same line.
  if (path === '/admin/account-block-state' && request.method === 'GET') {
    const uid = String(url.searchParams.get('user_id') || '');
    if (!uid) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    const b = await accountBlock(env, uid);
    return jsonOk({ user_id: uid, blocked: !!b, status: b ? 403 : 200, message: b ? accountBlockMessage(b) : '', block: b || null }, origin);
  }
  if (path === '/admin/payments' && request.method === 'GET') return jsonOk(await adminListPayments(env, url.searchParams.get('status')), origin);
  // Server-rendered admin page: the admin check above runs first, so a normal account gets 403 here, not the page.
  if (path === '/admin/page-key' && request.method === 'POST') {
    const u = (a && a.user) || (await env.DB.prepare('SELECT id, email FROM users WHERE lower(email) = ?').bind(adminEmail.toLowerCase()).first());
    if (!u) return jsonError(403, 'غير مصرح', origin, 'permission_error');
    const k = await mintPageKey(env, u.id, adminEmail);
    return jsonOk({ key: k, url: 'https://modrek-ai.shenoudaemadofficialpage.workers.dev/admin/requests?k=' + encodeURIComponent(k), expires_in: 600 }, origin);
  }
  if (path === '/admin/flags' && request.method === 'GET') return jsonOk(await getFlags(env), origin);
  if (request.method !== 'POST') return jsonError(405, 'Method not allowed', origin, 'invalid_request_error');
  let body;
  try { body = await request.json(); } catch (e) { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
  if (path === '/admin/flags') {
    const cur = await getFlags(env);
    const next = {
      signups_open: typeof body.signups_open === 'boolean' ? body.signups_open : cur.signups_open,
      announcement: typeof body.announcement === 'string' ? body.announcement.slice(0, 300) : cur.announcement,
    };
    await storePut(env, 'admin_flags', JSON.stringify(next));
    await audit(env, me, 'flags', JSON.stringify(next).slice(0, 200));
    return jsonOk(next, origin);
  }
  if (path === '/admin/submit-block') {
    const uid = String(body.user_id || '');
    if (!uid) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    const r = await liftSubmitBlock(env, uid);
    await audit(env, me, 'submit_block_lift', uid);
    return jsonOk({ ok: true, lifted: r.lifted }, origin);
  }
  // Fix the customer-facing reason on a queued email before it goes out ('' means the fixed polite line).
  if (path === '/admin/email-reason') {
    const id = Number(body.id) || 0;
    if (!id) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    const why = String(body.reason == null ? '' : body.reason).slice(0, 300).trim();
    const r = await env.DB.prepare("UPDATE email_outbox SET reason = ? WHERE id = ? AND status = 'queued'").bind(why, id).run();
    await audit(env, me, 'email_reason', '#' + id);
    return jsonOk({ ok: true, id, reason: why, changed: !!(r.meta && r.meta.changes > 0) }, origin);
  }
  // Cancel a queued email that should never go out (a dead test address, a duplicate): the row stays for the record.
  if (path === '/admin/email-cancel') {
    const ids = Array.isArray(body.ids) ? body.ids.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0) : (Number(body.id) ? [Number(body.id)] : []);
    if (!ids.length) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    let canceled = 0;
    for (const id of ids.slice(0, 50)) {
      const r = await env.DB.prepare("UPDATE email_outbox SET status = 'canceled', last_error = 'canceled_by_admin' WHERE id = ? AND status = 'queued'").bind(id).run();
      if (r.meta && r.meta.changes > 0) canceled++;
    }
    await audit(env, me, 'email_cancel', ids.join(',') + ' (' + canceled + ')');
    return jsonOk({ ok: true, canceled, ids }, origin);
  }
  // Force a drain now instead of waiting for the cron, and say what happened row by row.
  if (path === '/admin/email-drain') {
    const r = await drainEmailOutbox(env, Math.min(50, Math.max(1, Number(body.limit) || 20)));
    await audit(env, me, 'email_drain', JSON.stringify(r).slice(0, 120));
    await ensureEmailSchema(env);
    const rows = (await env.DB.prepare('SELECT id, to_email, kind, status, attempts, provider_id, last_error, sent_at FROM email_outbox ORDER BY id DESC LIMIT 20').all()).results || [];
    return jsonOk({ drain: r, rows }, origin);
  }
  // A timed block in minutes, for a short live test: it expires on its own, no second admin action.
  if (path === '/admin/account-block') {
    const uid = String(body.user_id || '');
    const mins = Number(body.minutes) || 0;
    if (!uid || !mins) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    const r = await setSubmitBlock(env, uid, mins, String(body.reason || 'اختبار حجب مؤقت'), me);
    if (r.error) return jsonError(400, r.error, origin, 'invalid_request_error');
    await audit(env, me, 'block_minutes', uid + ' ' + r.minutes + 'm');
    return jsonOk({ ok: true, user_id: uid, minutes: r.minutes, until: r.until, ms_left: r.ms_left }, origin);
  }
  if (path === '/admin/payment') {
    const act = String(body.action || '');
    if (!['approve', 'reject', 'delete'].includes(act)) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    if (act === 'delete') {
      const did = Number(body.id);
      const row = await env.DB.prepare('SELECT id, user_id, plan, ref, status FROM payment_requests WHERE id = ?').bind(did).first();
      if (!row) return jsonError(404, 'الطلب مش موجود', origin, 'not_found_error');
      await env.DB.prepare('DELETE FROM payment_requests WHERE id = ?').bind(did).run();
      await audit(env, me, 'payment_delete', '#' + did + ' ' + row.plan + ' ' + row.status);
      return jsonOk({ ok: true, deleted: did }, origin);
    }
    const r = await adminDecide(env, me, Number(body.id), act, body.note, body.note_customer);
    if (r.error) return jsonError(r.code || 400, r.error, origin, 'invalid_request_error');
    await audit(env, me, 'payment_' + act, '#' + Number(body.id));
    return jsonOk(r, origin);
  }
  if (path === '/admin/user') {
    const id = String(body.id || '');
    const action = String(body.action || '');
    if (!id || !['disable', 'enable', 'delete', 'rename'].includes(action)) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    const t = await env.DB.prepare('SELECT id, email FROM users WHERE id = ?').bind(id).first();
    if (!t) return jsonError(404, 'المستخدم غير موجود', origin, 'not_found_error');
    if (isAdminEmail(env, t.email)) return jsonError(403, 'لا يمكن تعديل حساب مدير', origin, 'permission_error');
    if (action === 'rename') {
      const row = await env.DB.prepare('SELECT google_sub FROM users WHERE id = ?').bind(id).first();
      if (!row || !String(row.google_sub).startsWith('pw:')) return jsonError(400, 'الاسم والإيميل بيتغيروا لحسابات الباسورد بس', origin, 'invalid_request_error');
      const ne = String(body.email || '').trim().toLowerCase().slice(0, 200);
      const nn = String(body.name || '').trim().slice(0, 60);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ne) || !nn) return jsonError(400, 'bad request', origin, 'invalid_request_error');
      if (isAdminEmail(env, ne)) return jsonError(403, 'غير مسموح', origin, 'permission_error');
      const dup = await env.DB.prepare('SELECT id FROM users WHERE lower(email) = ? AND id <> ?').bind(ne, id).first();
      if (dup) return jsonError(409, 'الإيميل مستخدم', origin, 'invalid_request_error');
      await env.DB.prepare('UPDATE users SET email = ?, name = ?, google_sub = ? WHERE id = ?').bind(ne, nn, 'pw:' + ne, id).run();
    } else if (action === 'disable' || action === 'enable') {
      await env.DB.prepare('UPDATE users SET disabled = ? WHERE id = ?').bind(action === 'disable' ? 1 : 0, id).run();
    } else {
      const stmts = ['DELETE FROM user_data WHERE user_id = ?', 'DELETE FROM user_memory WHERE user_id = ?', 'DELETE FROM connections WHERE user_id = ?', 'DELETE FROM pending_actions WHERE user_id = ?', 'DELETE FROM usage_daily WHERE user_id = ?', 'DELETE FROM users WHERE id = ?'];
      for (const s of stmts) { try { await env.DB.prepare(s).bind(id).run(); } catch (e) { /* table may not exist yet */ } }
    }
    await audit(env, me, action, t.email);
    return jsonOk({ ok: true }, origin);
  }
  return jsonError(404, 'Not found', origin, 'not_found_error');
}
