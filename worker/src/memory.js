// modrek-ai: the one memory. Facts about a person live in D1 (user_memory) and nowhere else:
// the site and the Telegram bot read and write the same rows, so a fact told once is known
// everywhere. A person is either a site account id or, until the chat is linked, 'tg:<chat id>';
// linking migrates those rows onto the account instead of starting over.

export const MEM_MAX_FACTS = 400;
const DIGEST_SCAN = 120;
export const MEM_MAX_LEN = 240;

let _memSchema = false;

export async function ensureMemSchema(env) {
  if (_memSchema) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS user_memory (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      fact TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'auto',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  // Columns added after the table shipped. Read the table once and add only what is missing:
  // five failing ALTERs on every cold isolate is a cost with nothing to show for it.
  const cols = new Set();
  try {
    const info = await env.DB.prepare('PRAGMA table_info(user_memory)').all();
    for (const c of ((info && info.results) || [])) cols.add(String(c.name));
  } catch (e) {}
  for (const [name, ddl] of [
    ['kind', "ALTER TABLE user_memory ADD COLUMN kind TEXT NOT NULL DEFAULT 'note'"],
    ['tags', "ALTER TABLE user_memory ADD COLUMN tags TEXT NOT NULL DEFAULT ''"],
    ['pinned', 'ALTER TABLE user_memory ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0'],
    ['hits', 'ALTER TABLE user_memory ADD COLUMN hits INTEGER NOT NULL DEFAULT 0'],
    ['used_at', 'ALTER TABLE user_memory ADD COLUMN used_at TEXT'],
  ]) {
    if (cols.has(name)) continue;
    try { await env.DB.prepare(ddl).run(); } catch (e) { /* column already there */ }
  }
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_user_memory_user ON user_memory(user_id)').run();
  _memSchema = true;
}

// Arabic-aware normalisation: a person typing "اسكندريه" must match "الإسكندرية".
export function normAr(t) {
  return String(t || '')
    .replace(/[\u064B-\u0652\u0640\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ؤئ]/g, 'ء')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function cleanFact(t) {
  return String(t || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').replace(/^[-•*\d.\s]+/, '').trim().slice(0, MEM_MAX_LEN);
}

const KINDS = new Set(['project', 'preference', 'account', 'person', 'decision', 'note']);

function normKind(k) {
  const v = String(k || '').toLowerCase().trim();
  return KINDS.has(v) ? v : 'note';
}

export async function memList(env, uid, limit) {
  await ensureMemSchema(env);
  const r = await env.DB.prepare(
    'SELECT id, fact, source, kind, tags, pinned, created_at FROM user_memory WHERE user_id = ? ORDER BY pinned DESC, created_at DESC, rowid DESC LIMIT ?'
  ).bind(String(uid), Number(limit) || 200).all();
  return (r && r.results) || [];
}

export async function memAdd(env, uid, facts, source, kind, tags) {
  await ensureMemSchema(env);
  const uidS = String(uid);
  const k = normKind(kind);
  const tg = String(tags || '').split(/[,،\s]+/).map(normAr).filter(Boolean).slice(0, 6).join(' ');
  const cur = await memList(env, uidS, MEM_MAX_FACTS);
  const seen = new Set(cur.map((f) => normAr(f.fact)));
  let count = cur.length;
  let added = 0;
  for (const raw of (Array.isArray(facts) ? facts : [facts])) {
    const f = cleanFact(raw);
    const n = normAr(f);
    if (f.length < 3 || !n) continue;
    if (seen.has(n)) continue;
    if (count >= MEM_MAX_FACTS) break;
    seen.add(n);
    await env.DB.prepare(
      'INSERT INTO user_memory (id, user_id, fact, source, kind, tags, pinned) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), uidS, f, String(source || 'auto'), k, tg, 0).run();
    count++;
    added++;
  }
  return added;
}

// Search is a scan over one person's rows with a token score. The list is small by design
// (a few hundred at most), so this stays cheap and needs no index rebuild on every write.
export async function memSearch(env, uid, query, limit) {
  const q = normAr(query);
  const rows = await memList(env, uid, DIGEST_SCAN);
  if (!q) return rows.slice(0, Number(limit) || 10);
  const toks = q.split(' ').filter((t) => t.length > 1).slice(0, 6);
  if (!toks.length) return [];
  const scored = [];
  for (const r of rows) {
    const hay = normAr(r.fact + ' ' + (r.tags || '') + ' ' + (r.kind || ''));
    let score = 0;
    for (const t of toks) if (hay.includes(t)) score += t.length > 3 ? 2 : 1;
    if (score > 0) scored.push({ ...r, score: score + (Number(r.pinned) ? 1 : 0) });
  }
  scored.sort((a, b) => b.score - a.score || String(b.created_at).localeCompare(String(a.created_at)));
  return scored.slice(0, Number(limit) || 10);
}

export async function memTouch(env, uid, ids) {
  await ensureMemSchema(env);
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, 20)) {
    try { await env.DB.prepare('UPDATE user_memory SET hits = hits + 1, used_at = datetime(\'now\') WHERE id = ? AND user_id = ?').bind(String(id), String(uid)).run(); } catch (e) {}
  }
  return { ok: true };
}

export async function memDelete(env, uid, id) {
  await ensureMemSchema(env);
  const r = await env.DB.prepare('DELETE FROM user_memory WHERE id = ? AND user_id = ?').bind(String(id || ''), String(uid)).run();
  return { deleted: !!(r.meta && r.meta.changes) };
}

export async function memPin(env, uid, id, pinned) {
  await ensureMemSchema(env);
  await env.DB.prepare('UPDATE user_memory SET pinned = ? WHERE id = ? AND user_id = ?').bind(pinned ? 1 : 0, String(id || ''), String(uid)).run();
  return { ok: true };
}

// The prompt block: a digest, not the whole store. Pinned facts, then what this message is about,
// then the newest, de-duplicated and capped, so a long memory never crowds out the question.
export function memPrompt(facts) {
  const list = Array.isArray(facts) ? facts : [];
  if (!list.length) return '';
  return '\n[ذاكرة المستخدم — معلومات تعرفها عنه من محادثات سابقة (على الموقع أو هنا). استخدمها بشكل طبيعي عندما تفيد الإجابة، ولا تذكرها حرفياً ولا تقل إن لديك ذاكرة إلا إذا سأل. لا تفترض شيئاً غير مكتوب هنا.]\n'
    + list.map((f) => '- ' + String(f.fact || f).slice(0, MEM_MAX_LEN)).join('\n');
}

export async function memDigest(env, uid, query, opts) {
  const o = opts || {};
  const rows = await memList(env, uid, DIGEST_SCAN);
  if (!rows.length) return '';
  const picked = [];
  const seen = new Set();
  const push = (r) => {
    const k = normAr(r.fact);
    if (!k || seen.has(k)) return;
    seen.add(k);
    picked.push(r);
  };
  for (const r of rows) if (Number(r.pinned)) push(r);
  let matched = [];
  if (query) {
    matched = await memSearch(env, uid, query, 8);
    for (const r of matched) push(r);
  }
  for (const r of rows) {
    if (picked.length >= (Number(o.max) || 18)) break;
    push(r);
  }
  if (matched.length) { try { await memTouch(env, uid, matched.map((m) => m.id)); } catch (e) {} }
  return memPrompt(picked.slice(0, Number(o.max) || 18));
}

// Linking a chat to an account must not lose what the chat already taught the memory.
export async function migratePerson(env, fromId, toId) {
  await ensureMemSchema(env);
  const from = String(fromId || '');
  const to = String(toId || '');
  if (!from || !to || from === to) return { moved: 0 };
  const rows = await memList(env, from, MEM_MAX_FACTS);
  if (!rows.length) return { moved: 0 };
  const target = await memList(env, to, MEM_MAX_FACTS);
  const seen = new Set(target.map((r) => normAr(r.fact)));
  let moved = 0;
  for (const r of rows) {
    const n = normAr(r.fact);
    if (seen.has(n)) {
      await env.DB.prepare('DELETE FROM user_memory WHERE id = ?').bind(r.id).run();
      continue;
    }
    seen.add(n);
    await env.DB.prepare('UPDATE user_memory SET user_id = ? WHERE id = ?').bind(to, r.id).run();
    moved++;
  }
  return { moved };
}

// A person id for a chat: the linked account when there is one, otherwise the chat itself.
export function personIdFor(uid, chatId) {
  if (uid) return String(uid);
  return chatId ? 'tg:' + String(chatId) : '';
}
