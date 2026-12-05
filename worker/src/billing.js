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

let schemaOk = false;
export async function ensureBillingSchema(env) {
  if (schemaOk) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS subscriptions (user_id TEXT PRIMARY KEY, plan TEXT NOT NULL, expires_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)').run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS payment_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, plan TEXT NOT NULL, amount INTEGER NOT NULL, sender TEXT NOT NULL, ref TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT, created_at INTEGER NOT NULL, decided_at INTEGER, decided_by TEXT, seen INTEGER NOT NULL DEFAULT 0)").run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS free_usage (key TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (key, day))').run();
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
  const row = await env.DB.prepare('SELECT u.email AS email, s.plan AS plan, s.expires_at AS exp FROM users u LEFT JOIN subscriptions s ON s.user_id = u.id WHERE u.id = ?').bind(uid).first();
  if (!row) return { admin: false, subscribed: false, plan: null, tier: 'free', expires_at: 0, expired: false, email: '' };
  const admin = isAdminUser(env, row.email);
  const exp = Number(row.exp || 0);
  const active = exp > Date.now();
  const cfg = row.plan ? BILLING_CONFIG.plans[row.plan] : null;
  // Unknown legacy plan keys fall back to Max so an old subscriber is never downgraded by a config change.
  const tier = admin ? 'max' : (active ? ((cfg && cfg.tier) || 'max') : 'free');
  return { admin, subscribed: active, plan: row.plan || null, tier, expires_at: exp, expired: !!row.exp && !active, email: row.email };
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
  const rej = await env.DB.prepare("SELECT id, note, decided_at FROM payment_requests WHERE user_id = ? AND status = 'rejected' AND seen = 0 ORDER BY id DESC LIMIT 1").bind(uid).first();
  const appr = await env.DB.prepare("SELECT id, plan FROM payment_requests WHERE user_id = ? AND status = 'approved' AND seen = 0 ORDER BY id DESC LIMIT 1").bind(uid).first();
  let blocked = null;
  try { const b = await env.DB.prepare('SELECT reason FROM security_blocks WHERE user_id = ? AND active = 1 LIMIT 1').bind(uid).first(); if (b) blocked = b.reason; } catch (e) {}
  return {
    blocked,
    max: hasMax(ent), pro: hasPro(ent), tier: ent.tier, admin: ent.admin, subscribed: ent.subscribed, plan: ent.plan, expires_at: ent.expires_at, expired: ent.expired,
    free: { limit: lim, used, remaining: lim === null ? null : Math.max(0, lim - used) },
    pending: pend || null, rejected: rej || null, approved: appr || null,
    config: pubConfig(env),
  };
}

export async function handleBilling(request, env, origin, deps, path) {
  const { requireAuth, jsonOk, jsonError } = deps;
  if (path === '/billing/config' && request.method === 'GET') return jsonOk(pubConfig(env), origin);
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureBillingSchema(env);
  const uid = a.user.id;
  if (path === '/billing/status' && request.method === 'GET') return jsonOk(await statusFor(env, uid), origin);
  if (request.method !== 'POST') return jsonError(405, 'Method not allowed', origin, 'invalid_request_error');
  let body;
  try { body = await request.json(); } catch (e) { return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error'); }
  if (path === '/billing/ack') {
    await env.DB.prepare("UPDATE payment_requests SET seen = 1 WHERE user_id = ? AND status IN ('approved','rejected')").bind(uid).run();
    return jsonOk({ ok: true }, origin);
  }
  if (path === '/billing/request') {
    try { const blk = await env.DB.prepare('SELECT reason FROM security_blocks WHERE user_id = ? AND active = 1 LIMIT 1').bind(uid).first(); if (blk) return jsonError(403, 'الحساب ده محجوب: ' + blk.reason, origin, 'account_blocked'); } catch (e) {}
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
  const rows = (await env.DB.prepare('SELECT p.id, p.plan, p.amount, p.sender, p.ref, p.status, p.note, p.created_at, p.decided_at, u.email, u.name FROM payment_requests p LEFT JOIN users u ON u.id = p.user_id' + (all ? '' : ' WHERE p.status = ?') + ' ORDER BY p.id DESC LIMIT 100').bind(...(all ? [] : [st])).all()).results || [];
  const pend = await env.DB.prepare("SELECT COUNT(*) n FROM payment_requests WHERE status = 'pending'").first();
  return { payments: rows, pending: pend ? pend.n : 0 };
}
export async function adminDecide(env, adminEmail, id, action, note) {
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
  await env.DB.prepare("UPDATE payment_requests SET status = 'rejected', note = ?, decided_at = ?, decided_by = ?, seen = 0 WHERE id = ?").bind(why || null, now, adminEmail, id).run();
  const mail = await queueDecisionEmail(env, { userId: p.user_id, kind: 'rejected', plan: p.plan, amount: p.amount, reason: why });
  return { ok: true, email: mail };
}
