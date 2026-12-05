// modrek-ai: admin API. Admin identity = verified Google email in ADMIN_EMAILS, checked on every request.
// Exposes account metadata and usage counts only. Never chat content, memory facts, or connection tokens.
import { adminListPayments, adminDecide } from './billing.js';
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
  try { f = JSON.parse((await env.NEWS.get('admin_flags')) || '{}'); } catch (e) { f = {}; }
  return { signups_open: f.signups_open !== false, announcement: String(f.announcement || '').slice(0, 300) };
}
async function audit(env, email, action, target) {
  try { await env.DB.prepare('INSERT INTO admin_audit (admin_email, action, target) VALUES (?, ?, ?)').bind(email, action, target || null).run(); } catch (e) {}
}
export async function handleAdmin(request, env, origin, deps, path) {
  const { requireAuth, jsonOk, jsonError } = deps;
  const a = await requireAuth(request, env, origin);
  if (a.error) return a.error;
  if (!isAdminEmail(env, a.user.email)) return jsonError(403, 'غير مصرح', origin, 'permission_error');
  await ensureAdminSchema(env);
  const me = a.user.email.toLowerCase();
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
  if (path === '/admin/audit' && request.method === 'GET') {
    const rows = (await env.DB.prepare('SELECT admin_email, action, target, created_at FROM admin_audit ORDER BY id DESC LIMIT 50').all()).results || [];
    return jsonOk({ audit: rows }, origin);
  }
  if (path === '/admin/payments' && request.method === 'GET') return jsonOk(await adminListPayments(env, url.searchParams.get('status')), origin);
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
    await env.NEWS.put('admin_flags', JSON.stringify(next));
    await audit(env, me, 'flags', JSON.stringify(next).slice(0, 200));
    return jsonOk(next, origin);
  }
  if (path === '/admin/payment') {
    const act = String(body.action || '');
    if (!['approve', 'reject'].includes(act)) return jsonError(400, 'bad request', origin, 'invalid_request_error');
    const r = await adminDecide(env, me, Number(body.id), act, body.note);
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
