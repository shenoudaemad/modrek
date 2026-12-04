// modrek-ai: bridge for chat bots (Telegram today). A bot never holds an OAuth token and never
// sees one. It proves who it is with an HMAC signature over the raw body, and the engine resolves
// that chat to a Modrek user through a one-time link code the user created on the site.

let _botSchema = false;
export async function ensureBotSchema(env) {
  if (_botSchema) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS bot_links (
      chat_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      bot TEXT NOT NULL DEFAULT 'telegram',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS bot_link_codes (
      code TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      bot TEXT NOT NULL DEFAULT 'telegram',
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_botlink_user ON bot_links(user_id)').run();
  _botSchema = true;
}

// ── signature: x-mz-bot: <ts>.<hex hmac-sha256(secret, ts + "." + body)> ──
async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signBotBody(env, body) {
  const secret = String(env.BOT_SECRET || '');
  const ts = String(Math.floor(Date.now() / 1000));
  return ts + '.' + (await hmacHex(secret, ts + '.' + body));
}

export async function verifyBot(request, env, rawBody) {
  const secret = String(env.BOT_SECRET || '');
  if (!secret) return { error: 'bot bridge not configured' };
  const hdr = String(request.headers.get('x-mz-bot') || '');
  const [ts, sig] = hdr.split('.');
  if (!ts || !sig) return { error: 'missing signature' };
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(ts)) > 300) return { error: 'stale signature' };
  const want = await hmacHex(secret, ts + '.' + rawBody);
  if (want !== sig) return { error: 'bad signature' };
  return { ok: true };
}

// ── link code: created on the site, claimed by the bot ──
export async function issueLinkCode(env, uid, bot) {
  await ensureBotSchema(env);
  for (let i = 0; i < 6; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const exists = await env.DB.prepare('SELECT code FROM bot_link_codes WHERE code = ?').bind(code).first();
    if (exists) continue;
    const exp = Date.now() + 10 * 60 * 1000;
    await env.DB.prepare('INSERT INTO bot_link_codes (code, user_id, bot, expires_at) VALUES (?, ?, ?, ?)').bind(code, uid, String(bot || 'telegram'), exp).run();
    return { code, expires_in: 600 };
  }
  return null;
}

export async function claimLinkCode(env, code, chatId, bot) {
  await ensureBotSchema(env);
  const c = String(code || '').trim();
  if (!/^\d{6}$/.test(c)) return { error: 'bad code' };
  const row = await env.DB.prepare('SELECT * FROM bot_link_codes WHERE code = ?').bind(c).first();
  if (!row) return { error: 'code not found' };
  if (Number(row.used)) return { error: 'code already used' };
  if (Number(row.expires_at) < Date.now()) return { error: 'code expired' };
  const u = await env.DB.prepare('UPDATE bot_link_codes SET used = 1 WHERE code = ? AND used = 0').bind(c).run();
  if (!u.meta || !u.meta.changes) return { error: 'code already used' };
  await env.DB.prepare('INSERT INTO bot_links (chat_id, user_id, bot) VALUES (?, ?, ?) ON CONFLICT(chat_id) DO UPDATE SET user_id = excluded.user_id, bot = excluded.bot')
    .bind(String(chatId), row.user_id, String(bot || row.bot || 'telegram')).run();
  return { ok: true, user_id: row.user_id };
}

export async function userIdForChat(env, chatId) {
  await ensureBotSchema(env);
  const r = await env.DB.prepare('SELECT user_id FROM bot_links WHERE chat_id = ?').bind(String(chatId)).first();
  return r ? r.user_id : null;
}

export async function unlinkChat(env, chatId) {
  await ensureBotSchema(env);
  await env.DB.prepare('DELETE FROM bot_links WHERE chat_id = ?').bind(String(chatId)).run();
  return { ok: true };
}
