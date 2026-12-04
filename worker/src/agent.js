// modrek-ai: agent tools. Read tools run inline. Side-effect tools are stored as pending actions
// and only run after the user confirms in the UI. No secret is ever returned or logged.
import { EXTRA_TOOLS } from './providers.js';
import { MORE_TOOLS } from './tools2.js';
import { getAccessToken, listProviders, ensureConnSchema, markReauth } from './connect.js';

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
  // ── full CRUD: Gmail (needs gmail.modify) ──
  gmail_archive: {
    provider: 'google', effect: true,
    desc: 'Move an email out of the inbox (archive). Needs confirmation.',
    params: { message_id: 'Gmail message id from gmail_search' },
    summary: (a) => `أرشفة رسالة (خروج من الوارد): ${a.message_id}`,
    async run(env, uid, a, t) {
      const id = String(a.message_id || '').trim();
      if (!/^[\w-]+$/.test(id)) throw new Error('bad message id');
      const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/modify`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
        body: JSON.stringify({ removeLabelIds: ['INBOX'] }),
      });
      if (!r.ok) throw new Error('gmail ' + r.status);
      return { archived: id };
    },
  },
  gmail_trash: {
    provider: 'google', effect: true,
    desc: 'Move an email to the trash. Needs confirmation.',
    params: { message_id: 'Gmail message id' },
    summary: (a) => `نقل رسالة إلى المهملات: ${a.message_id}`,
    async run(env, uid, a, t) {
      const id = String(a.message_id || '').trim();
      if (!/^[\w-]+$/.test(id)) throw new Error('bad message id');
      const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/trash`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + t },
      });
      if (!r.ok) throw new Error('gmail ' + r.status);
      return { trashed: id };
    },
  },
  gmail_label: {
    provider: 'google', effect: true,
    desc: 'Add or remove Gmail labels on a message. Needs confirmation.',
    params: { message_id: 'Gmail message id', add: 'array of label ids to add', remove: 'array of label ids to remove' },
    summary: (a) => `تعديل تصنيفات رسالة ${a.message_id} — إضافة: ${(a.add || []).join(',') || 'لا شيء'} / إزالة: ${(a.remove || []).join(',') || 'لا شيء'}`,
    async run(env, uid, a, t) {
      const id = String(a.message_id || '').trim();
      if (!/^[\w-]+$/.test(id)) throw new Error('bad message id');
      const arr = (v) => (Array.isArray(v) ? v : []).map((x) => String(x)).filter(Boolean).slice(0, 20);
      const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/modify`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
        body: JSON.stringify({ addLabelIds: arr(a.add), removeLabelIds: arr(a.remove) }),
      });
      if (!r.ok) throw new Error('gmail ' + r.status);
      return { labeled: id };
    },
  },

  // ── full CRUD: Drive (needs full drive scope) ──
  drive_create_folder: {
    provider: 'google', effect: true,
    desc: 'Create a folder in Google Drive. Needs confirmation.',
    params: { name: 'folder name', parent: 'optional parent folder id' },
    summary: (a) => `إنشاء مجلد في درايف: ${a.name}${a.parent ? ' داخل ' + a.parent : ''}`,
    async run(env, uid, a, t) {
      const body = { name: String(a.name || 'مجلد جديد'), mimeType: 'application/vnd.google-apps.folder' };
      if (a.parent) body.parents = [String(a.parent)];
      const r = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error('drive ' + r.status);
      return await r.json();
    },
  },
  drive_upload_text: {
    provider: 'google', effect: true,
    desc: 'Create a text file in Google Drive. Needs confirmation.',
    params: { name: 'file name', content: 'file text', parent: 'optional parent folder id', mimeType: 'optional, default text/plain' },
    summary: (a) => `إنشاء ملف في درايف: ${a.name} (${String(a.content || '').length} حرف)`,
    async run(env, uid, a, t) {
      const meta = { name: String(a.name || 'ملف.txt'), mimeType: String(a.mimeType || 'text/plain') };
      if (a.parent) meta.parents = [String(a.parent)];
      const boundary = 'mz' + Math.random().toString(36).slice(2);
      const body =
        '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
        '\r\n--' + boundary + '\r\nContent-Type: ' + meta.mimeType + '\r\n\r\n' + String(a.content || '') +
        '\r\n--' + boundary + '--';
      const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'multipart/related; boundary=' + boundary }, body,
      });
      if (!r.ok) throw new Error('drive ' + r.status);
      return await r.json();
    },
  },
  drive_delete: {
    provider: 'google', effect: true,
    desc: 'Delete a file or folder in Google Drive. Needs confirmation.',
    params: { file_id: 'Drive file id from drive_search' },
    summary: (a) => `حذف من درايف: ${a.file_id}`,
    async run(env, uid, a, t) {
      const id = String(a.file_id || '').trim();
      if (!/^[\w-]+$/.test(id)) throw new Error('bad file id');
      const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + t } });
      if (!r.ok && r.status !== 204) throw new Error('drive ' + r.status);
      return { deleted: id };
    },
  },

  // ── calendar update/delete (calendar.events already covers both) ──
  calendar_update: {
    provider: 'google', effect: true,
    desc: 'Update a calendar event. Needs confirmation.',
    params: { event_id: 'event id from calendar_list', title: 'new title', start: 'ISO datetime', end: 'ISO datetime' },
    summary: (a) => `تعديل موعد ${a.event_id}: ${a.title || ''} ${a.start || ''} -> ${a.end || ''}`,
    async run(env, uid, a, t) {
      const id = String(a.event_id || '').trim();
      if (!id) throw new Error('bad event id');
      const body = {};
      if (a.title) body.summary = String(a.title);
      if (a.start) body.start = { dateTime: a.start };
      if (a.end) body.end = { dateTime: a.end };
      const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}`, {
        method: 'PATCH', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error('calendar ' + r.status);
      return { updated: id };
    },
  },
  calendar_delete: {
    provider: 'google', effect: true,
    desc: 'Delete a calendar event. Needs confirmation.',
    params: { event_id: 'event id from calendar_list' },
    summary: (a) => `حذف موعد: ${a.event_id}`,
    async run(env, uid, a, t) {
      const id = String(a.event_id || '').trim();
      if (!id) throw new Error('bad event id');
      const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + t } });
      if (!r.ok && r.status !== 204) throw new Error('calendar ' + r.status);
      return { deleted: id };
    },
  },

  // ── GitHub write surface (repo scope) ──
  github_file_write: {
    provider: 'github', effect: true,
    desc: 'Create or update a file in a GitHub repo. Needs confirmation.',
    params: { repo: 'owner/name', path: 'file path', content: 'file text', message: 'commit message', branch: 'optional branch' },
    summary: (a) => `كتابة ملف ${a.path} في ${a.repo}${a.branch ? ' على ' + a.branch : ''}`,
    async run(env, uid, a, t) {
      const repo = String(a.repo || '');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('bad repo');
      const path = String(a.path || '').replace(/^\/+/, '');
      if (!path) throw new Error('bad path');
      let sha = a.sha || null;
      if (!sha) {
        const g = await fetch(`https://api.github.com/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}${a.branch ? '?ref=' + encodeURIComponent(a.branch) : ''}`, {
          headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA },
        });
        if (g.ok) { const gj2 = await g.json(); sha = gj2.sha || null; }
      }
      const body = { message: String(a.message || 'تحديث من مُدرِك'), content: btoa(unescape(encodeURIComponent(String(a.content || '')))) };
      if (sha) body.sha = sha;
      if (a.branch) body.branch = String(a.branch);
      const r = await fetch(`https://api.github.com/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`, {
        method: 'PUT', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error('github ' + r.status);
      const j = await r.json();
      return { url: j.content && j.content.html_url, commit: j.commit && j.commit.sha };
    },
  },
  github_file_delete: {
    provider: 'github', effect: true,
    desc: 'Delete a file from a GitHub repo. Needs confirmation.',
    params: { repo: 'owner/name', path: 'file path', message: 'commit message', sha: 'optional blob sha' },
    summary: (a) => `حذف ملف ${a.path} من ${a.repo}`,
    async run(env, uid, a, t) {
      const repo = String(a.repo || '');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('bad repo');
      const path = String(a.path || '').replace(/^\/+/, '');
      if (!path) throw new Error('bad path');
      let sha = a.sha || null;
      if (!sha) {
        const g = await fetch(`https://api.github.com/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`, { headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA } });
        if (!g.ok) throw new Error('file not found');
        const gj2 = await g.json(); sha = gj2.sha;
      }
      const r = await fetch(`https://api.github.com/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`, {
        method: 'DELETE', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: String(a.message || 'حذف من مُدرِك'), sha }),
      });
      if (!r.ok) throw new Error('github ' + r.status);
      return { deleted: path };
    },
  },
  github_repo_create: {
    provider: 'github', effect: true,
    desc: 'Create a new GitHub repository. Needs confirmation.',
    params: { name: 'repo name', private: 'true or false', description: 'optional' },
    summary: (a) => `إنشاء مستودع ${a.name} (${a.private ? 'خاص' : 'عام'})`,
    async run(env, uid, a, t) {
      const r = await fetch('https://api.github.com/user/repos', {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: String(a.name || ''), private: !!a.private, description: String(a.description || ''), auto_init: true }),
      });
      if (!r.ok) throw new Error('github ' + r.status);
      const j = await r.json();
      return { url: j.html_url, full_name: j.full_name };
    },
  },
  github_pr_create: {
    provider: 'github', effect: true,
    desc: 'Open a pull request. Needs confirmation.',
    params: { repo: 'owner/name', title: 'title', head: 'source branch', base: 'target branch, default main', body: 'optional' },
    summary: (a) => `فتح Pull Request في ${a.repo}: ${a.title} (${a.head} -> ${a.base || 'main'})`,
    async run(env, uid, a, t) {
      const repo = String(a.repo || '');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('bad repo');
      const r = await fetch(`https://api.github.com/repos/${repo}/pulls`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: String(a.title || ''), head: String(a.head || ''), base: String(a.base || 'main'), body: String(a.body || '') }),
      });
      if (!r.ok) throw new Error('github ' + r.status);
      const j = await r.json();
      return { url: j.html_url, number: j.number };
    },
  },
  github_comment: {
    provider: 'github', effect: true,
    desc: 'Comment on an issue or pull request. Needs confirmation.',
    params: { repo: 'owner/name', number: 'issue or PR number', body: 'comment text' },
    summary: (a) => `تعليق على ${a.repo}#${a.number}: ${String(a.body || '').slice(0, 120)}`,
    async run(env, uid, a, t) {
      const repo = String(a.repo || '');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('bad repo');
      const n = Number(a.number);
      if (!n) throw new Error('bad number');
      const r = await fetch(`https://api.github.com/repos/${repo}/issues/${n}/comments`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: String(a.body || '') }),
      });
      if (!r.ok) throw new Error('github ' + r.status);
      const j = await r.json();
      return { url: j.html_url };
    },
  },
  github_issue_close: {
    provider: 'github', effect: true,
    desc: 'Close a GitHub issue. Needs confirmation.',
    params: { repo: 'owner/name', number: 'issue number' },
    summary: (a) => `إغلاق ${a.repo}#${a.number}`,
    async run(env, uid, a, t) {
      const repo = String(a.repo || '');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('bad repo');
      const n = Number(a.number);
      if (!n) throw new Error('bad number');
      const r = await fetch(`https://api.github.com/repos/${repo}/issues/${n}`, {
        method: 'PATCH', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', ...UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: 'closed' }),
      });
      if (!r.ok) throw new Error('github ' + r.status);
      return { closed: n };
    },
  },
};

const SUPPORTED_TOOL_PROVIDERS = new Set(['google', 'github', 'public']);
const keepSupported = (o) => Object.fromEntries(Object.entries(o).filter(([, t]) => SUPPORTED_TOOL_PROVIDERS.has(t.provider)));
Object.assign(TOOLS, keepSupported(EXTRA_TOOLS), keepSupported(MORE_TOOLS));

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

// A tool that writes needs the write scope. If the account only granted read
// access, the tool must not be offered or run: Google returns 403 and the user
// would be told an action happened that never did.
const SCOPE_NEED = {
  gmail_archive: 'https://www.googleapis.com/auth/gmail.modify',
  gmail_trash: 'https://www.googleapis.com/auth/gmail.modify',
  gmail_label: 'https://www.googleapis.com/auth/gmail.modify',
  calendar_create: 'https://www.googleapis.com/auth/calendar.events',
  calendar_update: 'https://www.googleapis.com/auth/calendar.events',
  calendar_delete: 'https://www.googleapis.com/auth/calendar.events',
  drive_create_folder: 'https://www.googleapis.com/auth/drive',
  drive_upload_text: 'https://www.googleapis.com/auth/drive',
  drive_delete: 'https://www.googleapis.com/auth/drive',
};
export const REAUTH_MSG = 'ربط الحساب ده انتهت صلاحيته. افصل الحساب من الإعدادات واربطه تاني، وبعدها أنفّذ طلبك فوراً.';
export const SCOPE_MSG = 'الحساب مربوط بصلاحية قراءة بس، فمش قادر أنفّذ الإجراء ده. افصل الحساب من الإعدادات واربطه تاني ووافق على كل الصلاحيات، وبعدها أنفذه فوراً.';
function scopeOk(providers, name) {
  const need = SCOPE_NEED[name];
  if (!need) return true;
  const t = TOOLS[name];
  const p = (providers || []).filter((x) => x.provider === t.provider)[0];
  if (!p) return false;
  if (t.provider === 'github') return true;
  return String(p.scopes || '').split(/\s+/).indexOf(need) !== -1;
}

export function reauthProviders(providers) {
  return (providers || []).filter((p) => Number(p.needs_reauth)).map((p) => p.provider);
}
export function blockedByScope(cat) {
  const have = new Set((cat || []).map((t) => t.name));
  return Object.keys(SCOPE_NEED).filter((n) => TOOLS[n] && !have.has(n));
}

export function toolCatalog(providers) {
  const have = new Set([...providers.filter((p) => !Number(p.needs_reauth)).map((p) => p.provider), 'public']);
  return Object.entries(TOOLS).filter(([name, t]) => have.has(t.provider) && scopeOk(providers, name)).map(([name, t]) => ({
    name, provider: t.provider, effect: t.effect, desc: t.desc, params: t.params,
  }));
}

// Read tool: run now. Effect tool: store pending and return the card marker.
export async function logAction(env, uid, provider, tool, effect, argsSummary, status, resultSummary, channel) {
  try {
    await env.DB.prepare(
      'INSERT INTO actions_log (id, user_id, provider, tool, effect, args_summary, status, result_summary, channel) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(
      crypto.randomUUID(), uid, String(provider || ''), String(tool || ''), effect ? 1 : 0,
      String(argsSummary || '').slice(0, 500), String(status || ''), String(resultSummary || '').slice(0, 500), String(channel || 'site')
    ).run();
  } catch (e) {
    // never let the audit write break the action itself
  }
}

function argsSummary(t, args) {
  try {
    if (t && typeof t.summary === 'function') return t.summary(args || {});
  } catch (e) {}
  return JSON.stringify(args || {}).slice(0, 300);
}

export async function execTool(env, uid, name, args, channel) {
  const t = TOOLS[name];
  if (!t) return { error: 'unknown tool' };
  await ensureConnSchema(env);
  if (SCOPE_NEED[name]) {
    const prow = await env.DB.prepare('SELECT scopes FROM connections WHERE user_id = ? AND provider = ?').bind(uid, t.provider).first();
    if (prow && t.provider !== 'github' && String(prow.scopes || '').split(/\s+/).indexOf(SCOPE_NEED[name]) === -1) {
      await logAction(env, uid, t.provider, name, !!t.effect, argsSummary(t, args), 'missing_scope', SCOPE_NEED[name], channel);
      return { error: SCOPE_MSG, needs_scope: SCOPE_NEED[name] };
    }
  }
  const tok = t.provider === 'public' ? 'public' : await getAccessToken(env, uid, t.provider);
  if (!tok) {
    await logAction(env, uid, t.provider, name, t.effect, argsSummary(t, args), 'no_account', '', channel);
    return { error: 'account not connected' };
  }
  if (!t.effect) {
    try {
      const out = await t.run(env, uid, args || {}, tok);
      await logAction(env, uid, t.provider, name, false, argsSummary(t, args), 'ok', JSON.stringify(out).slice(0, 300), channel);
      return { result: out };
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (/\b(401|403|invalid_grant|invalid_token|Bad credentials)\b/i.test(msg)) {
        await markReauth(env, uid, t.provider);
        await logAction(env, uid, t.provider, name, false, argsSummary(t, args), 'needs_reauth', msg, channel);
        return { error: REAUTH_MSG, needs_reauth: t.provider };
      }
      await logAction(env, uid, t.provider, name, false, argsSummary(t, args), 'error', msg, channel);
      return { error: msg };
    }
  }
  const id = crypto.randomUUID();
  const summary = t.summary(args || {});
  await env.DB.prepare('INSERT INTO pending_actions (id, user_id, provider, tool, args_json, summary) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, uid, t.provider, name, JSON.stringify(args || {}), summary).run();
  await logAction(env, uid, t.provider, name, true, summary, 'awaiting_confirmation', '', channel);
  return { pending: { id, summary } };
}

export async function handleActionDecision(request, env, origin, deps, id, confirm) {
  const a = await deps.requireAuth(request, env, origin);
  if (a.error) return a.error;
  const out = await runPendingAction(env, a.user.id, id, confirm, 'site');
  if (out.error) return deps.jsonError(out.code || 400, out.error, origin, 'invalid_request_error');
  return deps.jsonOk(out, origin);
}

// Shared by the site (session auth) and the Telegram bot (signed service auth).
export async function runPendingAction(env, uid, id, confirm, channel) {
  await ensureConnSchema(env);
  const row = await env.DB.prepare('SELECT * FROM pending_actions WHERE id = ? AND user_id = ?').bind(id, uid).first();
  if (!row || row.status !== 'pending') return { error: 'الإجراء غير موجود أو تم تنفيذه', code: 404 };
  if (!confirm) {
    await env.DB.prepare("UPDATE pending_actions SET status='canceled' WHERE id = ?").bind(id).run();
    await logAction(env, uid, row.provider, row.tool, true, row.summary, 'canceled', '', channel);
    return { status: 'canceled' };
  }
  // claim atomically so a double click cannot run it twice
  const c = await env.DB.prepare("UPDATE pending_actions SET status='running' WHERE id = ? AND status='pending'").bind(id).run();
  if (!c.meta || !c.meta.changes) return { error: 'قيد التنفيذ', code: 409 };
  const t = TOOLS[row.tool];
  if (!t) {
    await env.DB.prepare("UPDATE pending_actions SET status='failed' WHERE id = ?").bind(id).run();
    await logAction(env, uid, row.provider, row.tool, true, row.summary, 'failed', 'unknown tool', channel);
    return { status: 'failed' };
  }
  try {
    const tok = row.provider === 'public' ? 'public' : await getAccessToken(env, uid, row.provider);
    if (!tok) throw new Error('account not connected');
    const res = await t.run(env, uid, JSON.parse(row.args_json), tok);
    await env.DB.prepare("UPDATE pending_actions SET status='done', result_text=? WHERE id = ?").bind(JSON.stringify(res).slice(0, 500), id).run();
    await logAction(env, uid, row.provider, row.tool, true, row.summary, 'done', JSON.stringify(res).slice(0, 300), channel);
    return { status: 'done', result: res };
  } catch (e) {
    const msg = String((e && e.message) || e);
    const auth = /\b(401|403|invalid_grant|invalid_token|Bad credentials)\b/i.test(msg);
    if (auth) await markReauth(env, uid, row.provider);
    await env.DB.prepare("UPDATE pending_actions SET status='failed', result_text=? WHERE id = ?").bind(msg.slice(0, 200), id).run();
    await logAction(env, uid, row.provider, row.tool, true, row.summary, auth ? 'needs_reauth' : 'failed', msg, channel);
    return { status: 'failed', error_text: auth ? REAUTH_MSG : msg, needs_reauth: auth ? row.provider : undefined };
  }
}

export async function listActionLog(env, uid, limit) {
  await ensureConnSchema(env);
  const r = await env.DB.prepare('SELECT provider, tool, effect, args_summary, status, result_summary, channel, created_at FROM actions_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .bind(uid, Math.min(Number(limit) || 50, 200)).all();
  return r.results || [];
}

export { listProviders };

// ── agent loop: one place that decides how a task chain runs, so it can be tested without a live account ──
// deps: { llm(msgs) -> text, exec(tool, args) -> {result} | {pending} | {error}, cat: [{name, params, desc}] }
export async function agentLoop({ llm, exec, cat, msgs, maxSteps = 6 }) {
  const work = msgs.map((m) => ({ ...m }));
  const cards = [];
  const trace = [];
  const seen = new Map();
  let plan = '';
  for (let step = 0; step < maxSteps; step++) {
    const out = String(await llm(work) || '').replace(/<think[\s\S]*?(<\/think>|$)/g, '').trim();
    const m = out.match(/\{[\s\S]*"tool"[\s\S]*\}/);
    let call = null;
    if (m) { try { const j = JSON.parse(m[0]); if (j && typeof j.tool === 'string') call = j; } catch (e) {} }
    // A plan the model wrote before its tool call is kept and shown once, so a multi-step task is visible, not silent.
    if (call && step === 0 && m) {
      const before = out.slice(0, out.indexOf(m[0])).trim().replace(/^[-*•\s]+/, '');
      if (before) plan = before.slice(0, 240);
    }
    if (!call || !cat.find((t) => t.name === call.tool)) {
      trace.push({ step, done: true });
      const body = (cards.length ? out.replace(/(?:^|\n)[ \t]*<<[^\n]*$/, '') : out) + cards.map((c) => `\n\n[[modrek-confirm:${c.id}|${c.summary.replace(/\|/g, '/').replace(/\]\]/g, '')}]]`).join('');
      return { text: (plan && !body.includes(plan) ? plan + '\n\n' + body : body), cards, steps: step + 1, trace, plan };
    }
    const sig = call.tool + ':' + JSON.stringify(call.args || {});
    if (seen.get(sig)) {
      trace.push({ step, repeated: sig });
      return { text: 'وقفت لأني كنت هكرر نفس الخطوة (' + call.tool + ') من غير فايدة. تحب أجرّب طريقة تانية؟' + cards.map((c) => `\n\n[[modrek-confirm:${c.id}|${c.summary}]]`).join(''), cards, steps: step + 1, stopped: 'repeat', trace };
    }
    seen.set(sig, true);
    const r = await exec(call.tool, call.args || {});
    trace.push({ step, tool: call.tool, pending: !!r.pending, error: r.error || '' });
    work.push({ role: 'assistant', content: JSON.stringify(call) });
    if (r.pending) {
      cards.push(r.pending);
      work.push({ role: 'user', content: '[نتيجة الأداة] تم تجهيز الإجراء وهو ينتظر تأكيد المستخدم. أخبره بذلك باختصار ولا تستدعِ أداة أخرى.' });
    } else if (r.error) {
      const errs = (seen.get('err:' + call.tool) || 0) + 1;
      seen.set('err:' + call.tool, errs);
      work.push({ role: 'user', content: '[خطأ في الأداة] ' + String(r.error).slice(0, 400) + '\n[تعليمات] قول للمستخدم بصراحة إن الخطوة دي مقدرتش تتنفذ وليه، واقترح بديل. ممنوع تدّعي إنها نجحت.' });
      if (errs >= 2) {
        trace.push({ step, stopped: 'errors' });
        return { text: 'الخطوة (' + call.tool + ') فشلت مرتين: ' + String(r.error).slice(0, 200), cards, steps: step + 1, stopped: 'errors', trace };
      }
    } else {
      work.push({ role: 'user', content: '[نتيجة الأداة] ' + JSON.stringify(r.result !== undefined ? r.result : r).slice(0, 3500) + '\n[تعليمات الرد] أجب بالعامية المصرية في جملتين أو ثلاث، واعتمد فقط على الأرقام والمعلومات الموجودة في نتيجة الأداة أعلاه. ممنوع إضافة أي معلومة من عندك أو مدح أو توصيفات عامة. لو النتيجة فيها ملخص فانقل أهم ما فيه.' });
    }
  }
  trace.push({ step: maxSteps, stopped: 'maxSteps' });
  return { text: 'ما قدرتش أكمل الطلب في ' + maxSteps + ' خطوات. جرّب تقسّمه.' + cards.map((c) => `\n\n[[modrek-confirm:${c.id}|${c.summary}]]`).join(''), cards, steps: maxSteps, stopped: 'maxSteps', trace };
}
