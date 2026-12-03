// modrek-ai: agent tools. Read tools run inline. Side-effect tools are stored as pending actions
// and only run after the user confirms in the UI. No secret is ever returned or logged.
import { EXTRA_TOOLS } from './providers.js';
import { getAccessToken, listProviders, ensureConnSchema } from './connect.js';

const UA = { 'User-Agent': 'modrek-ai' };

// name -> { provider, effect, desc, params, run(env, uid, args, token), summary(args) }
export const TOOLS = {
  gmail_search: {
    provider: 'google', effect: false,
    desc: 'Search the user Gmail. Returns sender, subject, date, snippet.',
    params: { query: 'Gmail search query string', limit: 'max results, default 5' },
    async run(env, uid, a, t) {
      const q = encodeURIComponent(String(a.query || 'in:inbox'));
      const n = Math.min(Number(a.limit) || 5, 10);
      const l = await gj(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${n}&q=${q}`, t);
      const out = [];
      for (const m of (l.messages || []).slice(0, n)) {
        const d = await gj(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`, t);
        const h = Object.fromEntries((d.payload && d.payload.headers || []).map((x) => [x.name, x.value]));
        out.push({ id: m.id, from: h.From, subject: h.Subject, date: h.Date, snippet: d.snippet });
      }
      return out;
    },
  },
  gmail_send: {
    provider: 'google', effect: true,
    desc: 'Send an email from the user Gmail. Needs confirmation.',
    params: { to: 'recipient email', subject: 'subject', body: 'plain text body' },
    summary: (a) => `إرسال بريد إلى ${a.to} | الموضوع: ${a.subject}\n${String(a.body || '').slice(0, 400)}`,
    async run(env, uid, a, t) {
      const to = String(a.to || '').trim();
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) throw new Error('bad recipient');
      const subj = '=?UTF-8?B?' + btoa(unescape(encodeURIComponent(String(a.subject || '')))) + '?=';
      const raw = `To: ${to}\r\nSubject: ${subj}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${String(a.body || '')}`;
      const b64 = btoa(unescape(encodeURIComponent(raw))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: b64 }),
      });
      if (!r.ok) throw new Error('gmail ' + r.status);
      return { sent: true };
    },
  },
  calendar_list: {
    provider: 'google', effect: false,
    desc: 'List upcoming calendar events.',
    params: { days: 'days ahead, default 7' },
    async run(env, uid, a, t) {
      const days = Math.min(Number(a.days) || 7, 60);
      const now = new Date();
      const max = new Date(now.getTime() + days * 864e5);
      const j = await gj(`https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=15&timeMin=${now.toISOString()}&timeMax=${max.toISOString()}`, t);
      return (j.items || []).map((e) => ({ id: e.id, title: e.summary, start: e.start && (e.start.dateTime || e.start.date), end: e.end && (e.end.dateTime || e.end.date) }));
    },
  },
  calendar_create: {
    provider: 'google', effect: true,
    desc: 'Create a calendar event. Needs confirmation.',
    params: { title: 'title', start: 'ISO datetime with offset', end: 'ISO datetime with offset' },
    summary: (a) => `إنشاء موعد: ${a.title}\nمن ${a.start} إلى ${a.end}`,
    async run(env, uid, a, t) {
      const r = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: String(a.title || ''), start: { dateTime: a.start }, end: { dateTime: a.end } }),
      });
      if (!r.ok) throw new Error('calendar ' + r.status);
      return { created: true };
    },
  },
  drive_search: {
    provider: 'google', effect: false,
    desc: 'Search Google Drive files by name.',
    params: { query: 'text in file name' },
    async run(env, uid, a, t) {
      const q = encodeURIComponent(`name contains '${String(a.query || '').replace(/'/g, "\\'")}' and trashed=false`);
      const j = await gj(`https://www.googleapis.com/drive/v3/files?pageSize=10&fields=files(id,name,mimeType,modifiedTime,webViewLink)&q=${q}`, t);
      return j.files || [];
    },
  },
  github_repos: {
    provider: 'github', effect: false,
    desc: 'List the user GitHub repositories (recent).',
    params: {},
    async run(env, uid, a, t) {
      const j = await gh('https://api.github.com/user/repos?sort=updated&per_page=10', t);
      return j.map((r) => ({ name: r.full_name, private: r.private, updated: r.updated_at, desc: r.description }));
    },
  },
  github_issue_create: {
    provider: 'github', effect: true,
    desc: 'Create a GitHub issue. Needs confirmation.',
    params: { repo: 'owner/name', title: 'title', body: 'body' },
    summary: (a) => `فتح Issue في ${a.repo}: ${a.title}`,
    async run(env, uid, a, t) {
      if (!/^[\w.-]+\/[\w.-]+$/.test(String(a.repo || ''))) throw new Error('bad repo');
      const r = await fetch(`https://api.github.com/repos/${a.repo}/issues`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: String(a.title || ''), body: String(a.body || '') }),
      });
      if (!r.ok) throw new Error('github ' + r.status);
      const j = await r.json();
      return { url: j.html_url };
    },
  },
};

Object.assign(TOOLS, EXTRA_TOOLS);

async function gj(url, t) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + t }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}
async function gh(url, t) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}

export function toolCatalog(providers) {
  const have = new Set(providers.map((p) => p.provider));
  return Object.entries(TOOLS).filter(([, t]) => have.has(t.provider)).map(([name, t]) => ({
    name, effect: t.effect, desc: t.desc, params: t.params,
  }));
}

// Read tool: run now. Effect tool: store pending and return the card marker.
export async function execTool(env, uid, name, args) {
  const t = TOOLS[name];
  if (!t) return { error: 'unknown tool' };
  await ensureConnSchema(env);
  const tok = await getAccessToken(env, uid, t.provider);
  if (!tok) return { error: 'account not connected' };
  if (!t.effect) {
    try { return { result: await t.run(env, uid, args || {}, tok) }; } catch (e) { return { error: String((e && e.message) || e) }; }
  }
  const id = crypto.randomUUID();
  const summary = t.summary(args || {});
  await env.DB.prepare('INSERT INTO pending_actions (id, user_id, provider, tool, args_json, summary) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, uid, t.provider, name, JSON.stringify(args || {}), summary).run();
  return { pending: { id, summary } };
}

export async function handleActionDecision(request, env, origin, deps, id, confirm) {
  const a = await deps.requireAuth(request, env, origin);
  if (a.error) return a.error;
  await ensureConnSchema(env);
  const row = await env.DB.prepare('SELECT * FROM pending_actions WHERE id = ? AND user_id = ?').bind(id, a.user.id).first();
  if (!row || row.status !== 'pending') return deps.jsonError(404, 'الإجراء غير موجود أو تم تنفيذه', origin, 'invalid_request_error');
  if (!confirm) {
    await env.DB.prepare("UPDATE pending_actions SET status='canceled' WHERE id = ?").bind(id).run();
    return deps.jsonOk({ status: 'canceled' }, origin);
  }
  // claim atomically so a double click cannot run it twice
  const c = await env.DB.prepare("UPDATE pending_actions SET status='running' WHERE id = ? AND status='pending'").bind(id).run();
  if (!c.meta || !c.meta.changes) return deps.jsonError(409, 'قيد التنفيذ', origin, 'invalid_request_error');
  const t = TOOLS[row.tool];
  try {
    const tok = await getAccessToken(env, a.user.id, row.provider);
    if (!tok) throw new Error('account not connected');
    const res = await t.run(env, a.user.id, JSON.parse(row.args_json), tok);
    await env.DB.prepare("UPDATE pending_actions SET status='done', result_text=? WHERE id = ?").bind(JSON.stringify(res).slice(0, 500), id).run();
    return deps.jsonOk({ status: 'done', result: res }, origin);
  } catch (e) {
    await env.DB.prepare("UPDATE pending_actions SET status='failed', result_text=? WHERE id = ?").bind(String((e && e.message) || e).slice(0, 200), id).run();
    return deps.jsonOk({ status: 'failed' }, origin);
  }
}

export { listProviders };
