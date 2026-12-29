// modrek-ai: reminders. Rows live in D1, a cron fires them, and they are delivered
// on the site (polled by the app) and through the Telegram bot (polled by the bot).

const CAIRO = 'Africa/Cairo';
let _schema = false;

export async function ensureReminderSchema(env) {
  if (_schema) return;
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
  for (const sql of [
    "ALTER TABLE reminders ADD COLUMN repeat TEXT NOT NULL DEFAULT 'once'",
    "ALTER TABLE reminders ADD COLUMN tg_notified INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE reminders ADD COLUMN origin TEXT NOT NULL DEFAULT 'site'",
  ]) {
    try { await env.DB.prepare(sql).run(); } catch (e) { /* column already there */ }
  }
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id, status)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(status, due_at)').run();
  _schema = true;
}

// ── Cairo time helpers (Egypt observes DST, so never hardcode +02:00) ──
function cairoOffsetMinutes(date) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: CAIRO, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date).reduce((o, x) => (o[x.type] = x.value, o), {});
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +(p.hour === '24' ? 0 : p.hour), +p.minute, +p.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

// 'YYYY-MM-DDTHH:MM' read as Cairo wall time -> UTC ISO string
export function cairoLocalToUtc(local) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(local || ''));
  if (!m) return null;
  const [, Y, M, D, h, mi] = m;
  let t = Date.UTC(+Y, +M - 1, +D, +h, +mi);
  for (let i = 0; i < 2; i++) {
    const off = cairoOffsetMinutes(new Date(t));
    t = Date.UTC(+Y, +M - 1, +D, +h, +mi) - off * 60000;
  }
  const d = new Date(t);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function cairoLocalNow() {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: CAIRO, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
  return `${p.year}-${p.month}-${p.day}T${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

// His own words, when the writing step hands over "بكرة الساعة ٧ الصبح" instead of a timestamp.
// Without this a plain reminder came back as "مقدرتش أفهم الوقت" and he had to retype it.
export function cairoFromWords(s) {
  let t = String(s || '');
  t = t.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06F0));
  const m = /(\d{1,2})(?::(\d{1,2}))?/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const mi = Number(m[2] || 0);
  if (h > 23 || mi > 59) return null;
  const pm = /مساء|بالليل|العصر|المغرب|بعد الضهر|بعد الظهر|الليل|pm/i.test(t);
  const am = /الصبح|صبح|الفجر|بدري|am/i.test(t);
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  const [datePart, timePart] = cairoLocalNow().split('T');
  const [Y, M, D] = datePart.split('-').map(Number);
  const [nh, nm] = timePart.split(':').map(Number);
  let dayOff = 0;
  if (/بعد بكرة|بعد بكره/.test(t)) dayOff = 2;
  else if (/بكرة|بكره|غدا|غداً|غدًا/.test(t)) dayOff = 1;
  else if (!/النهاردة|النهارده|اليوم/.test(t) && (h < nh || (h === nh && mi <= nm))) dayOff = 1;
  const d = new Date(Date.UTC(Y, M - 1, D + dayOff));
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(h)}:${pad(mi)}`;
}

export function cairoLabel(iso) {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone: CAIRO, weekday: 'short', day: 'numeric', month: 'short',
      hour: 'numeric', minute: '2-digit', numberingSystem: 'latn',
    }).format(new Date(iso));
  } catch (e) { return String(iso || ''); }
}

// ── CRUD ──
export async function addReminder(env, uid, text, dueLocal, repeat, origin, inMinutes) {
  await ensureReminderSchema(env);
  // The text is his reminder, not a place for the model's own instructions to leak into what he reads
  // back on his list: anything from an instruction fragment onward is cut.
  let body = String(text || '')
    .replace(/\s*[(\[]?\s*(?:ردّ|رد)\s+بالعامية[\s\S]*$/, '')
    .replace(/\s*\[(?:تعليمات|نتيجة الأداة)\][\s\S]*$/, '')
    .trim()
    .slice(0, 300);
  if (!body) throw new Error('نص التذكير فاضي');
  let due = cairoLocalToUtc(dueLocal);
  if (!due) { const w = cairoFromWords(dueLocal); if (w) due = cairoLocalToUtc(w); }
  const mins = Number(inMinutes);
  if (!due && mins > 0 && mins <= 525600) due = new Date(Date.now() + mins * 60000).toISOString();
  if (!due) throw new Error('مقدرتش أفهم الوقت بالظبط. قوليها بالعامية زي «بكرة الساعة ٧ الصبح» أو «بعد ساعتين» وأنا أسجلها.');
  const rep = repeat === 'daily' ? 'daily' : 'once';
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO reminders (id, user_id, text, due_at, status, notified, tg_notified, repeat, origin) VALUES (?, ?, ?, ?, 'open', 0, 0, ?, ?)"
  ).bind(id, uid, body, due, rep, String(origin || 'site')).run();
  return { id, text: body, due_at: due, due_local: cairoLabel(due), repeat: rep };
}

export async function listReminders(env, uid) {
  await ensureReminderSchema(env);
  const r = await env.DB.prepare(
    "SELECT id, text, due_at, status, repeat, created_at FROM reminders WHERE user_id = ? AND status = 'open' ORDER BY due_at ASC LIMIT 50"
  ).bind(uid).all();
  return (r.results || []).map((x) => ({ ...x, due_local: cairoLabel(x.due_at) }));
}

export async function deleteReminder(env, uid, id) {
  await ensureReminderSchema(env);
  const r = await env.DB.prepare("DELETE FROM reminders WHERE id = ? AND user_id = ?").bind(String(id || ''), uid).run();
  return { deleted: !!(r.meta && r.meta.changes) };
}

// ── firing ──
export async function fireDue(env) {
  await ensureReminderSchema(env);
  const now = new Date().toISOString();
  const r = await env.DB.prepare(
    "SELECT id, user_id, text, due_at, repeat FROM reminders WHERE status = 'open' AND due_at IS NOT NULL AND due_at <= ? LIMIT 50"
  ).bind(now).all();
  const rows = r.results || [];
  for (const x of rows) {
    if (x.repeat === 'daily') {
      const next = new Date(Date.parse(x.due_at) + 86400000).toISOString();
      await env.DB.prepare("INSERT INTO reminders (id, user_id, text, due_at, status, notified, tg_notified, repeat, origin) VALUES (?, ?, ?, ?, 'open', 0, 0, 'daily', 'site')")
        .bind(crypto.randomUUID(), x.user_id, x.text, next).run();
    }
    await env.DB.prepare("UPDATE reminders SET status = 'fired', notified = 0, tg_notified = 0 WHERE id = ?").bind(x.id).run();
  }
  return rows.length;
}

export async function takeDueForUser(env, uid) {
  await ensureReminderSchema(env);
  await fireDue(env);
  const r = await env.DB.prepare(
    "SELECT id, text, due_at FROM reminders WHERE user_id = ? AND status = 'fired' AND notified = 0 ORDER BY due_at ASC LIMIT 20"
  ).bind(uid).all();
  const rows = r.results || [];
  for (const x of rows) {
    await env.DB.prepare("UPDATE reminders SET notified = 1 WHERE id = ?").bind(x.id).run();
  }
  return rows.map((x) => ({ id: x.id, text: x.text, due_at: x.due_at, due_local: cairoLabel(x.due_at) }));
}

export async function takeDueForBot(env, bot) {
  await ensureReminderSchema(env);
  await fireDue(env);
  const r = await env.DB.prepare(
    `SELECT r.id, r.text, r.due_at, b.chat_id FROM reminders r
       JOIN bot_links b ON b.user_id = r.user_id
      WHERE r.status = 'fired' AND r.tg_notified = 0 AND b.bot = ?
      ORDER BY r.due_at ASC LIMIT 20`
  ).bind(String(bot || 'telegram')).all();
  const rows = r.results || [];
  // Do NOT mark on read: the bot marks each reminder only after Telegram accepted the send,
  // otherwise a failed send would lose the reminder for good.
  return rows.map((x) => ({ id: x.id, chat_id: x.chat_id, text: x.text, due_at: x.due_at, due_local: cairoLabel(x.due_at) }));
}

export async function markBotDelivered(env, ids) {
  await ensureReminderSchema(env);
  const list = (Array.isArray(ids) ? ids : []).map((x) => String(x || '')).filter(Boolean).slice(0, 50);
  let n = 0;
  for (const id of list) {
    const r = await env.DB.prepare("UPDATE reminders SET tg_notified = 1 WHERE id = ?").bind(id).run();
    if (r.meta && r.meta.changes) n++;
  }
  return { marked: n };
}
