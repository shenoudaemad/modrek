import { queueDecisionEmail } from './notify_email.js';
// modrek-ai: Max subscription, free daily replies, Vodafone Cash manual payments.
// All money/limit settings live in BILLING_CONFIG so they change in one place.
export const BILLING_CONFIG = {
  // plan key -> price and which tier it unlocks. The key is what gets stored on the account, so an existing
  // 'monthly'/'yearly' row keeps meaning Max forever; 'pro_*' rows mean Pro. Nothing is recomputed from the UI.
  plans: {
    pro_monthly: { label: 'Pro شهري', price: 100, days: 30, tier: 'pro' },
    pro_yearly: { label: 'Pro سنوي', price: 700, days: 365, tier: 'pro' },
    monthly: { label: 'Max شهري', price: 200, days: 30, tier: 'max' },
    yearly: { label: 'Max سنوي', price: 1000, days: 365, tier: 'max' },
  },
  currency: 'EGP',
  freeRepliesPerDay: 25,
  proRepliesPerDay: 50,
  freeLanePerMinute: 40, // priority lane: above this, free traffic waits; Pro, Max and admin never queue
  ctxFreeChars: 30000,   // conversation memory sent to the model, per tier
  ctxProChars: 70000,
  ctxMaxChars: 150000,
  // The Vodafone Cash number is NOT in this file: set the secret VODAFONE_CASH_NUMBER (wrangler secret put).
};
export const MAX_MODEL = 'claude-opus-5-5';
const DAY_MS = 86400000;
// Rejected request -> no new payment request for this many days, then it lifts by itself.
export const REJECT_BLOCK_DAYS = 10;
export const REJECT_BLOCK_MS = REJECT_BLOCK_DAYS * DAY_MS;
// Third rejection is permanent: the counter only ever grows, so this cannot be waited out.
export const REJECT_PERMANENT_AT = 3;

// Active submission block for one account, or null. An expired row is cleared here, so the block lifts
// on its own with no cron and no admin action.
export async function submitBlockState(env, uid) {
  await ensureBillingSchema(env);
  const row = await env.DB.prepare('SELECT user_id, until, reason, created_at, reject_count, permanent FROM payment_submit_blocks WHERE user_id = ?').bind(String(uid)).first();
  if (!row) return null;
  const count = Number(row.reject_count) || 0;
  const until = Number(row.until) || 0;
  if (Number(row.permanent) === 1) return { until: 0, days_left: null, permanent: true, reject_count: count, reason: String(row.reason || '') };
  const msLeft = until - Date.now();
  if (msLeft <= 0) return null; // expired on its own; the count stays on the account
  const days = Math.max(1, Math.ceil(msLeft / DAY_MS));
  return { until, days_left: days, ms_left: msLeft, permanent: false, reject_count: count, reason: String(row.reason || '') };
}
export async function liftSubmitBlock(env, uid) {
  await ensureBillingSchema(env);
  // A manual lift clears the block but keeps the rejection count: only an admin decision lifts it, and the
  // history of how many rejections an account has stays on the record.
  const r = await env.DB.prepare('UPDATE payment_submit_blocks SET until = 0, permanent = 0 WHERE user_id = ? AND (until > ? OR permanent = 1)').bind(String(uid), Date.now()).run();
  return { lifted: !!(r.meta && r.meta.changes > 0) };
}
async function startSubmitBlock(env, uid, reason, by) {
  // An admin account can never be blocked: no rejection, no sweep, nothing may lock him out of his own product.
  try { const u = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(String(uid)).first(); if (u && isAdminUser(env, u.email)) return null; } catch (e) {}
  const now = Date.now();
  const prev = await env.DB.prepare('SELECT reject_count FROM payment_submit_blocks WHERE user_id = ?').bind(String(uid)).first();
  const count = (Number(prev && prev.reject_count) || 0) + 1;
  const permanent = count >= REJECT_PERMANENT_AT ? 1 : 0;
  const until = permanent ? 0 : now + REJECT_BLOCK_MS;
  await env.DB.prepare('INSERT INTO payment_submit_blocks (user_id, until, reason, created_at, by, reject_count, permanent) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET until = excluded.until, reason = excluded.reason, created_at = excluded.created_at, by = excluded.by, reject_count = excluded.reject_count, permanent = excluded.permanent').bind(String(uid), until, String(reason || '').slice(0, 200), now, String(by || 'reject'), count, permanent).run();
  return { until, days_left: permanent ? null : REJECT_BLOCK_DAYS, permanent: !!permanent, reject_count: count };
}
// A block set by an admin for a stated number of minutes: same table and the same gate as a rejection block,
// so a short test block lifts by itself with no cron and no second admin action.
export async function setSubmitBlock(env, uid, minutes, reason, by) {
  await ensureBillingSchema(env);
  try { const u = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(String(uid)).first(); if (u && isAdminUser(env, u.email)) return { error: 'admin account cannot be blocked' }; } catch (e) {}
  const prev = await env.DB.prepare('SELECT reject_count, permanent FROM payment_submit_blocks WHERE user_id = ?').bind(String(uid)).first();
  if (prev && Number(prev.permanent) === 1) return { error: 'account is permanently blocked; lift it first' };
  const mins = Math.max(1, Math.min(10080, Math.round(Number(minutes) || 0)));
  if (!mins) return { error: 'minutes required' };
  const now = Date.now();
  const until = now + mins * 60000;
  const count = Number(prev && prev.reject_count) || 0;
  await env.DB.prepare('INSERT INTO payment_submit_blocks (user_id, until, reason, created_at, by, reject_count, permanent) VALUES (?, ?, ?, ?, ?, ?, 0) ON CONFLICT(user_id) DO UPDATE SET until = excluded.until, reason = excluded.reason, created_at = excluded.created_at, by = excluded.by, permanent = 0')
    .bind(String(uid), until, String(reason || '').slice(0, 200), now, String(by || 'admin'), count).run();
  return { until, minutes: mins, ms_left: until - now, reject_count: count };
}

// The account-wide block: every model refuses while it lasts. Returns null when the account may use the product.
export async function accountBlock(env, uid) {
  try {
    const b = await submitBlockState(env, uid);
    if (!b) return null;
    const u = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(String(uid)).first();
    if (u && isAdminUser(env, u.email)) return null;
    return b;
  } catch (e) { return null; }
}
export function accountBlockMessage(block) {
  if (block && block.permanent) return 'الحساب ده محجوب نهائيًا — مش هتقدر تستخدم Modrek. لو ده غلط، كلّمنا من صفحة الدعم.';
  // A short block (minutes, not days) says the clock time and the minutes left instead of a date and days.
  const msLeft = Number(block && block.ms_left) || (Number(block && block.until) - Date.now());
  if (msLeft > 0 && msLeft < DAY_MS) {
    let t = '';
    try { t = new Date(Number(block.until)).toLocaleTimeString('ar-EG', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }); } catch (e) {}
    const mins = Math.max(1, Math.ceil(msLeft / 60000));
    const mn = mins === 1 ? 'دقيقة واحدة' : (mins.toLocaleString('ar-EG') + ' دقيقة');
    return 'الحساب ده محجوب — مش هتقدر تستخدم Modrek قبل ' + t + ' (باقي ' + mn + ').';
  }
  let d = '';
  try { d = new Date(Number(block.until)).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) {}
  const days = Number(block.days_left) || 1;
  const dn = days === 1 ? 'يوم واحد' : days === 2 ? 'يومين' : (days.toLocaleString('ar-EG') + ' يوم');
  return 'الحساب ده محجوب — مش هتقدر تستخدم Modrek قبل ' + d + ' (باقي ' + dn + ').';
}

export function submitBlockMessage(block) {
  if (block && block.permanent) return 'مش هتقدر تبعت طلبات دفع جديدة على الحساب ده. لو في حاجة غلط، كلّمنا من صفحة الدعم.';
  let d = '';
  try { d = new Date(Number(block.until)).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) {}
  const days = Number(block.days_left) || 1;
  const dn = days === 1 ? 'يوم واحد' : days === 2 ? 'يومين' : (days.toLocaleString('ar-EG') + ' يوم');
  return 'مش هتقدر تبعت طلب دفع جديد قبل ' + d + ' — باقي ' + dn + '.';
}

let schemaOk = false;
export async function ensureBillingSchema(env) {
  if (schemaOk) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS subscriptions (user_id TEXT PRIMARY KEY, plan TEXT NOT NULL, expires_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)').run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS payment_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, plan TEXT NOT NULL, amount INTEGER NOT NULL, sender TEXT NOT NULL, ref TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT, created_at INTEGER NOT NULL, decided_at INTEGER, decided_by TEXT, seen INTEGER NOT NULL DEFAULT 0)").run();
  // note = the internal reason (admin eyes only). note_customer = the only reason a customer may ever read.
  { const nc = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('payment_requests') WHERE name = 'note_customer'").first(); if (!nc) await env.DB.prepare('ALTER TABLE payment_requests ADD COLUMN note_customer TEXT').run(); }
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS free_usage (key TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (key, day))').run();
  // A rejected payment request stops new requests for a fixed number of days, with an explicit expiry.
  // Nothing sweeps the table: an expired row is simply not a block any more, and the next check deletes it.
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS payment_submit_blocks (user_id TEXT PRIMARY KEY, until INTEGER NOT NULL, reason TEXT, created_at INTEGER NOT NULL, by TEXT)').run();
  // reject_count lives on the account and never resets by itself; permanent means no expiry at all.
  for (const col of ['reject_count INTEGER NOT NULL DEFAULT 0', 'permanent INTEGER NOT NULL DEFAULT 0']) {
    const nm = col.split(' ')[0];
    const has = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('payment_submit_blocks') WHERE name = ?").bind(nm).first();
    if (!has) await env.DB.prepare('ALTER TABLE payment_submit_blocks ADD COLUMN ' + col).run();
  }
  schemaOk = true;
}

export function cairoDay(ms) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms || Date.now()));
}
function adminList(env) { return String(env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean); }
// Admin exemption comes from the live admin role (ADMIN_EMAILS), checked on every call. No stored record, no expiry.
// Remove the email from ADMIN_EMAILS and the exemption is gone on the next request.
export function isAdminUser(env, email) { return !!email && adminList(env).includes(String(email).toLowerCase()); }

// Entitlement for one user id: { admin, subscribed, plan, expires_at, expired }
export async function entitlement(env, uid) {
  await ensureBillingSchema(env);
  let row = null;
  try {
    row = await env.DB.prepare('SELECT u.email AS email, s.plan AS plan, s.expires_at AS exp, u.tg_id AS tg FROM users u LEFT JOIN subscriptions s ON s.user_id = u.id WHERE u.id = ?').bind(uid).first();
  } catch (e) {
    // tg_id only exists once a Telegram sign-in has happened; until then the plain row is the truth.
    row = await env.DB.prepare('SELECT u.email AS email, s.plan AS plan, s.expires_at AS exp FROM users u LEFT JOIN subscriptions s ON s.user_id = u.id WHERE u.id = ?').bind(uid).first();
  }
  if (!row) return { admin: false, subscribed: false, plan: null, tier: 'free', expires_at: 0, expired: false, email: '', telegram: false };
  // The Telegram identity is the entitlement: anyone who signed in from the Mini App gets every model and
  // feature without a plan. Accounts that never came through Telegram keep the normal free and paid tiers.
  const tg = !!(row.tg || row.tg_id);
  const admin = isAdminUser(env, row.email);
  const exp = Number(row.exp || 0);
  const active = exp > Date.now();
  const cfg = row.plan ? BILLING_CONFIG.plans[row.plan] : null;
  // Unknown legacy plan keys fall back to Max so an old subscriber is never downgraded by a config change.
  const tier = (admin || tg) ? 'max' : (active ? ((cfg && cfg.tier) || 'max') : 'free');
  return { admin, telegram: tg, subscribed: active, plan: row.plan || null, tier, expires_at: exp, expired: !!row.exp && !active, email: row.email };
}
export function hasMax(ent) { return !!(ent && ent.tier === 'max'); }
export function hasPro(ent) { return !!(ent && (ent.tier === 'pro' || ent.tier === 'max')); }
// Replies a tier may send per Cairo day; null means unlimited.
export function dailyLimit(ent) {
  const tier = (ent && ent.tier) || 'free';
  if (tier === 'max') return null;
  if (tier === 'pro') return BILLING_CONFIG.proRepliesPerDay;
  return BILLING_CONFIG.freeRepliesPerDay;
}

// Priority lane: free traffic shares one global per-minute bucket. Max and admin skip it.
// When free traffic saturates the lane, free requests wait politely instead of slowing subscribers.
export async function lanePass(env) {
  try {
    await ensureBillingSchema(env);
    const minute = Math.floor(Date.now() / 60000);
    const cap = BILLING_CONFIG.freeLanePerMinute;
    await env.DB.prepare('INSERT OR IGNORE INTO free_usage (key, day, n) VALUES (?, ?, 0)').bind('lane', String(minute), 0).run();
    const r = await env.DB.prepare('UPDATE free_usage SET n = n + 1 WHERE key = ? AND day = ? AND n < ?').bind('lane', String(minute), cap).run();
    return !!(r.meta && r.meta.changes > 0);
  } catch (e) { return true; } // metering failure never blocks a user
}

// Shared 402s. Pro surfaces unlock for Pro and Max; Max surfaces stay Max-only.
export const MAX_FEATURE_MSG = 'الميزة دي لمشتركين Modrek Max بس. اشترك عشان تفتحها.';
export const PRO_FEATURE_MSG = 'الميزة دي لمشتركين Modrek Pro أو Max. اشترك عشان تفتحها.';

export async function freeUsed(env, key) {
  await ensureBillingSchema(env);
  const r = await env.DB.prepare('SELECT n FROM free_usage WHERE key = ? AND day = ?').bind(key, cairoDay()).first();
  return r ? Number(r.n) : 0;
}
// Atomically take one free reply. Returns true when one was available.
export async function takeFree(env, key, lim) {
  await ensureBillingSchema(env);
  const day = cairoDay();
  lim = Number(lim) || BILLING_CONFIG.freeRepliesPerDay;
  await env.DB.prepare('INSERT OR IGNORE INTO free_usage (key, day, n) VALUES (?, ?, 0)').bind(key, day).run();
  const r = await env.DB.prepare('UPDATE free_usage SET n = n + 1 WHERE key = ? AND day = ? AND n < ?').bind(key, day, lim).run();
  return !!(r.meta && r.meta.changes > 0);
}
export async function refundFree(env, key, day) {
  try { await env.DB.prepare('UPDATE free_usage SET n = n - 1 WHERE key = ? AND day = ? AND n > 0').bind(key, day || cairoDay()).run(); } catch (e) {}
}

function pubConfig(env) {
  return { plans: BILLING_CONFIG.plans, currency: BILLING_CONFIG.currency, free_per_day: BILLING_CONFIG.freeRepliesPerDay, pay_number: String(env.VODAFONE_CASH_NUMBER || '') };
}

export async function statusFor(env, uid) {
  const ent = await entitlement(env, uid);
  const lim = dailyLimit(ent);
  const used = lim === null ? 0 : await freeUsed(env, 'u:' + uid);
  const pend = await env.DB.prepare("SELECT id, plan, amount, created_at FROM payment_requests WHERE user_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1").bind(uid).first();
  const rej = await env.DB.prepare("SELECT id, note_customer AS note, decided_at FROM payment_requests WHERE user_id = ? AND status = 'rejected' AND seen = 0 ORDER BY id DESC LIMIT 1").bind(uid).first();
  const appr = await env.DB.prepare("SELECT id, plan FROM payment_requests WHERE user_id = ? AND status = 'approved' AND seen = 0 ORDER BY id DESC LIMIT 1").bind(uid).first();
  let blocked = null;
  try { const b = await env.DB.prepare('SELECT reason FROM security_blocks WHERE user_id = ? AND active = 1 LIMIT 1').bind(uid).first(); if (b) blocked = b.reason; } catch (e) {}
  const sblock = await submitBlockState(env, uid);
  return {
    blocked,
    submit_block: sblock,
    max: hasMax(ent), pro: hasPro(ent), tier: ent.tier, admin: ent.admin, subscribed: ent.subscribed, plan: ent.plan, expires_at: ent.expires_at, expired: ent.expired,
    free: { limit: lim, used, remaining: lim === null ? null : Math.max(0, lim - used) },
    pending: pend || null, rejected: rej || null, approved: appr || null,
    config: pubConfig(env),
  };
}

// In-app notices: the same three payment events as the email, shown inside the app.
// A notice is the payment row itself: the kind comes from its status, and `seen` is the dismiss flag,
// so nothing can drift between what the app shows and what the server has.
const NOTICE_KIND = { pending: 'submitted', approved: 'approved', rejected: 'rejected' };
function noticeOf(row) {
  const planAr = (BILLING_CONFIG.plans[row.plan] && BILLING_CONFIG.plans[row.plan].label) || row.plan || '';
  const amount = Number(row.amount) || 0;
  const amt = amount.toLocaleString('ar-EG');
  const kind = NOTICE_KIND[row.status] || 'submitted';
  let text = '';
  if (kind === 'approved') text = 'اشتراكك اتفعّل: ' + planAr + ' · ' + amt + ' جنيه';
  else if (kind === 'rejected') text = 'طلب ' + planAr + ' ما اتموافقش عليه · ' + amt + ' جنيه' + (row.note_customer ? ' — ' + row.note_customer : '');
  else text = 'طلب ' + planAr + ' وصلنا · ' + amt + ' جنيه · قيد المراجعة';
  return { id: Number(row.id), kind, plan: String(row.plan || ''), plan_label: planAr, amount, text, note: row.note_customer || null, at: Number(row.decided_at || row.created_at) || 0, seen: !!row.seen };
}
export async function listNotices(env, uid) {
  await ensureBillingSchema(env);
  const rows = (await env.DB.prepare('SELECT id, plan, amount, status, note_customer, created_at, decided_at, seen FROM payment_requests WHERE user_id = ? ORDER BY id DESC LIMIT 30').bind(String(uid)).all()).results || [];
  const items = rows.map(noticeOf);
  return { unseen: items.filter((i) => !i.seen).length, items };
}

export async function handleBilling(request, env, origin, deps, path) {
  const { requireAuth, jsonOk, jsonError } = deps;
  if (path === '/billing/config' && request.method === 'GET') return jsonOk(pubConfig(env), origin);
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureBillingSchema(env);
  const uid = a.user.id;
  if (path === '/billing/status' && request.method === 'GET') return jsonOk(await statusFor(env, uid), origin);
  if (path === '/billing/notices' && request.method === 'GET') return jsonOk(await listNotices(env, uid), origin);
  if (request.method !== 'POST') return jsonError(405, 'Method not allowed', origin, 'invalid_request_error');
  let body;
  try { body = await request.json(); } catch (e) { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
  // Dismiss one notice or all of them. Always scoped to the caller's own rows, never to a bare id.
  if (path === '/billing/notices/seen') {
    const all = !!(body && body.all);
    const id = Number(body && body.id) || 0;
    if (!all && !id) return jsonError(400, 'اختار إشعار', origin, 'invalid_request_error');
    if (all) await env.DB.prepare('UPDATE payment_requests SET seen = 1 WHERE user_id = ?').bind(uid).run();
    else await env.DB.prepare('UPDATE payment_requests SET seen = 1 WHERE user_id = ? AND id = ?').bind(uid, id).run();
    return jsonOk(await listNotices(env, uid), origin);
  }
  if (path === '/billing/ack') {
    await env.DB.prepare("UPDATE payment_requests SET seen = 1 WHERE user_id = ? AND status IN ('approved','rejected')").bind(uid).run();
    return jsonOk({ ok: true }, origin);
  }
  if (path === '/billing/request') {
    try { const blk = await env.DB.prepare('SELECT reason FROM security_blocks WHERE user_id = ? AND active = 1 LIMIT 1').bind(uid).first(); if (blk) return jsonError(403, 'الحساب ده محجوب: ' + blk.reason, origin, 'account_blocked'); } catch (e) {}
    // A rejection blocks only this action, for a fixed window, and the message says when it ends.
    const sblock = await submitBlockState(env, uid);
    if (sblock) return jsonError(403, submitBlockMessage(sblock), origin, 'submit_blocked');
    const num = String(env.VODAFONE_CASH_NUMBER || '');
    if (!num) return jsonError(503, 'الدفع مش متاح دلوقتي', origin, 'api_error');
    const plan = BILLING_CONFIG.plans[String(body.plan || '')];
    if (!plan) return jsonError(400, 'اختار خطة', origin, 'invalid_request_error');
    const sender = String(body.sender || '').replace(/[\s\-]/g, '').replace(/^\+?2/, '');
    const ref = String(body.ref || '').trim();
    if (!/^01[0125][0-9]{8}$/.test(sender)) return jsonError(400, 'رقم المحفظة اللي حولت منها لازم يكون رقم مصري صحيح (11 رقم)', origin, 'invalid_request_error');
    if (!/^[A-Za-z0-9\-_.]{6,40}$/.test(ref)) return jsonError(400, 'رقم العملية لازم يكون من 6 لـ 40 حرف أو رقم', origin, 'invalid_request_error');
    const open = await env.DB.prepare("SELECT COUNT(*) n FROM payment_requests WHERE user_id = ? AND status = 'pending'").bind(uid).first();
    if (open && open.n >= 1) return jsonError(409, 'عندك طلب لسه بيتراجع. استنى لحد ما يتراجع.', origin, 'invalid_request_error');
    const dupRef = await env.DB.prepare("SELECT id FROM payment_requests WHERE ref = ? AND status IN ('pending','approved') LIMIT 1").bind(ref).first();
    if (dupRef) return jsonError(409, 'رقم العملية ده اتسجل قبل كده', origin, 'invalid_request_error');
    const planKey = String(body.plan);
    let ipr = ''; try { ipr = request.headers.get('CF-Connecting-IP') || ''; } catch (e) {}
    await env.DB.prepare('INSERT INTO payment_requests (user_id, plan, amount, sender, ref, created_at, ip) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(uid, planKey, plan.price, sender, ref, Date.now(), ipr).run();
    // Signals are checked on this request, not by a later sweep: a block lands while the request is being made.
    // The customer hears about the submission right away; the queue insert is the only cost on this path,
    // so a slow mail provider can never hold up or fail the request itself.
    const submittedMail = await queueDecisionEmail(env, { userId: uid, kind: 'submitted', plan: planKey, amount: plan.price, at: Date.now() });
    let blocked = [];
    if (deps && typeof deps.onPaymentRequest === 'function') { try { blocked = (await deps.onPaymentRequest(env, uid)) || []; } catch (e) {} }
    return jsonOk({ ok: true, blocked, email: submittedMail }, origin);
  }
  return jsonError(404, 'Not found', origin, 'not_found_error');
}

// ---- admin side (called from admin.js after the admin check) ----
export async function adminListPayments(env, status) {
  await ensureBillingSchema(env);
  const all = status === 'all';
  const st = ['pending', 'approved', 'rejected'].includes(status) ? status : 'pending';
  const rows = (await env.DB.prepare('SELECT p.id, p.plan, p.amount, p.sender, p.ref, p.status, p.note, p.created_at, p.decided_at, p.decided_by, u.email, u.name FROM payment_requests p LEFT JOIN users u ON u.id = p.user_id' + (all ? '' : ' WHERE p.status = ?') + ' ORDER BY p.id DESC LIMIT 100').bind(...(all ? [] : [st])).all()).results || [];
  const pend = await env.DB.prepare("SELECT COUNT(*) n FROM payment_requests WHERE status = 'pending'").first();
  // The four numbers the admin area shows at the top: pending, accepted, rejected, and money actually collected.
  const agg = await env.DB.prepare("SELECT SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) p, SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) a, SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) r, SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END) total FROM payment_requests").first();
  // Active submission blocks, expired ones dropped on read, so the admin page always shows what is real now.
  const now = Date.now();
  // Each block carries the rejection that triggered it: its plan, amount, reference and time.
  const bl = (await env.DB.prepare(
    `SELECT b.user_id, b.until, b.reason, b.created_at, b.reject_count, b.permanent, u.email, u.name,
      (SELECT p.plan FROM payment_requests p WHERE p.user_id = b.user_id AND p.status = 'rejected' ORDER BY p.decided_at DESC LIMIT 1) last_plan,
      (SELECT p.amount FROM payment_requests p WHERE p.user_id = b.user_id AND p.status = 'rejected' ORDER BY p.decided_at DESC LIMIT 1) last_amount,
      (SELECT p.ref FROM payment_requests p WHERE p.user_id = b.user_id AND p.status = 'rejected' ORDER BY p.decided_at DESC LIMIT 1) last_ref,
      (SELECT p.decided_at FROM payment_requests p WHERE p.user_id = b.user_id AND p.status = 'rejected' ORDER BY p.decided_at DESC LIMIT 1) last_decided_at
     FROM payment_submit_blocks b LEFT JOIN users u ON u.id = b.user_id WHERE b.permanent = 1 OR b.until > ? ORDER BY b.permanent DESC, b.until ASC LIMIT 100`).bind(now).all()).results || [];
  const blocks = bl.map((b) => ({ user_id: b.user_id, email: b.email || '', name: b.name || '', reason: b.reason || '', created_at: Number(b.created_at) || 0, until: Number(b.until) || 0, permanent: Number(b.permanent) === 1, reject_count: Number(b.reject_count) || 0, days_left: Number(b.permanent) === 1 ? null : Math.max(1, Math.ceil((Number(b.until) - now) / DAY_MS)), minutes_left: Number(b.permanent) === 1 ? null : Math.max(1, Math.ceil((Number(b.until) - now) / 60000)), last_plan: b.last_plan || '', last_amount: Number(b.last_amount) || 0, last_ref: b.last_ref || '', last_decided_at: Number(b.last_decided_at) || 0 }));
  const counts = { pending: Number(agg && agg.p) || 0, approved: Number(agg && agg.a) || 0, rejected: Number(agg && agg.r) || 0, total_collected: Number(agg && agg.total) || 0 };
  return { payments: rows, pending: pend ? pend.n : 0, counts, submit_blocks: blocks, reject_block_days: REJECT_BLOCK_DAYS, reject_permanent_at: REJECT_PERMANENT_AT };
}
export async function adminDecide(env, adminEmail, id, action, note, customerNote) {
  await ensureBillingSchema(env);
  const p = await env.DB.prepare('SELECT * FROM payment_requests WHERE id = ?').bind(id).first();
  if (!p) return { error: 'الطلب مش موجود', code: 404 };
  if (p.status !== 'pending') return { error: 'الطلب اتراجع قبل كده', code: 409 };
  const now = Date.now();
  if (action === 'approve') {
    const plan = BILLING_CONFIG.plans[p.plan];
    if (!plan) return { error: 'خطة غير معروفة', code: 400 };
    const cur = await env.DB.prepare('SELECT plan, expires_at FROM subscriptions WHERE user_id = ?').bind(p.user_id).first();
    const start = cur && Number(cur.expires_at) > now ? Number(cur.expires_at) : now;
    const exp = start + plan.days * DAY_MS;
    // An approval never lowers an account: admin stays max, and an existing higher tier keeps its plan
    // while the paid days are still added on top.
    const ent = await entitlement(env, p.user_id);
    const rank = { free: 0, pro: 1, max: 2 };
    let finalPlan = p.plan;
    if (ent.admin) finalPlan = cur && cur.plan ? cur.plan : p.plan;
    else if (rank[ent.tier] > rank[plan.tier || 'free']) finalPlan = (cur && cur.plan) || p.plan;
    await env.DB.prepare('INSERT INTO subscriptions (user_id, plan, expires_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET plan = excluded.plan, expires_at = excluded.expires_at, updated_at = excluded.updated_at').bind(p.user_id, finalPlan, exp, now).run();
    await env.DB.prepare("UPDATE payment_requests SET status = 'approved', decided_at = ?, decided_by = ?, seen = 0 WHERE id = ?").bind(now, adminEmail, id).run();
    // The email is queued, not sent here: a mail failure can never undo or delay the decision.
    const mail = await queueDecisionEmail(env, { userId: p.user_id, kind: 'approved', plan: p.plan, amount: p.amount });
    return { ok: true, expires_at: exp, plan: finalPlan, kept_higher_tier: finalPlan !== p.plan, email: mail };
  }
  const why = String(note || '').slice(0, 200) || '';
  // The customer-facing reason is a separate field and the only one that can reach the customer. Empty means
  // the customer gets the fixed polite line, never the internal note.
  const cust = String(customerNote || '').slice(0, 200).trim();
  await env.DB.prepare("UPDATE payment_requests SET status = 'rejected', note = ?, note_customer = ?, decided_at = ?, decided_by = ?, seen = 0 WHERE id = ?").bind(why || null, cust || null, now, adminEmail, id).run();
  // The 10-day window starts here and expires on its own: an explicit timestamp, never a permanent flag.
  const sblock = await startSubmitBlock(env, p.user_id, why || 'الطلب اترفض', adminEmail);
  const mail = await queueDecisionEmail(env, { userId: p.user_id, kind: 'rejected', plan: p.plan, amount: p.amount, reason: cust });
  return { ok: true, email: mail, submit_block: sblock };
}
