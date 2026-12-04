// modrek-ai: connected accounts (OAuth, encrypted token storage, connections API).
// Tokens are AES-256-GCM encrypted with env.TOKEN_KEY before touching D1.
// No endpoint ever returns a token. Nothing secret is logged.

const GOOGLE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive',
].join(' ');
const GITHUB_SCOPE = 'repo read:user delete_repo';

import { PROVIDERS, providerEnabled } from './providers.js';
const APP_HOME = 'https://modrek.pages.dev';

// ── crypto ──
let _encKey = null;
async function encKey(env) {
  if (_encKey) return _encKey;
  const hex = String(env.TOKEN_KEY || '');
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('TOKEN_KEY missing');
  const raw = new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));
  _encKey = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  return _encKey;
}
function b64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function unb64(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function encText(env, plain) {
  if (plain == null || plain === '') return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encKey(env), new TextEncoder().encode(String(plain)));
  const out = new Uint8Array(12 + ct.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(ct), 12);
  return b64(out);
}
async function decText(env, blob) {
  if (!blob) return null;
  const raw = unb64(blob);
  const iv = raw.slice(0, 12);
  const ct = raw.slice(12);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await encKey(env), ct);
  return new TextDecoder().decode(pt);
}

// ── schema ──
let _schemaDone = false;
export async function ensureConnSchema(env) {
  if (_schemaDone) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      account_label TEXT,
      scopes TEXT,
      access_enc TEXT,
      refresh_enc TEXT,
      access_expires_at INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, provider)
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS pending_actions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      tool TEXT NOT NULL,
      args_json TEXT NOT NULL,
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      result_text TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_pending_user ON pending_actions(user_id, status)').run();
  try { await env.DB.prepare('ALTER TABLE connections ADD COLUMN needs_reauth INTEGER NOT NULL DEFAULT 0').run(); } catch (e) {}
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS actions_log (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      tool TEXT NOT NULL,
      effect INTEGER NOT NULL DEFAULT 0,
      args_summary TEXT,
      status TEXT NOT NULL,
      result_summary TEXT,
      channel TEXT NOT NULL DEFAULT 'site',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_actions_user ON actions_log(user_id, created_at)').run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      text TEXT NOT NULL,
      due_at TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      notified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id, status)').run();
  _schemaDone = true;
}

// ── OAuth start/callback ──
function cbUrl(request, provider) {
  const u = new URL(request.url);
  return u.origin + '/connect/' + provider + '/callback';
}

export async function handleConnectStart(request, env, origin, provider, deps) {
  const a = await deps.requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureConnSchema(env);
  const state = await deps.signSession({ uid: a.user.id, n: crypto.randomUUID(), exp: Math.floor(Date.now() / 1000) + 600, p: provider }, env.SESSION_SECRET);
  let url;
  if (provider === 'google') {
    if (!env.GOOGLE_OAUTH_CLIENT_ID) return deps.jsonError(503, 'ربط Google غير مفعّل بعد', origin, 'config_error');
    url =
      'https://accounts.google.com/o/oauth2/v2/auth?response_type=code&access_type=offline&prompt=consent&include_granted_scopes=true' +
      '&client_id=' + encodeURIComponent(env.GOOGLE_OAUTH_CLIENT_ID) +
      '&redirect_uri=' + encodeURIComponent(cbUrl(request, 'google')) +
      '&scope=' + encodeURIComponent(GOOGLE_SCOPES) +
      '&state=' + encodeURIComponent(state);
  } else if (provider === 'github') {
    if (!env.GITHUB_OAUTH_CLIENT_ID) return deps.jsonError(503, 'ربط GitHub غير مفعّل بعد', origin, 'config_error');
    url =
      'https://github.com/login/oauth/authorize?client_id=' + encodeURIComponent(env.GITHUB_OAUTH_CLIENT_ID) +
      '&redirect_uri=' + encodeURIComponent(cbUrl(request, 'github')) +
      '&scope=' + encodeURIComponent(GITHUB_SCOPE) +
      '&state=' + encodeURIComponent(state);
  } else if (PROVIDERS[provider]) {
    if (!providerEnabled(env, provider)) return deps.jsonError(503, 'ربط ' + PROVIDERS[provider].name + ' غير مفعّل بعد', origin, 'config_error');
    url = await PROVIDERS[provider].authUrl(env, state, cbUrl(request, provider));
  } else {
    return deps.jsonError(404, 'مزوّد غير معروف', origin, 'invalid_request_error');
  }
  return deps.jsonOk({ url }, origin);
}

function donePage(provider, ok, label) {
  const msg = ok ? 'تم ربط حساب ' + label + ' بنجاح — تقدر تقفل الصفحة دي وترجع لمُدرِك' : 'تعذّر ربط الحساب — ارجع لمُدرِك وحاول تاني';
  return new Response(
    '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>مُدرِك — ربط حساب</title>' +
      '<style>body{font-family:system-ui;background:#0f1115;color:#eee;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}.c{text-align:center;max-width:340px;padding:24px}.b{display:inline-block;margin-top:16px;background:#4f8cff;color:#fff;padding:10px 22px;border-radius:10px;text-decoration:none}</style></head><body><div class="c"><h2>' +
      (ok ? '✅' : '⚠️') + '</h2><p>' + msg + '</p><a class="b" href="' + APP_HOME + '">العودة لمُدرِك</a></div>' +
      '<script>try{if(window.opener){window.opener.postMessage({type:"modrek-connected",provider:' + JSON.stringify(provider) + ',ok:' + ok + '},"' + APP_HOME + '");setTimeout(function(){window.close()},600)}}catch(e){}</script></body></html>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

export async function handleConnectCallback(request, env, provider, deps) {
  const u = new URL(request.url);
  const code = u.searchParams.get('code') || '';
  const state = u.searchParams.get('state') || '';
  if (!code || !state) return donePage(provider, false, provider);
  const payload = await deps.verifySession(state, env.SESSION_SECRET);
  if (!payload || payload.p !== provider || !payload.uid) return donePage(provider, false, provider);
  const uid = payload.uid;
  try {
    await ensureConnSchema(env);
    if (provider === 'google') {
      const tr = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: env.GOOGLE_OAUTH_CLIENT_ID || '',
          client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET || '',
          redirect_uri: cbUrl(request, 'google'),
          grant_type: 'authorization_code',
        }),
        signal: AbortSignal.timeout(10000),
      });
      const tj = await tr.json();
      if (!tr.ok || !tj.access_token) return donePage('google', false, 'Google');
      const ur = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: 'Bearer ' + tj.access_token },
        signal: AbortSignal.timeout(8000),
      });
      const uj = ur.ok ? await ur.json() : {};
      const label = String(uj.email || 'Google');
      const existing = await env.DB.prepare('SELECT refresh_enc FROM connections WHERE user_id = ? AND provider = ?').bind(uid, 'google').first();
      const refresh = tj.refresh_token ? await encText(env, tj.refresh_token) : (existing && existing.refresh_enc) || null;
      await env.DB.prepare(
        `INSERT INTO connections (id, user_id, provider, account_label, scopes, access_enc, refresh_enc, access_expires_at, updated_at)
         VALUES (?, ?, 'google', ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(user_id, provider) DO UPDATE SET account_label=excluded.account_label, scopes=excluded.scopes, needs_reauth=0,
           access_enc=excluded.access_enc, refresh_enc=COALESCE(excluded.refresh_enc, connections.refresh_enc),
           access_expires_at=excluded.access_expires_at, updated_at=datetime('now')`
      )
        .bind(crypto.randomUUID(), uid, label, String(tj.scope || ''), await encText(env, tj.access_token), refresh, Date.now() + (Number(tj.expires_in) || 3600) * 1000)
        .run();
      return donePage('google', true, 'Google');
    }
    if (provider === 'github') {
      const tr = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': 'modrek-ai' },
        body: new URLSearchParams({
          code,
          client_id: env.GITHUB_OAUTH_CLIENT_ID || '',
          client_secret: env.GITHUB_OAUTH_CLIENT_SECRET || '',
          redirect_uri: cbUrl(request, 'github'),
        }),
        signal: AbortSignal.timeout(10000),
      });
      const tj = await tr.json();
      if (!tr.ok || !tj.access_token) return donePage('github', false, 'GitHub');
      const ur = await fetch('https://api.github.com/user', {
        headers: { Authorization: 'Bearer ' + tj.access_token, Accept: 'application/vnd.github+json', 'User-Agent': 'modrek-ai' },
        signal: AbortSignal.timeout(8000),
      });
      const uj = ur.ok ? await ur.json() : {};
      const label = String(uj.login || 'GitHub');
      await env.DB.prepare(
        `INSERT INTO connections (id, user_id, provider, account_label, scopes, access_enc, refresh_enc, access_expires_at, updated_at)
         VALUES (?, ?, 'github', ?, ?, ?, NULL, NULL, datetime('now'))
         ON CONFLICT(user_id, provider) DO UPDATE SET account_label=excluded.account_label, scopes=excluded.scopes, needs_reauth=0,
           access_enc=excluded.access_enc, updated_at=datetime('now')`
      )
        .bind(crypto.randomUUID(), uid, label, String(tj.scope || ''), await encText(env, tj.access_token))
        .run();
      return donePage('github', true, 'GitHub');
    }
    if (PROVIDERS[provider]) {
      const P = PROVIDERS[provider];
      const r = await P.exchange(env, code, cbUrl(request, provider), state);
      if (!r) return donePage(provider, false, P.name);
      const prev = await env.DB.prepare('SELECT refresh_enc FROM connections WHERE user_id = ? AND provider = ?').bind(uid, provider).first();
      const refresh = r.refresh ? await encText(env, r.refresh) : (prev && prev.refresh_enc) || null;
      await env.DB.prepare(
        `INSERT INTO connections (id, user_id, provider, account_label, scopes, access_enc, refresh_enc, access_expires_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(user_id, provider) DO UPDATE SET account_label=excluded.account_label, scopes=excluded.scopes, needs_reauth=0,
           access_enc=excluded.access_enc, refresh_enc=COALESCE(excluded.refresh_enc, connections.refresh_enc),
           access_expires_at=excluded.access_expires_at, updated_at=datetime('now')`
      ).bind(crypto.randomUUID(), uid, provider, String(r.label || P.name), String(r.scope || ''), await encText(env, r.access), refresh, r.expires_in ? Date.now() + Number(r.expires_in) * 1000 : null).run();
      return donePage(provider, true, P.name);
    }
  } catch (e) {
    return donePage(provider, false, provider);
  }
  return donePage(provider, false, provider);
}

// ── connections API ──
export async function handleConnectionsList(request, env, origin, deps) {
  const a = await deps.requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureConnSchema(env);
  const r = await env.DB.prepare('SELECT provider, account_label, scopes, needs_reauth, created_at FROM connections WHERE user_id = ? ORDER BY created_at').bind(a.user.id).all();
  const canGoogle = !!env.GOOGLE_OAUTH_CLIENT_ID;
  const canGithub = !!env.GITHUB_OAUTH_CLIENT_ID;
  return deps.jsonOk({ connections: r.results || [], available: Object.assign({ google: canGoogle, github: canGithub }, Object.fromEntries(Object.keys(PROVIDERS).map((k) => [k, providerEnabled(env, k)]))), names: Object.fromEntries(Object.entries(PROVIDERS).map(([k, v]) => [k, v.name])) }, origin);
}

export async function handleDisconnect(request, env, origin, deps) {
  const a = await deps.requireAuth(request, env, origin);
  if (a.error) return a.error;
  let b;
  try { b = await request.json(); } catch { return deps.jsonError(400, 'Invalid JSON', origin, 'invalid_request_error'); }
  const provider = String((b && b.provider) || '');
  if (!['google', 'github'].concat(Object.keys(PROVIDERS)).includes(provider)) return deps.jsonError(400, 'مزوّد غير معروف', origin, 'invalid_request_error');
  await ensureConnSchema(env);
  const row = await env.DB.prepare('SELECT access_enc, refresh_enc FROM connections WHERE user_id = ? AND provider = ?').bind(a.user.id, provider).first();
  if (row) {
    try {
      if (provider === 'google') {
        const tok = (await decText(env, row.refresh_enc)) || (await decText(env, row.access_enc));
        if (tok) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(tok), { method: 'POST', signal: AbortSignal.timeout(6000) }).catch(() => {});
      }
    } catch {}
    await env.DB.prepare('DELETE FROM connections WHERE user_id = ? AND provider = ?').bind(a.user.id, provider).run();
  }
  return deps.jsonOk({ disconnected: provider }, origin);
}

// ── token access for tools ──
export async function listProviders(env, uid) {
  await ensureConnSchema(env);
  const r = await env.DB.prepare('SELECT provider, account_label, scopes, needs_reauth FROM connections WHERE user_id = ?').bind(uid).all();
  return r.results || [];
}

// A dead or insufficient token must reach the user as "reconnect", never as a raw 401.
export async function markReauth(env, uid, provider) {
  try { await env.DB.prepare('UPDATE connections SET needs_reauth = 1 WHERE user_id = ? AND provider = ?').bind(uid, String(provider || '')).run(); } catch (e) {}
}
export async function getAccessToken(env, uid, provider) {
  await ensureConnSchema(env);
  const row = await env.DB.prepare('SELECT * FROM connections WHERE user_id = ? AND provider = ?').bind(uid, provider).first();
  if (!row) return null;
  if (provider === 'github') return decText(env, row.access_enc);
  if (PROVIDERS[provider]) {
    if (!row.access_expires_at || Number(row.access_expires_at) > Date.now() + 60000) return decText(env, row.access_enc);
    const P = PROVIDERS[provider];
    const rt = P.refresh ? await decText(env, row.refresh_enc) : null;
    if (!rt) return null; // expired and no refresh: user must reconnect
    const n = await P.refresh(env, rt);
    if (!n) return null;
    await env.DB.prepare("UPDATE connections SET access_enc = ?, refresh_enc = COALESCE(?, refresh_enc), access_expires_at = ?, updated_at = datetime('now') WHERE user_id = ? AND provider = ?")
      .bind(await encText(env, n.access), n.refresh ? await encText(env, n.refresh) : null, n.expires_in ? Date.now() + Number(n.expires_in) * 1000 : null, uid, provider).run();
    return n.access;
  }
  // google: refresh when expired
  if (row.access_enc && Number(row.access_expires_at || 0) > Date.now() + 60000) return decText(env, row.access_enc);
  const refresh = await decText(env, row.refresh_enc);
  if (!refresh) return decText(env, row.access_enc);
  const tr = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GOOGLE_OAUTH_CLIENT_ID || '',
      client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET || '',
      refresh_token: refresh,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(10000),
  });
  const tj = await tr.json().catch(() => null);
  if (!tr.ok || !tj || !tj.access_token) return null;
  await env.DB.prepare('UPDATE connections SET access_enc = ?, access_expires_at = ?, updated_at = datetime(\'now\') WHERE user_id = ? AND provider = ?')
    .bind(await encText(env, tj.access_token), Date.now() + (Number(tj.expires_in) || 3600) * 1000, uid, 'google')
    .run();
  return tj.access_token;
}
