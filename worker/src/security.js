// Security surface for Modrek: a read-only report door for the watch agent, plus immediate blocking on the
// clear-cut fraud signals. Blocking is automatic: the owner is told after the fact and can undo it from the admin page.
import { BILLING_CONFIG } from './billing.js';
import { verifyPageKey } from './admin.js';
import { storeGet, storePut, storeDel } from './store.js';

let secOk = false;
export async function ensureSecuritySchema(env) {
  if (secOk) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS security_blocks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, email TEXT, reason TEXT, evidence TEXT, created_at INTEGER, by TEXT, active INTEGER NOT NULL DEFAULT 1, cleared_at INTEGER, cleared_by TEXT)").run();
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_logins (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT, ip TEXT, ua TEXT, ok INTEGER, created_at INTEGER)").run();
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS login_bans (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT, until INTEGER, reason TEXT, created_at INTEGER, active INTEGER NOT NULL DEFAULT 1)").run();
    for (const [t, c] of [['users', 'signup_ip'], ['payment_requests', 'ip']]) {
      const r = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('" + t + "') WHERE name = '" + c + "'").first();
      if (!r) await env.DB.prepare('ALTER TABLE ' + t + ' ADD COLUMN ' + c + ' TEXT').run();
    }
    secOk = true;
  } catch (e) { /* races are harmless */ }
}

// Prices moved on 2026-12-05 14:24 Cairo. Older requests were priced under the old list, so an amount that
// no longer matches today's price is history, not fraud.
const PRICE_CUTOVER = Date.parse('2026-12-05T12:24:00Z');

function adminList(env) { return String(env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean); }

// ---- instant notice: the worker tells the owner the moment a block happens ----
// The Telegram bot already holds the bot token and the owner's chat, so the engine signs a short message
// with the shared bot secret and lets the bot deliver it. No secret leaves either worker.
const BOT_NOTIFY_DEFAULT = 'https://modrek-telegram.shenoudaemadofficialpage.workers.dev';
async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function notifyOwner(env, text) {
  try {
    const url = String(env.BOT_NOTIFY_URL || BOT_NOTIFY_DEFAULT).replace(/\/$/, '') + '/notify/security';
    const body = JSON.stringify({ text: String(text || '').slice(0, 600) });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = await hmacHex(String(env.BOT_SECRET || ''), ts + '.' + body);
    const init = { method: 'POST', headers: { 'content-type': 'application/json', 'x-mz-bot': ts + '.' + sig }, body };
    // A worker cannot fetch another worker on the same zone over workers.dev (Cloudflare 1042), so the call
    // goes through the service binding when it exists and falls back to the public URL otherwise.
    const r = (env.BOT && typeof env.BOT.fetch === 'function') ? await env.BOT.fetch(new Request(url, init)) : await fetch(url, init);
    const raw = await r.text();
    let j = null; try { j = JSON.parse(raw); } catch (e) {}
    return { ok: !!(j && j.ok), status: r.status, message_id: (j && j.message_id) || null, url, body: raw.slice(0, 200), sent: body.slice(0, 120) };
  } catch (e) { return { ok: false, error: String(e).slice(0, 120) }; }
}
function blockMessage(who, email, reason, evidence) {
  return '🚫 حجب تلقائي\n' + who + (email && email !== who ? ' (' + email + ')' : '') + '\nالسبب: ' + reason + (evidence ? '\nالمرجع: ' + String(evidence).slice(0, 200) : '');
}

export async function noteAdminLogin(env, email, ip, ua, ok) {
  try {
    await ensureSecuritySchema(env);
    if (!adminList(env).includes(String(email || '').toLowerCase())) return;
    await env.DB.prepare('INSERT INTO admin_logins (email, ip, ua, ok, created_at) VALUES (?, ?, ?, ?, ?)').bind(String(email).toLowerCase(), String(ip || ''), String(ua || '').slice(0, 160), ok ? 1 : 0, Date.now()).run();
    // The moment the fifth failure in fifteen minutes lands, the ban is set and the owner hears about it.
    if (!ok) await checkAdminFailures(env, email);
  } catch (e) {}
}

// Repeated failed admin sign-ins: ban the sign-in and tell the owner. Runs on the failing request itself.
export async function checkAdminFailures(env, email) {
  const em = String(email || '').toLowerCase();
  if (!em) return null;
  const f = await env.DB.prepare('SELECT COUNT(*) n FROM admin_logins WHERE email = ? AND ok = 0 AND created_at >= ?').bind(em, Date.now() - 15 * 60 * 1000).first();
  const n = (f && f.n) || 0;
  if (n < 5) return null;
  const on = await env.DB.prepare('SELECT id FROM login_bans WHERE email = ? AND active = 1 AND until > ? LIMIT 1').bind(em, Date.now()).first();
  if (on) return null;
  const reason = 'محاولات دخول فاشلة متكررة على حساب مدير (' + n + ' في 15 دقيقة)';
  await env.DB.prepare('INSERT INTO login_bans (email, until, reason, created_at, active) VALUES (?, ?, ?, ?, 1)').bind(em, Date.now() + 30 * 60 * 1000, reason, Date.now()).run();
  const notice = await notifyOwner(env, blockMessage(em, '', reason, 'admin sign-in banned 30m'));
  return { email: em, reason: 'admin_login_failures', count: n, notified: notice.ok, message_id: notice.message_id };
}

export async function adminLoginBanned(env, email) {
  try {
    await ensureSecuritySchema(env);
    const r = await env.DB.prepare('SELECT id FROM login_bans WHERE email = ? AND active = 1 AND until > ? LIMIT 1').bind(String(email || '').toLowerCase(), Date.now()).first();
    return !!r;
  } catch (e) { return false; }
}

export async function isBlocked(env, uid) {
  try {
    await ensureSecuritySchema(env);
    const r = await env.DB.prepare('SELECT id, reason FROM security_blocks WHERE user_id = ? AND active = 1 ORDER BY id DESC LIMIT 1').bind(String(uid)).first();
    return r ? { blocked: true, reason: r.reason } : { blocked: false };
  } catch (e) { return { blocked: false }; }
}

export async function blockUser(env, { userId, email, reason, evidence, by }) {
  await ensureSecuritySchema(env);
  if (!userId) return null;
  const already = await env.DB.prepare('SELECT id FROM security_blocks WHERE user_id = ? AND active = 1 LIMIT 1').bind(String(userId)).first();
  if (already) return { id: already.id, already: true };
  const r = await env.DB.prepare('INSERT INTO security_blocks (user_id, email, reason, evidence, created_at, by, active) VALUES (?, ?, ?, ?, ?, ?, 1)').bind(String(userId), String(email || ''), String(reason || '').slice(0, 200), String(evidence || '').slice(0, 800), Date.now(), String(by || 'auto')).run();
  const id = (r.meta && r.meta.last_row_id) || null;
  let who = String(email || userId), mail = String(email || '');
  try {
    const u = await env.DB.prepare('SELECT email, name FROM users WHERE id = ?').bind(String(userId)).first();
    if (u) { mail = String(u.email || ''); who = String(u.name || '').trim() || mail || String(userId); }
  } catch (e) {}
  const notice = await notifyOwner(env, blockMessage(who, mail, reason, evidence));
  return { id, already: false, notified: notice.ok, message_id: notice.message_id };
}

// The same signals as autoBlock, but scoped to one account and run on the request that could trip them,
// so the block lands on that request instead of waiting for a sweep.
export async function checkUserSignals(env, uid) {
  await ensureSecuritySchema(env);
  const id = String(uid || '');
  if (!id) return [];
  const done = [];
  try {
    const mine = (await env.DB.prepare('SELECT id, plan, amount, sender, ref, created_at FROM payment_requests WHERE user_id = ?').bind(id).all()).results || [];
    if (!mine.length) return [];
    for (const p of mine) {
      if (!p.ref) continue;
      const first = await env.DB.prepare('SELECT MIN(id) first_id, COUNT(*) n FROM payment_requests WHERE ref = ?').bind(p.ref).first();
      if (!first || Number(first.n) < 2 || Number(first.first_id) === Number(p.id)) continue;
      const res = await blockUser(env, { userId: id, reason: 'رقم عملية دفع مستخدم أكتر من مرة', evidence: 'ref=' + p.ref + ' request#' + p.id + ' (أول استخدام request#' + first.first_id + ')', by: 'auto' });
      if (res && !res.already) done.push({ reason: 'duplicate_txn', ref: p.ref, notified: res.notified, message_id: res.message_id });
    }
    for (const p of mine) {
      const plan = BILLING_CONFIG.plans[p.plan];
      if (!plan || Number(p.amount) === Number(plan.price)) continue;
      if (Number(p.created_at) < PRICE_CUTOVER) continue;
      const res = await blockUser(env, { userId: id, reason: 'المبلغ مش مطابق للباقة', evidence: 'plan=' + p.plan + ' expected=' + plan.price + ' stored=' + p.amount + ' request#' + p.id, by: 'auto' });
      if (res && !res.already) done.push({ reason: 'amount_mismatch', ref: p.ref, notified: res.notified, message_id: res.message_id });
    }
    const senders = [...new Set(mine.map((p) => p.sender).filter(Boolean))];
    for (const s of senders) {
      const rows = (await env.DB.prepare('SELECT p.user_id, MIN(p.id) first_id FROM payment_requests p JOIN users u ON u.id = p.user_id WHERE p.sender = ? GROUP BY p.user_id ORDER BY first_id').bind(s).all()).results || [];
      if (rows.length < 3) continue;
      const idx = rows.findIndex((r) => String(r.user_id) === id);
      if (idx < 2) continue;
      const res = await blockUser(env, { userId: id, reason: 'نفس رقم فودافون على أكتر من حساب', evidence: 'sender=' + s + ' accounts=' + rows.length, by: 'auto' });
      if (res && !res.already) done.push({ reason: 'shared_vodafone', sender: s, notified: res.notified, message_id: res.message_id });
    }
  } catch (e) {}
  return done;
}

export async function unblockUser(env, userId, by) {
  await ensureSecuritySchema(env);
  const r = await env.DB.prepare('UPDATE security_blocks SET active = 0, cleared_at = ?, cleared_by = ? WHERE user_id = ? AND active = 1').bind(Date.now(), String(by || ''), String(userId)).run();
  await env.DB.prepare('UPDATE login_bans SET active = 0 WHERE email = (SELECT email FROM users WHERE id = ?)').bind(String(userId)).run();
  return { ok: true, changed: (r.meta && r.meta.changes) || 0 };
}

export async function listBlocks(env) {
  await ensureSecuritySchema(env);
  return (await env.DB.prepare('SELECT b.id, b.user_id, b.email, b.reason, b.evidence, b.created_at, b.by, b.active, b.cleared_at, u.name FROM security_blocks b LEFT JOIN users u ON u.id = b.user_id ORDER BY b.id DESC LIMIT 100').all()).results || [];
}

// Automatic blocking on the clear-cut signals. Same-network counts are deliberately absent:
// Egyptian carrier NAT puts many real users behind one IP, so that is not evidence of anything.
export async function autoBlock(env) {
  await ensureSecuritySchema(env);
  const done = [];
  try {
    const dups = (await env.DB.prepare("SELECT p.ref, COUNT(*) n, MIN(p.id) first_id FROM payment_requests p JOIN users u ON u.id = p.user_id WHERE p.ref IS NOT NULL AND p.ref != '' GROUP BY p.ref HAVING COUNT(*) > 1").all()).results || [];
    for (const d of dups) {
      const rows = (await env.DB.prepare('SELECT id, user_id, ref FROM payment_requests WHERE ref = ? ORDER BY id').bind(d.ref).all()).results || [];
      for (const r of rows) {
        if (r.id === d.first_id) continue;
        const u = await env.DB.prepare('SELECT id, email FROM users WHERE id = ?').bind(r.user_id).first();
        const res = await blockUser(env, { userId: r.user_id, email: u && u.email, reason: 'رقم عملية دفع مستخدم أكتر من مرة', evidence: 'ref=' + r.ref + ' request#' + r.id + ' (أول استخدام request#' + d.first_id + ')', by: 'auto' });
        if (res && !res.already) done.push({ user_id: r.user_id, reason: 'duplicate_txn', ref: r.ref });
      }
    }
    const all = (await env.DB.prepare('SELECT id, user_id, plan, amount, ref, created_at FROM payment_requests').all()).results || [];
    for (const p of all) {
      const plan = BILLING_CONFIG.plans[p.plan];
      if (!plan || Number(p.amount) === Number(plan.price)) continue;
      // Prices moved over time: only requests submitted after the current list took effect can be wrong.
      if (Number(p.created_at) < PRICE_CUTOVER) continue;
      const u = await env.DB.prepare('SELECT id, email FROM users WHERE id = ?').bind(p.user_id).first();
      const res = await blockUser(env, { userId: p.user_id, email: u && u.email, reason: 'المبلغ مش مطابق للباقة', evidence: 'plan=' + p.plan + ' expected=' + plan.price + ' stored=' + p.amount + ' request#' + p.id, by: 'auto' });
      if (res && !res.already) done.push({ user_id: p.user_id, reason: 'amount_mismatch', ref: p.ref });
    }
    const nums = (await env.DB.prepare("SELECT p.sender, COUNT(DISTINCT p.user_id) n FROM payment_requests p JOIN users u ON u.id = p.user_id WHERE p.sender IS NOT NULL AND p.sender != '' GROUP BY p.sender HAVING COUNT(DISTINCT p.user_id) >= 3").all()).results || [];
    for (const s of nums) {
      const rows = (await env.DB.prepare('SELECT p.user_id, MIN(p.id) first_id FROM payment_requests p JOIN users u ON u.id = p.user_id WHERE p.sender = ? GROUP BY p.user_id ORDER BY first_id').bind(s.sender).all()).results || [];
      for (let i = 2; i < rows.length; i++) {
        const u = await env.DB.prepare('SELECT id, email FROM users WHERE id = ?').bind(rows[i].user_id).first();
        const res = await blockUser(env, { userId: rows[i].user_id, email: u && u.email, reason: 'نفس رقم فودافون على أكتر من حساب', evidence: 'sender=' + s.sender + ' accounts=' + rows.length, by: 'auto' });
        if (res && !res.already) done.push({ user_id: rows[i].user_id, reason: 'shared_vodafone', sender: s.sender });
      }
    }
    const fails = (await env.DB.prepare('SELECT DISTINCT email FROM admin_logins WHERE ok = 0 AND created_at >= ?').bind(Date.now() - 15 * 60 * 1000).all()).results || [];
    for (const f of fails) {
      const r = await checkAdminFailures(env, f.email);
      if (r) done.push(r);
    }
  } catch (e) {}
  return done;
}

export async function securityReport(env, sinceMs) {
  await ensureSecuritySchema(env);
  const since = Number(sinceMs) || (Date.now() - 24 * 3600 * 1000);
  const findings = [];
  const push = (o) => findings.push(o);
  try {
    const dups = (await env.DB.prepare("SELECT p.ref, COUNT(*) n, COUNT(DISTINCT p.user_id) u, MIN(p.created_at) t FROM payment_requests p JOIN users u ON u.id = p.user_id WHERE p.ref IS NOT NULL AND p.ref != '' AND p.created_at >= ? GROUP BY p.ref HAVING COUNT(*) > 1").bind(since).all()).results || [];
    dups.forEach((d) => push({ type: 'duplicate_transaction', severity: 'hard', title: 'رقم عملية دفع اتسجل أكتر من مرة', detail: 'ref ' + d.ref + ' على ' + d.n + ' طلبات و' + d.u + ' حسابات', evidence: d, at: d.t }));
    const reqs = (await env.DB.prepare('SELECT id, user_id, plan, amount, ref, created_at FROM payment_requests WHERE created_at >= ? AND created_at >= ?').bind(since, PRICE_CUTOVER).all()).results || [];
    reqs.forEach((p) => {
      const plan = BILLING_CONFIG.plans[p.plan];
      if (plan && Number(p.amount) !== Number(plan.price)) push({ type: 'amount_mismatch', severity: 'hard', title: 'مبلغ مش مطابق للباقة', detail: 'الطلب #' + p.id + ' (' + p.plan + ') متسجل ' + p.amount + ' والمفروض ' + plan.price, evidence: p, at: p.created_at });
    });
    const nums = (await env.DB.prepare("SELECT p.sender, COUNT(DISTINCT p.user_id) u, COUNT(*) n, MAX(p.created_at) t FROM payment_requests p JOIN users u ON u.id = p.user_id WHERE p.sender IS NOT NULL AND p.sender != '' GROUP BY p.sender HAVING COUNT(DISTINCT p.user_id) >= 3").all()).results || [];
    nums.forEach((s) => push({ type: 'shared_vodafone', severity: 'hard', title: 'نفس رقم فودافون على حسابات كتير', detail: s.sender + ' على ' + s.u + ' حسابات و' + s.n + ' طلبات', evidence: s, at: s.t }));
    const fails = (await env.DB.prepare('SELECT email, COUNT(*) n, MAX(created_at) t FROM admin_logins WHERE ok = 0 AND created_at >= ? GROUP BY email').bind(since).all()).results || [];
    fails.forEach((f) => push({ type: 'admin_login_failed', severity: f.n >= 5 ? 'hard' : 'soft', title: 'محاولات دخول فاشلة على حساب مدير', detail: f.email + ': ' + f.n + ' محاولة', evidence: f, at: f.t }));
    const oks = (await env.DB.prepare('SELECT email, ip, created_at FROM admin_logins WHERE ok = 1 AND created_at >= ? ORDER BY created_at DESC LIMIT 50').bind(since).all()).results || [];
    for (const o of oks) {
      const seen = await env.DB.prepare('SELECT id FROM admin_logins WHERE ok = 1 AND email = ? AND ip = ? AND created_at < ? LIMIT 1').bind(o.email, o.ip, since).first();
      if (!seen) push({ type: 'admin_login_new_ip', severity: 'soft', title: 'دخول مدير من IP جديد', detail: o.email + ' من ' + o.ip, evidence: o, at: o.created_at });
    }
    const hits = (await env.DB.prepare("SELECT key, COUNT(*) d, MAX(day) last FROM free_usage WHERE n >= 25 AND day >= date('now','-3 day') GROUP BY key HAVING COUNT(*) >= 3").all()).results || [];
    hits.forEach((h) => push({ type: 'free_cap_streak', severity: 'soft', title: 'حساب مجاني وصل للحد اليومي 3 أيام ورا بعض', detail: h.key + ' · آخر يوم ' + h.last, evidence: h, at: Date.now() }));
    const heavy = (await env.DB.prepare("SELECT user_id, day, requests FROM usage_daily WHERE day >= date('now','-1 day') AND requests >= 400 ORDER BY requests DESC LIMIT 20").all()).results || [];
    heavy.forEach((h) => push({ type: 'request_rate', severity: 'soft', title: 'معدل طلبات أعلى بكتير من الطبيعي', detail: h.user_id + ' · ' + h.requests + ' طلب في ' + h.day, evidence: h, at: Date.now() }));
    const cur = adminList(env).sort().join(',');
    let prev = null; try { prev = await storeGet(env, 'admin_list_hash'); } catch (e) {}
    if (prev && prev !== cur) push({ type: 'admin_list_changed', severity: 'hard', title: 'قائمة الأدمن اتغيرت', detail: 'before: ' + prev + ' · now: ' + cur, evidence: { before: prev, now: cur }, at: Date.now() });
    // KV writes can be rate-limited on the free plan; never let the baseline write break the report.
    try { await storePut(env, 'admin_list_hash', cur); } catch (e) {}
    // Screening for the pending payment rows: computed here, never used to approve anything on its own.
    // We cannot see the Vodafone wallet, and a made-up reference still looks well formed, so a clean row
    // means "nothing wrong on paper", not "the money arrived".
    let pending_payments = [];
    try {
      const rows = (await env.DB.prepare("SELECT p.id, p.user_id, p.plan, p.amount, p.sender, p.ref, p.created_at, u.email, u.name, u.created_at AS account_created FROM payment_requests p LEFT JOIN users u ON u.id = p.user_id WHERE p.status = 'pending' ORDER BY p.id DESC LIMIT 100").all()).results || [];
      const blocksActive = new Set((await env.DB.prepare('SELECT user_id FROM security_blocks WHERE active = 1').all()).results.map((b) => String(b.user_id)));
      for (const p of rows) {
        const plan = BILLING_CONFIG.plans[p.plan];
        const reasons = [];
        const missing = [];
        if (!p.sender) missing.push('رقم فودافون');
        if (!p.ref) missing.push('رقم العملية');
        if (!String(p.name || '').trim()) missing.push('اسم صاحب الحساب');
        if (!plan) missing.push('باقة معروفة');
        const amount_ok = !!(plan && Number(p.amount) === Number(plan.price));
        if (plan && !amount_ok) reasons.push('المبلغ ' + p.amount + ' مش مطابق لباقة ' + p.plan + ' (' + plan.price + ')');
        let ref_seen_before = false;
        if (p.ref) {
          const other = await env.DB.prepare('SELECT COUNT(*) n FROM payment_requests WHERE ref = ? AND id <> ?').bind(p.ref, p.id).first();
          ref_seen_before = !!((other && other.n) || 0);
          if (ref_seen_before) reasons.push('رقم العملية مستخدم في طلب تاني');
        }
        let sender_accounts = 0;
        if (p.sender) {
          const sh = await env.DB.prepare('SELECT COUNT(DISTINCT user_id) n FROM payment_requests WHERE sender = ?').bind(p.sender).first();
          sender_accounts = (sh && sh.n) || 0;
          if (sender_accounts >= 3) reasons.push('نفس رقم فودافون على ' + sender_accounts + ' حسابات');
        }
        const ageDays = p.account_created ? Math.floor((Date.now() - Date.parse(String(p.account_created).replace(' ', 'T') + 'Z')) / 86400000) : null;
        // A new account is shown, not condemned: a first-time customer paying is normal. It is a flag on the
        // row, never a reason to call the row suspicious.
        const new_account = ageDays != null && ageDays <= 7;
        const blocked = blocksActive.has(String(p.user_id));
        if (blocked) reasons.push('الحساب محجوب حاليًا');
        const verdict = blocked || reasons.length ? 'مشبوه' : (missing.length ? 'ناقص' : 'سليم');
        const flags = new_account ? ['حساب جديد (' + ageDays + ' يوم)'] : [];
        pending_payments.push({
          id: p.id, name: p.name || '', email: p.email || '', plan: p.plan, amount: p.amount,
          expected_amount: plan ? plan.price : null, amount_ok,
          sender: p.sender || '', ref: p.ref || '', created_at: p.created_at,
          account_age_days: ageDays, new_account,
          ref_seen_before, sender_accounts, blocked,
          missing, reasons, flags, verdict,
        });
      }
    } catch (e) {}
    const bans = (await env.DB.prepare('SELECT email, until, reason, created_at FROM login_bans WHERE active = 1 AND until > ? ORDER BY id DESC LIMIT 20').bind(Date.now()).all()).results || [];
    const blocks = (await env.DB.prepare('SELECT b.user_id, b.email, b.reason, b.created_at, u.name FROM security_blocks b LEFT JOIN users u ON u.id = b.user_id WHERE b.active = 1 ORDER BY b.id DESC LIMIT 100').all()).results || [];
    return { since: new Date(since).toISOString(), generated_at: new Date().toISOString(), findings, counts: { findings: findings.length, hard: findings.filter((f) => f.severity === 'hard').length }, blocked: blocks, login_bans: bans, pending_payments, pending_count: pending_payments.length };
  } catch (e) {
    return { since: new Date(since).toISOString(), generated_at: new Date().toISOString(), findings, counts: { findings: findings.length, hard: findings.filter((f) => f.severity === 'hard').length }, error: String(e).slice(0, 200) };
  }
}

// ---- routes ----
function tokEq(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function handleSecurityRoutes(request, env, origin, deps, path) {
  const { jsonOk, jsonError } = deps;
  const auth = request.headers.get('Authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  let adminEmail = '';
  try {
    const a = await deps.requireAuth(request, env, origin);
    if (!a.error && a.user && adminList(env).includes(String(a.user.email || '').toLowerCase())) adminEmail = a.user.email;
  } catch (e) {}
  // The admin page is opened by navigation, which carries no Authorization header: accept its page key too.
  if (!adminEmail) {
    try {
      const pk = request.headers.get('X-Modrek-Page-Key') || new URL(request.url).searchParams.get('k') || '';
      if (pk) { const v = await verifyPageKey(env, pk); if (v) adminEmail = v.email; }
    } catch (e) {}
  }
  const canRead = !!adminEmail || tokEq(bearer, String(env.WATCH_READ_TOKEN || ''));
  const canBlock = !!adminEmail || tokEq(bearer, String(env.WATCH_BLOCK_TOKEN || ''));
  const url = new URL(request.url);

  if (path === '/admin/security-report' && request.method === 'GET') {
    if (!canRead) return jsonError(403, 'غير مصرح', origin, 'permission_error');
    const sinceRaw = url.searchParams.get('since') || '';
    const since = sinceRaw ? Date.parse(sinceRaw) : (Date.now() - 24 * 3600 * 1000);
    if (!Number.isFinite(since)) return jsonError(400, 'since لازم يكون تاريخ ISO صحيح', origin, 'invalid_request_error');
    const auto_blocked = await autoBlock(env);
    const rep = await securityReport(env, since);
    return jsonOk({ ...rep, auto_blocked, access: adminEmail ? 'admin' : 'watch_read' }, origin);
  }
  if (path === '/admin/block' && request.method === 'POST') {
    if (!canBlock) return jsonError(403, 'غير مصرح', origin, 'permission_error');
    let body; try { body = await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
    let uid = String(body.user_id || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!uid && email) { const u = await env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(email).first(); uid = u && u.id; }
    if (!uid) return jsonError(400, 'محتاج user_id أو email موجود', origin, 'invalid_request_error');
    const reason = String(body.reason || '').slice(0, 200) || 'حجب من مراقبة الأمان';
    const evidence = String(body.evidence || '').slice(0, 800);
    const r = await blockUser(env, { userId: uid, email, reason, evidence, by: adminEmail || 'watch' });
    return jsonOk({ ok: true, ...r, user_id: uid }, origin);
  }
  if (path === '/admin/unblock' && request.method === 'POST') {
    if (!adminEmail) return jsonError(403, 'غير مصرح', origin, 'permission_error');
    let body; try { body = await request.json(); } catch { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
    const uid = String(body.user_id || '').trim();
    if (!uid) return jsonError(400, 'محتاج user_id', origin, 'invalid_request_error');
    return jsonOk(await unblockUser(env, uid, adminEmail), origin);
  }
  // Admin-only check of the notice pipe: sends one test message through the bot and says what came back.
  if (path === '/admin/notify-test' && request.method === 'GET') {
    if (!adminEmail) return jsonError(403, 'غير مصرح', origin, 'permission_error');
    const r = await notifyOwner(env, '🔔 تجربة تنبيه الحجب من Modrek — لو وصلتك الرسالة دي يبقى التنبيه شغال.');
    return jsonOk({ ok: r.ok, status: r.status || null, message_id: r.message_id || null, error: r.error || null, url: r.url || null, reply: r.body || null, sent: r.sent || null }, origin);
  }
  if (path === '/admin/blocks' && request.method === 'GET') {
    if (!adminEmail) return jsonError(403, 'غير مصرح', origin, 'permission_error');
    return jsonOk({ blocks: await listBlocks(env) }, origin);
  }
  return jsonError(404, 'not_found', origin, 'not_found_error');
}
