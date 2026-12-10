// modrek-ai: small key/value state kept in D1 instead of KV.
//
// Why: the free plan allows 1,000 KV writes a day for the whole account, and the engine's own
// bookkeeping (shared model cooldowns, daily counters, digest refreshes) alone used to spend
// several thousand. The moment that cap is reached every write in the account fails, including
// the chat's own history. D1 has room for this by orders of magnitude, so the state lives there.
//
// The shape matches the two KV calls the rest of the worker already made, so callers read the same
// way: storeGet(env, key) or storeGet(env, key, 'json'), and storePut(env, key, value, { expirationTtl }).

let _schema = false;

export async function ensureStore(env) {
  if (_schema) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, exp INTEGER)').run();
  _schema = true;
}

export async function storeGet(env, key, type) {
  try {
    await ensureStore(env);
    const r = await env.DB.prepare('SELECT v, exp FROM kv WHERE k = ?').bind(String(key)).first();
    if (!r || r.v == null) return null;
    if (r.exp && Number(r.exp) < Date.now()) return null;
    return type === 'json' ? JSON.parse(r.v) : String(r.v);
  } catch (e) {
    return null;
  }
}

export async function storePut(env, key, value, opts) {
  try {
    await ensureStore(env);
    const ttl = Number(opts && opts.expirationTtl);
    const exp = ttl > 0 ? Date.now() + ttl * 1000 : null;
    await env.DB.prepare('INSERT INTO kv (k, v, exp) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, exp = excluded.exp')
      .bind(String(key), String(value), exp).run();
    return true;
  } catch (e) {
    return false;
  }
}

export async function storeDel(env, key) {
  try {
    await ensureStore(env);
    await env.DB.prepare('DELETE FROM kv WHERE k = ?').bind(String(key)).run();
    return true;
  } catch (e) {
    return false;
  }
}
