// modrek-ai: watches. He says "قولي لما الحاجة دي تتغير" and the cron checks it, quietly, inside the
// free tier: at most a handful of checks per tick, a floor on how often one watch may run, and a
// per-site floor so a page he watches is never hammered. Alerts land in the Telegram chat.

import { laptopStatus, startJob, jobResult } from './laptop.js';
import { getAccessToken } from './connect.js';

const MIN_INTERVAL_MIN = 15;
// Mail is checked on his own connected mailbox, so it never runs faster than hourly.
const MAIL_MIN_INTERVAL_MIN = 60;
const PER_SITE_MIN_MIN = 10;
const CHECKS_PER_TICK = 4;

let _schema = false;

export async function ensureWatchSchema(env) {
  if (_schema) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS watches (
      id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL,
      chat_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      target TEXT NOT NULL,
      rule TEXT NOT NULL DEFAULT '',
      label TEXT NOT NULL DEFAULT '',
      interval_min INTEGER NOT NULL DEFAULT 30,
      next_at TEXT NOT NULL,
      last_check TEXT,
      last_value TEXT,
      last_note TEXT,
      state TEXT NOT NULL DEFAULT 'active',
      fails INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS watch_events (
      id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL,
      chat_id TEXT NOT NULL,
      watch_id TEXT NOT NULL,
      text TEXT NOT NULL,
      sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  try { await env.DB.prepare('ALTER TABLE watch_events ADD COLUMN claimed_at INTEGER').run(); } catch (e) { /* already there */ }
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_watches_due ON watches(state, next_at)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_watch_events_chat ON watch_events(chat_id, sent)').run();
  _schema = true;
}

export function describeWatch(w) {
  const k = String(w.kind || '');
  const target = String(w.target || '');
  if (k === 'page') return 'صفحة: ' + target + (w.rule && w.rule !== 'hash' ? ' (' + w.rule + ')' : '');
  if (k === 'price') return 'سعر: ' + target + (w.rule ? ' (' + w.rule + ')' : '');
  if (k === 'file') return 'ملف على اللابتوب: ' + target;
  if (k === 'mail') return w.label || 'إيميل جديد';
  return target;
}

function clampInterval(n, fallback) {
  const v = Number(n);
  if (!v || v < MIN_INTERVAL_MIN) return fallback;
  return Math.min(v, 24 * 60);
}

function nextAt(minutes) {
  return new Date(Date.now() + minutes * 60000).toISOString();
}

export async function addWatch(env, personId, chatId, kind, target, rule, label, intervalMin) {
  await ensureWatchSchema(env);
  const k = String(kind || '').toLowerCase();
  const t = String(target || '').trim();
  if (!t) throw new Error('target required');
  if (!['page', 'price', 'file', 'mail'].includes(k)) throw new Error('unknown watch kind');
  const def = k === 'mail' ? 60 : (k === 'file' ? 60 : (k === 'price' ? 60 : 30));
  const iv = k === 'mail' ? Math.max(MAIL_MIN_INTERVAL_MIN, clampInterval(intervalMin, def)) : clampInterval(intervalMin, def);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO watches (id, person_id, chat_id, kind, target, rule, label, interval_min, next_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, String(personId), String(chatId), k, t.slice(0, 900), String(rule || '').slice(0, 200), String(label || '').slice(0, 120), iv, nextAt(1)).run();
  return { id, kind: k, target: t, interval_min: iv };
}

export async function listWatches(env, chatId) {
  await ensureWatchSchema(env);
  const r = await env.DB.prepare("SELECT * FROM watches WHERE chat_id = ? AND state = 'active' ORDER BY created_at DESC LIMIT 20").bind(String(chatId)).all();
  return (r && r.results) || [];
}

export async function removeWatch(env, chatId, which) {
  await ensureWatchSchema(env);
  const w = String(which || '').trim();
  if (!w) return { removed: 0 };
  let r;
  if (/^[0-9a-f-]{8,}$/i.test(w)) {
    r = await env.DB.prepare("UPDATE watches SET state = 'off' WHERE chat_id = ? AND id LIKE ?").bind(String(chatId), w + '%').run();
  } else {
    const n = Number(w);
    const list = await listWatches(env, chatId);
    const pick = list[n - 1];
    if (!pick) return { removed: 0 };
    r = await env.DB.prepare("UPDATE watches SET state = 'off' WHERE id = ?").bind(pick.id).run();
  }
  return { removed: (r && r.meta && r.meta.changes) || 0 };
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

async function sha(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function fetchPage(url) {
  const r = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; ModrekWatch/1.0)', accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
    cf: { cacheTtl: 0 },
  });
  if (!r.ok) throw new Error('http ' + r.status);
  const raw = (await r.text()).slice(0, 300000);
  return { raw, text: stripHtml(raw) };
}

function firstPrice(text) {
  const t = String(text || '');
  const m = t.match(/(?:[$€£]|USD|EUR|EGP|SAR|AED|ج\.م|جنيه|ريال|درهم)\s*([0-9][0-9.,]*)/i)
    || t.match(/([0-9][0-9.,]*)\s*(?:[$€£]|USD|EUR|EGP|SAR|AED|ج\.م|جنيه|ريال|درهم)/i);
  if (!m) return null;
  const n = Number(String(m[1]).replace(/,/g, ''));
  return isFinite(n) && n > 0 ? n : null;
}

// Gmail search string for a mail rule. Only headers are ever asked for, and only for new hits.
function mailQuery(rule) {
  const r = String(rule || 'any');
  const days = 'newer_than:2d';
  if (r.startsWith('from:')) return 'from:' + r.slice(5).trim() + ' ' + days;
  if (r.startsWith('subject:')) return 'subject:("' + r.slice(8).trim() + '") ' + days;
  if (r.startsWith('contains:')) return '"' + r.slice(9).trim() + '" ' + days;
  return days;
}

async function gmailGet(token, url) {
  const r = await fetch(url, {
    headers: { authorization: 'Bearer ' + token, accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error('http ' + r.status);
  return await r.json();
}

// Read-only: list matching messages, then headers of the new ones. Nothing is marked, moved or deleted.
async function runMailCheck(env, w) {
  const tok = await getAccessToken(env, String(w.person_id), 'google');
  if (!tok) return { skip: true, note: 'محتاج تربط جوجل من الموقع' };
  const base = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
  const list = await gmailGet(tok, base + '?maxResults=6&q=' + encodeURIComponent(mailQuery(w.rule)));
  const ids = ((list && list.messages) || []).map((m) => String(m.id));
  const prev = String(w.last_value || '').split(',').map((x) => x.trim()).filter(Boolean);
  const fresh = ids.filter((id) => !prev.includes(id));
  const keep = ids.concat(prev).slice(0, 60).join(',');
  if (!fresh.length) return { changed: false, value: keep, note: ids.length ? 'مفيش جديد (' + ids.length + ' مطابق)' : 'مفيش جديد' };
  const d = await gmailGet(tok, base + '/' + encodeURIComponent(fresh[0]) + '?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date');
  const hs = ((d && d.payload && d.payload.headers) || []);
  const hdr = (n) => { const x = hs.find((y) => String(y.name || '').toLowerCase() === n); return x ? String(x.value || '') : ''; };
  const from = hdr('from').replace(/<[^>]*>/g, '').replace(/["]/g, '').trim().slice(0, 80) || 'حد';
  const subj = (hdr('subject') || '(بدون موضوع)').slice(0, 120);
  const note = 'من: ' + from + '\nالموضوع: ' + subj + (fresh.length > 1 ? '\nوفي ' + (fresh.length - 1) + ' كمان' : '');
  return { changed: true, value: keep, note };
}

// One check. Returns { changed, value, note } or throws; the caller stores the outcome.
async function runCheck(env, w) {
  const kind = String(w.kind);
  const rule = String(w.rule || '');
  if (kind === 'page') {
    const { text } = await fetchPage(w.target);
    if (rule.startsWith('contains:')) {
      const needle = rule.slice('contains:'.length);
      const has = text.toLowerCase().includes(needle.toLowerCase());
      const before = w.last_value === 'yes';
      return { changed: has && !before, value: has ? 'yes' : 'no', note: has ? 'ظهر "' + needle + '"' : 'لسه مش موجود' };
    }
    if (rule.startsWith('absent:')) {
      const needle = rule.slice('absent:'.length);
      const has = text.toLowerCase().includes(needle.toLowerCase());
      const before = w.last_value === 'no';
      return { changed: !has && !before, value: has ? 'yes' : 'no', note: has ? 'لسه موجود' : 'اتشال' };
    }
    const h = await sha(text);
    const changed = !!w.last_value && w.last_value !== h;
    return { changed, value: h, note: changed ? 'الصفحة اتغيرت' : 'زي ما هي' };
  }
  if (kind === 'price') {
    const { text } = await fetchPage(w.target);
    let num = null;
    if (rule.startsWith('re:')) {
      try {
        const m = text.match(new RegExp(rule.slice(3), 'i'));
        if (m) num = Number(String(m[1] || m[0]).replace(/[^0-9.]/g, ''));
      } catch (e) { num = null; }
    }
    if (num === null || !isFinite(num)) num = firstPrice(text);
    if (num === null || !isFinite(num)) throw new Error('no price found');
    const prev = w.last_value ? Number(w.last_value) : null;
    let changed = prev !== null && num !== prev;
    let note = prev === null ? 'أول قراءة: ' + num : (changed ? 'من ' + prev + ' لـ ' + num : 'زي ما هو: ' + num);
    if (rule.startsWith('below:')) {
      const lim = Number(rule.slice(6));
      if (isFinite(lim) && num < lim && (prev === null || prev >= lim)) { changed = true; note = 'نزل تحت ' + lim + ' وبقى ' + num; }
    }
    return { changed, value: String(num), note };
  }
  if (kind === 'file') {
    const st = await laptopStatus(env);
    if (!st.ok || !st.online) return { skip: true, note: 'اللابتوب مش متصل' };
    const p = String(w.target).replace(/'/g, "''");
    const cmd = rule === 'exists'
      ? "if (Test-Path -LiteralPath '" + p + "') { 'exists' } else { 'missing' }"
      : "if (Test-Path -LiteralPath '" + p + "') { (Get-FileHash -Algorithm SHA256 -LiteralPath '" + p + "').Hash } else { 'missing' }";
    const job = await startJob(env, String(w.chat_id), String(w.person_id), cmd, 'read', String(w.person_id));
    let res = null;
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      if (!job.relay_id) {
        const st2 = await laptopStatus(env);
        if (!st2.online) break;
        continue;
      }
      res = await jobResult(env, job.relay_id);
      if (res.done) break;
      res = null;
    }
    if (!res) return { skip: true, note: 'مستني اللابتوب' };
    const val = String(res.output || '').trim().split('\n')[0].trim();
    if (!val) return { skip: true, note: 'مفيش نتيجة' };
    const prev = String(w.last_value || '');
    if (rule === 'exists') {
      const changed = prev !== val;
      return { changed, value: val, note: val === 'exists' ? 'الملف موجود' : 'الملف مش موجود' };
    }
    const changed = !!prev && prev !== val;
    return { changed, value: val, note: changed ? 'الملف اتغير' : (val === 'missing' ? 'الملف مش موجود' : 'زي ما هو') };
  }
  if (kind === 'mail') return await runMailCheck(env, w);
  throw new Error('unknown kind');
}

async function emit(env, w, text) {
  // Two ticks, or a tick and a manual check, can reach the same conclusion a second apart. The same
  // announcement for the same watch inside ten minutes is the same news, so it is not sent again.
  const last = await env.DB.prepare('SELECT text, created_at FROM watch_events WHERE watch_id = ? ORDER BY created_at DESC LIMIT 1').bind(String(w.id)).first();
  if (last && String(last.text || '') === String(text)) {
    const at = Date.parse(String(last.created_at || '').replace(' ', 'T') + 'Z');
    if (isFinite(at) && Date.now() - at < 10 * 60000) return;
  }
  await env.DB.prepare('INSERT INTO watch_events (id, person_id, chat_id, watch_id, text) VALUES (?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), String(w.person_id), String(w.chat_id), String(w.id), String(text).slice(0, 1200)).run();
}

function siteKey(url) {
  try { return new URL(url).host.toLowerCase(); } catch (e) { return ''; }
}

// The cron body: a few due checks per tick, never more, and a site floor so nothing is hammered.
export async function evaluateDue(env, limit) {
  await ensureWatchSchema(env);
  const cap = Number(limit) || CHECKS_PER_TICK;
  const now = new Date().toISOString();
  const r = await env.DB.prepare("SELECT * FROM watches WHERE state = 'active' AND next_at <= ? ORDER BY next_at ASC LIMIT ?")
    .bind(now, cap).all();
  const rows = (r && r.results) || [];
  const seenSite = {};
  const done = [];
  for (const w of rows) {
    const site = w.kind === 'file' ? 'laptop' : (w.kind === 'mail' ? 'mailbox' : siteKey(w.target));
    const lastAt = seenSite[site] || (w.last_check ? Date.parse(w.last_check) : 0);
    if (seenSite[site] && Date.now() - lastAt < PER_SITE_MIN_MIN * 60000) {
      await env.DB.prepare('UPDATE watches SET next_at = ? WHERE id = ?').bind(nextAt(5), w.id).run();
      continue;
    }
    seenSite[site] = Date.now();
    // Claim this watch for this tick. If another tick already moved next_at, leave it alone.
    const claim = await env.DB.prepare('UPDATE watches SET next_at = ? WHERE id = ? AND next_at = ?').bind(nextAt(2), w.id, w.next_at).run();
    if (!(claim && claim.meta && claim.meta.changes)) continue;
    const iv = clampInterval(w.interval_min, 30);
    try {
      const out = await runCheck(env, w);
      if (out && out.skip) {
        await env.DB.prepare('UPDATE watches SET last_check = ?, last_note = ?, next_at = ? WHERE id = ?')
          .bind(now, String(out.note || '').slice(0, 200), nextAt(iv), w.id).run();
        continue;
      }
      const note = String((out && out.note) || '').slice(0, 300);
      await env.DB.prepare('UPDATE watches SET last_check = ?, last_value = ?, last_note = ?, fails = 0, next_at = ? WHERE id = ?')
        .bind(now, String((out && out.value) || '').slice(0, 400), note, nextAt(iv), w.id).run();
      if (out && out.changed) {
        const head = w.label ? w.label : describeWatch(w);
        await emit(env, w, '🔔 ' + head + '\n' + note + (w.kind === 'page' || w.kind === 'price' ? '\n' + w.target : ''));
      }
      done.push({ id: w.id, changed: !!(out && out.changed) });
    } catch (e) {
      const fails = Number(w.fails || 0) + 1;
      const back = Math.min(iv * Math.pow(2, Math.min(fails, 3)), 24 * 60);
      // Nothing technical reaches him: the note he sees says what happened, not what threw.
      const why = /http 4|http 5/i.test(String(e && e.message)) ? 'الموقع رفض الطلب'
        : /no price/i.test(String(e && e.message)) ? 'مفيش سعر واضح في الصفحة'
        : 'مقدرتش أفحص دلوقتي';
      await env.DB.prepare('UPDATE watches SET fails = ?, last_check = ?, last_note = ?, next_at = ? WHERE id = ?')
        .bind(fails, now, why, nextAt(back), w.id).run();
      if (fails === 4) {
        await emit(env, w, '⚠️ وقفت مراقبة ' + (w.label || describeWatch(w)) + ' بعد ٤ محاولات فاشلة. قوللي لو عايزني أجرب تاني.');
      }
      done.push({ id: w.id, error: true });
    }
  }
  return done;
}

export async function checkNow(env, chatId, which) {
  await ensureWatchSchema(env);
  const list = await listWatches(env, chatId);
  let w = null;
  if (which) {
    const n = Number(which);
    w = list[n - 1] || list.find((x) => String(x.id).startsWith(String(which)));
  }
  const targets = w ? [w] : list.slice(0, 3);
  const out = [];
  for (const x of targets) {
    try {
      const r = await runCheck(env, x);
      if (r && r.skip) { out.push({ id: x.id, note: r.note }); continue; }
      await env.DB.prepare('UPDATE watches SET last_check = ?, last_value = ?, last_note = ?, next_at = ? WHERE id = ?')
        .bind(new Date().toISOString(), String((r && r.value) || '').slice(0, 400), String((r && r.note) || '').slice(0, 300), nextAt(clampInterval(x.interval_min, 30)), x.id).run();
      out.push({ id: x.id, label: x.label || describeWatch(x), note: (r && r.note) || '', changed: !!(r && r.changed) });
    } catch (e) {
      out.push({ id: x.id, label: x.label || describeWatch(x), error: String((e && e.message) || e).slice(0, 160) });
    }
  }
  return out;
}

export async function takeAlerts(env, chatId) {
  await ensureWatchSchema(env);
  // Claiming is one statement, so a cron tick and any other caller cannot both take the same alert:
  // whoever updates the row first owns it, the other sees nothing. A claim that is never acked (the
  // send failed) goes stale after two minutes and the alert can be tried again.
  const stale = Date.now() - 2 * 60000;
  const r = await env.DB.prepare(
    'UPDATE watch_events SET claimed_at = ? WHERE chat_id = ? AND sent = 0 AND (claimed_at IS NULL OR claimed_at < ?) RETURNING id, text, created_at'
  ).bind(Date.now(), String(chatId), stale).all();
  return (r && r.results) || [];
}

export async function ackAlerts(env, chatId, ids) {
  await ensureWatchSchema(env);
  let n = 0;
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, 20)) {
    const r = await env.DB.prepare('UPDATE watch_events SET sent = 1, claimed_at = NULL WHERE id = ? AND chat_id = ?').bind(String(id), String(chatId)).run();
    if (r && r.meta && r.meta.changes) n++;
  }
  return { acked: n };
}

// Website and Telegram use the same rows and alert sweep; there is no second sender.
function websiteWatch(w) {
  const rule = String(w.rule || '');
  let kind = w.kind;
  let value = rule;
  if (kind === 'page') {
    kind = /^(contains|absent):/.test(rule) ? 'url_contains' : 'url_changed';
    value = rule.startsWith('absent:') ? '!' + rule.slice(7) : rule.startsWith('contains:') ? rule.slice(9) : '';
  } else if (kind === 'price') { kind = 'price_below'; value = rule.replace(/^below:/, ''); }
  else if (kind === 'mail') kind = 'gmail_new';
  return { ...w, kind, rule: value, state: w.state === 'active' ? 'on' : w.state };
}

export async function websiteWatchList(env, owner) {
  await ensureWatchSchema(env);
  const r = await env.DB.prepare('SELECT id, kind, target, rule, label, interval_min, next_at, last_check, last_note, state, fails FROM watches WHERE person_id = ? ORDER BY created_at DESC LIMIT 50').bind(owner).all();
  return (r.results || []).map(websiteWatch);
}

export async function websiteWatchCreate(env, owner, chat, b) {
  const target = String(b.target || '').trim();
  const rule = String(b.rule || '').trim();
  let kind, encoded, dest = target;
  if (b.kind === 'gmail_new') {
    if (!rule || !/^(from|subject|contains):\S/i.test(rule)) throw new Error('invalid rule');
    kind = 'mail'; encoded = rule; dest = 'mail';
  } else {
    const url = new URL(target);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('invalid url');
    if (url.username || url.password) throw new Error('invalid url');
    if (b.kind === 'url_changed') { kind = 'page'; encoded = 'hash'; }
    else if (b.kind === 'url_contains' && rule.replace(/^!/, '').trim()) { kind = 'page'; encoded = rule.startsWith('!') ? 'absent:' + rule.slice(1).trim() : 'contains:' + rule; }
    else if (b.kind === 'price_below' && Number(rule) > 0 && Number.isFinite(Number(rule))) { kind = 'price'; encoded = 'below:' + Number(rule); }
    else throw new Error('invalid rule');
  }
  const w = await addWatch(env, owner, chat, kind, dest, encoded, b.label, b.interval_min);
  return websiteWatch({ ...w, rule: encoded, state: 'active' });
}

export async function websiteWatchChange(env, owner, b, remove) {
  await ensureWatchSchema(env);
  const id = String(b.id || '');
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('invalid watch');
  if (remove) {
    const r = await env.DB.prepare('DELETE FROM watches WHERE id = ? AND person_id = ?').bind(id, owner).run();
    return { deleted: r.meta?.changes === 1 };
  }
  if (b.state !== 'on' && b.state !== 'off') throw new Error('invalid state');
  const r = await env.DB.prepare('UPDATE watches SET state = ?, fails = 0, next_at = ? WHERE id = ? AND person_id = ?').bind(b.state === 'on' ? 'active' : 'off', nextAt(1), id, owner).run();
  return { ok: r.meta?.changes === 1, state: b.state };
}
