// modrek-ai: laptop jobs. The relay (a Worker on the owner's own account) holds the queue and the
// Windows connector polls out; nothing listens inbound on the laptop. This module is the engine side:
// it keeps the job record in D1, enqueues to the relay, follows the result, and never lets a command
// run later than the person agreed to.
//
// TTL is the pickup deadline, enforced by the relay itself: a job nobody picked up is marked expired
// and never runs. Reads get 12 hours because a late answer is still the answer; anything that changes
// the machine gets 15 minutes, so it cannot fire hours later behind his back.

import { signBotBody } from './bot.js';

const RELAY_DEFAULT = 'https://laptop-relay.shenoudaemadofficialpage.workers.dev';
const READ_TTL_SEC = 12 * 60 * 60;
const WRITE_TTL_SEC = 15 * 60;
const LIVE_WINDOW_SEC = 60;

let _lapSchema = false;

export async function ensureLaptopSchema(env) {
  if (_lapSchema) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS laptop_jobs (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL,
      person_id TEXT NOT NULL,
      cmd TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'read',
      relay_id TEXT,
      state TEXT NOT NULL DEFAULT 'queued',
      output TEXT,
      exit_code INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      delivered INTEGER NOT NULL DEFAULT 0
    )`
  ).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_laptop_chat ON laptop_jobs(chat_id, delivered)').run();
  _lapSchema = true;
}

function base(env) {
  return String(env.RELAY_URL || RELAY_DEFAULT).replace(/\/$/, '');
}

// Only three relay calls exist here on purpose: enqueue, job, status. Enrollment, revoke and anything
// else that changes the relay stay out of reach of a chat message.
// The relay key lives on the bot worker, not here: this worker asks the bot for the call through a
// service binding, and the bot answers only for the three paths it is allowed to forward.
async function ctl(env, path, init) {
  const key = String(env.RELAY_KEY || '');
  // The relay sits on the same zone, where a plain fetch from here is refused at the edge (1042), so
  // the bot binding is the route whenever it exists. A key here does not change that.
  if (env.BOT && typeof env.BOT.fetch === 'function' && env.BOT_SECRET) {
      const raw = JSON.stringify({ path, method: (init && init.method) || 'GET', body: init && init.body ? JSON.parse(init.body) : null });
      const sig = await signBotBody(env, raw);
      const r = await env.BOT.fetch('https://modrek-telegram/relay/ctl', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-mz-bot': sig },
        body: raw,
      });
      const text = await r.text();
      let body = null;
      try { body = JSON.parse(text); } catch (e) { body = { raw: text.slice(0, 200) }; }
      if (!r.ok) {
        const e = new Error('relay ' + r.status + ' ' + String((body && body.error) || ''));
        e.status = r.status;
        e.body = body;
        throw e;
      }
    return body || {};
  }
  if (!key) {
    const e = new Error('relay-not-configured');
    e.code = 'nokey';
    throw e;
  }
  const r = await fetch(base(env) + path, {
    ...(init || {}),
    headers: { Authorization: 'Bearer ' + key, 'content-type': 'application/json', ...((init && init.headers) || {}) },
  });
  const text = await r.text();
  let body = null;
  try { body = JSON.parse(text); } catch (e) { body = { raw: text.slice(0, 300) }; }
  if (!r.ok) {
    const e = new Error('relay ' + r.status + ' ' + String((body && body.error) || ''));
    e.status = r.status;
    e.body = body;
    throw e;
  }
  return body || {};
}

function lastSeenMs(v) {
  if (typeof v === 'number') return v > 1e12 ? v : v * 1000;
  const t = Date.parse(String(v || ''));
  return isFinite(t) ? t : 0;
}

export async function laptopStatus(env) {
  try {
    // The relay moved its status to /v1/status; the scoped key is refused on /v1/ctl/status.
    const s = await ctl(env, '/v1/status');
    const devices = Array.isArray(s.devices) ? s.devices : [];
    let best = 0;
    let host = null;
    for (const d of devices) {
      const ms = lastSeenMs(d.last_seen);
      if (ms >= best) { best = ms; host = d.host || d.device_id || null; }
    }
    const ageSec = best ? Math.max(0, Math.round((Date.now() - best) / 1000)) : null;
    return {
      ok: true,
      online: ageSec !== null && ageSec <= LIVE_WINDOW_SEC,
      age_sec: ageSec,
      device: host,
      devices: devices.length,
      pending: Number(s.pending_count || 0) || 0,
    };
  } catch (e) {
    const code = e && e.code === 'nokey' ? 'nokey' : (e && e.status === 401 ? 'auth' : 'unreachable');
    return { ok: false, online: false, error: code, detail: String((e && e.message) || e).slice(0, 160) };
  }
}

// Anything that opens a window has to start in his own desktop session. A plain job would run it in
// the connector's session, where he cannot see it, so a window-opening command is only ever enqueued
// as interactive, and a device that does not support that is told to update instead of falling back.
const GUI_LAUNCH = /(start-process|\bsaps\b|invoke-item|(^|[;&|]\s*)start\s|(^|[;&|]\s*)ii\s)/i;
const GUI_APPS = /\b(notepad|calc|mspaint|explorer|chrome|msedge|firefox|winword|excel|powerpnt|outlook|spotify|vlc|paint)\b/i;
export function opensWindow(cmd) {
  const c = String(cmd || '');
  if (/(-nonewwindow|-windowstyle\s+hidden)/i.test(c)) return false;
  return GUI_LAUNCH.test(c) || GUI_APPS.test(c);
}

async function enqueue(env, cmd, requester, ttl, interactive) {
  return await ctl(env, '/v1/ctl/enqueue', {
    method: 'POST',
    body: JSON.stringify({ requester: String(requester || ''), cmd: String(cmd), ttl: Number(ttl) || WRITE_TTL_SEC, interactive: !!interactive }),
  });
}

export async function jobResult(env, relayId) {
  try {
    const j = await ctl(env, '/v1/ctl/job?id=' + encodeURIComponent(String(relayId)));
    const status = String(j.status || 'queued');
    const chunks = Array.isArray(j.chunks) ? j.chunks : [];
    return {
      status,
      done: status === 'done',
      dead: status === 'expired' || status === 'stalled',
      output: chunks.join('\n'),
      exit: typeof j.exit === 'number' ? j.exit : null,
      ms: Number(j.ms || 0) || null,
      truncated: !!j.truncated,
    };
  } catch (e) {
    return { status: 'unknown', done: false, dead: false, output: '', exit: null, error: String((e && e.message) || e).slice(0, 120) };
  }
}

export async function createConfirmation(env, chatId, personId, cmd, kind) {
  await ensureLaptopSchema(env);
  const c = String(cmd || '').trim().slice(0, 3900);
  if (!c) throw new Error('empty command');
  const id = crypto.randomUUID();
  const expires = new Date(Date.now() + 30 * 60000).toISOString();
  await env.DB.prepare(
    "INSERT INTO laptop_jobs (id, chat_id, person_id, cmd, kind, relay_id, state, expires_at) VALUES (?, ?, ?, ?, ?, NULL, 'awaiting', ?)"
  ).bind(id, String(chatId), String(personId), c, kind === 'read' ? 'read' : 'write', expires).run();
  return { id, cmd: c, expires_at: expires };
}

export async function approveJob(env, chatId, personId, id, yes, requester) {
  await ensureLaptopSchema(env);
  const row = await env.DB.prepare("SELECT * FROM laptop_jobs WHERE id = ? AND chat_id = ? AND state = 'awaiting'").bind(String(id), String(chatId)).first();
  if (!row) return { ok: false, error: 'no_pending' };
  if (Date.parse(row.expires_at) < Date.now()) {
    await env.DB.prepare("UPDATE laptop_jobs SET state = 'canceled', delivered = 1 WHERE id = ?").bind(row.id).run();
    return { ok: false, error: 'expired' };
  }
  if (!yes) {
    await env.DB.prepare("UPDATE laptop_jobs SET state = 'canceled', delivered = 1 WHERE id = ?").bind(row.id).run();
    return { ok: true, canceled: true };
  }
  await env.DB.prepare("DELETE FROM laptop_jobs WHERE id = ?").bind(row.id).run();
  const job = await startJob(env, chatId, personId, row.cmd, row.kind, requester);
  return { ok: true, job };
}

export async function startJob(env, chatId, personId, cmd, kind, requester) {
  await ensureLaptopSchema(env);
  const c = String(cmd || '').trim().slice(0, 3900);
  if (!c) throw new Error('empty command');
  const k = kind === 'write' ? 'write' : 'read';
  const ttl = k === 'write' ? WRITE_TTL_SEC : READ_TTL_SEC;
  const id = crypto.randomUUID();
  const expires = new Date(Date.now() + ttl * 1000).toISOString();
  const interactive = k === 'write' && opensWindow(c);
  let relayId = null;
  let state = 'queued';
  let reason = '';
  try {
    const r = await enqueue(env, c, requester, ttl, interactive);
    relayId = String(r.job_id || r.id || '');
    state = 'queued';
  } catch (e) {
    const st = (e && e.status) || 0;
    if (st === 409) {
      const why = String((e.body && (e.body.error || e.body.code || e.body.message)) || '');
      if (/interactive/i.test(why)) { state = 'rejected'; reason = 'interactive_unsupported'; }
      else { state = 'no-device'; reason = 'no_device'; }
    }
    else if (st === 429) { state = 'rejected'; reason = 'queue_full'; }
    else if (st === 401) { state = 'rejected'; reason = 'auth'; }
    else if (e && e.code === 'nokey') { state = 'rejected'; reason = 'not_configured'; }
    else { state = 'rejected'; reason = 'relay_unreachable'; }
  }
  await env.DB.prepare(
    'INSERT INTO laptop_jobs (id, chat_id, person_id, cmd, kind, relay_id, state, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, String(chatId), String(personId), c, k, relayId, state, expires).run();
  return { id, relay_id: relayId, state, kind: k, ttl, expires_at: expires, reason, interactive };
}

// One pass over this chat's open jobs: read what the relay has, close what is finished or dead.
export async function advanceJobs(env, chatId) {
  await ensureLaptopSchema(env);
  const r = await env.DB.prepare(
    "SELECT * FROM laptop_jobs WHERE chat_id = ? AND delivered = 0 AND state IN ('queued','running') ORDER BY created_at ASC LIMIT 10"
  ).bind(String(chatId)).all();
  const rows = (r && r.results) || [];
  const out = [];
  for (const row of rows) {
    const res = row.relay_id ? await jobResult(env, row.relay_id) : null;
    if (res && res.done) {
      const text = String(res.output || '').slice(0, 6000) || '(no output)';
      await env.DB.prepare('UPDATE laptop_jobs SET state = ?, output = ?, exit_code = ?, delivered = 1 WHERE id = ?')
        .bind('done', text, res.exit === null ? -1 : res.exit, row.id).run();
      out.push({ id: row.id, cmd: row.cmd, kind: row.kind, state: 'done', output: text, exit: res.exit, ms: res.ms, truncated: res.truncated, refused: res.exit === 90 });
      continue;
    }
    if (res && res.dead) {
      await env.DB.prepare('UPDATE laptop_jobs SET state = ?, delivered = 1 WHERE id = ?').bind('expired', row.id).run();
      out.push({ id: row.id, cmd: row.cmd, kind: row.kind, state: 'expired', kindLabel: row.kind, output: '', exit: null });
      continue;
    }
    out.push({ id: row.id, cmd: row.cmd, kind: row.kind, state: (res && res.status) || row.state, pending: true, expires_at: row.expires_at });
  }
  return { jobs: out };
}

export async function recentJobs(env, chatId, limit) {
  await ensureLaptopSchema(env);
  const r = await env.DB.prepare(
    'SELECT id, cmd, kind, state, exit_code, created_at FROM laptop_jobs WHERE chat_id = ? ORDER BY created_at DESC LIMIT ?'
  ).bind(String(chatId), Number(limit) || 8).all();
  return (r && r.results) || [];
}
