import { addReminder, listReminders, deleteReminder } from './reminders.js';
// modrek-ai: extra tools (read + effect). Effect tools always go through the confirmation card and the action log.
const UA = { 'User-Agent': 'modrek-ai' };
const J = { 'Content-Type': 'application/json' };
const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
async function call(url, t, init = {}, raw) {
  const r = await fetch(url, { ...init, headers: { Authorization: 'Bearer ' + t, ...UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(15000) });
  if (raw) { if (!r.ok) throw new Error('http ' + r.status); return r; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('http ' + r.status + (j && (j.error && (j.error.message || j.error) || j.message) ? ' ' + String(j.error && (j.error.message || j.error) || j.message).slice(0, 120) : ''));
  return j;
}
const gid = (v) => { const s = String(v || '').trim(); if (!/^[\w-]+$/.test(s)) throw new Error('bad id'); return s; };
const repoOf = (v) => { const s = String(v || ''); if (!/^[\w.-]+\/[\w.-]+$/.test(s)) throw new Error('bad repo'); return s; };
const GH = { Accept: 'application/vnd.github+json' };
const b64u = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec64 = (s) => decodeURIComponent(escape(atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, ''))));
const hdr = (d, n) => ((d.payload && d.payload.headers) || []).find((x) => x.name.toLowerCase() === n.toLowerCase())?.value || '';
function bodyText(p) {
  if (!p) return '';
  if (p.mimeType === 'text/plain' && p.body && p.body.data) return dec64(p.body.data);
  for (const x of p.parts || []) { const s = bodyText(x); if (s) return s; }
  return '';
}
const mime = (to, subject, body, extra = '') => b64u(`To: ${to}\r\nSubject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=\r\nContent-Type: text/plain; charset=UTF-8\r\n${extra}\r\n${body}`);
const short = (s, n = 300) => String(s || '').slice(0, n);

async function ntfyTopic(env, uid) {
  const d = new TextEncoder().encode('modrek-ntfy:' + uid + ':' + (env.BENCH_KEY || 'k'));
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return 'modrek-' + h.slice(0, 20);
}

export const MORE_TOOLS = {

  // ── Keyless public tools (provider "public": always available, no account needed) ──
  web_search: { provider: 'public', effect: false, desc: 'Search the live web (Tavily) and return top results with snippets.', params: { query: 'search query' },
    async run(env, uid, a) {
      if (!env.TAVILY_API_KEY) throw new Error('search unavailable');
      const r = await fetch('https://api.tavily.com/search', { method: 'POST', headers: { ...J, Authorization: 'Bearer ' + env.TAVILY_API_KEY }, body: JSON.stringify({ query: short(a.query, 300), max_results: 5, include_answer: true }), signal: AbortSignal.timeout(15000) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('http ' + r.status);
      return { answer: short(j.answer, 600), results: (j.results || []).map((x) => ({ title: short(x.title, 100), url: x.url, snippet: short(x.content, 240) })) };
    } },
  weather: { provider: 'public', effect: false, desc: 'Current weather and 3-day forecast for a city (Open-Meteo).', params: { city: 'city name, e.g. Alexandria' },
    async run(env, uid, a) {
      const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(short(a.city, 80)), { signal: AbortSignal.timeout(10000) })).json();
      const p = g.results && g.results[0]; if (!p) throw new Error('city not found');
      const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=auto`, { signal: AbortSignal.timeout(10000) })).json();
      return { place: p.name + ', ' + (p.country || ''), now: w.current, daily: w.daily };
    } },
  currency_convert: { provider: 'public', effect: false, desc: 'Convert an amount between currencies with a live rate (e.g. USD to EGP).', params: { amount: 'number', from: 'ISO code like USD', to: 'ISO code like EGP' },
    async run(env, uid, a) {
      const f = String(a.from || '').toUpperCase(), to = String(a.to || '').toUpperCase(); if (!/^[A-Z]{3}$/.test(f) || !/^[A-Z]{3}$/.test(to)) throw new Error('bad currency');
      const j = await (await fetch('https://open.er-api.com/v6/latest/' + f, { signal: AbortSignal.timeout(10000) })).json();
      const rate = j.rates && j.rates[to]; if (!rate) throw new Error('rate unavailable');
      const amt = Number(a.amount) || 1; return { rate, amount: amt, result: Math.round(amt * rate * 100) / 100, from: f, to, updated: j.time_last_update_utc };
    } },
  wiki_summary: { provider: 'public', effect: false, desc: 'Short Wikipedia summary of a topic. lang is ar or en.', params: { topic: 'topic title', lang: 'ar or en' },
    async run(env, uid, a) {
      const l = String(a.lang) === 'en' ? 'en' : 'ar';
      const s = await (await fetch(`https://${l}.wikipedia.org/w/rest.php/v1/search/title?limit=1&q=${encodeURIComponent(short(a.topic, 100))}`, { headers: { 'User-Agent': 'modrek-ai/1.0 (https://modrek.pages.dev)' }, signal: AbortSignal.timeout(10000) })).json();
      const pg = s.pages && s.pages[0]; if (!pg) throw new Error('not found');
      const j = await (await fetch(`https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pg.key)}`, { headers: { 'User-Agent': 'modrek-ai/1.0 (https://modrek.pages.dev)' }, signal: AbortSignal.timeout(10000) })).json();
      return { title: j.title, summary: short(j.extract, 900), url: j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page };
    } },
  push_notify: { provider: 'public', effect: true, desc: 'Send a push notification to the user phone through ntfy (topic is private to the user). Needs confirmation.', params: { title: 'short title', message: 'notification text' },
    summary: (a) => `إرسال إشعار على موبايلك: ${short(a.title, 80)}\n${short(a.message, 300)}`,
    async run(env, uid, a) {
      const topic = await ntfyTopic(env, uid);
      const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: J, body: JSON.stringify({ topic, title: short(a.title, 80) || 'Modrek', message: short(a.message, 1000) }), signal: AbortSignal.timeout(12000) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('http ' + r.status);
      return { sent: true, topic, id: j.id };
    } },
  push_topic: { provider: 'public', effect: false, desc: 'Show the private ntfy topic name the user should subscribe to in the ntfy app.', params: {},
    async run(env, uid) { return { topic: await ntfyTopic(env, uid), how: 'install the ntfy app and subscribe to this topic' }; } },
  // ── Gmail ──
  gmail_read: { provider: 'google', effect: false, desc: 'Read one Gmail message (headers + text body) by id from gmail_search.', params: { id: 'message id' },
    async run(env, uid, a, t) { const d = await call(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${gid(a.id)}?format=full`, t); return { id: d.id, thread: d.threadId, from: hdr(d, 'From'), to: hdr(d, 'To'), subject: hdr(d, 'Subject'), date: hdr(d, 'Date'), body: short(bodyText(d.payload) || d.snippet, 6000) }; } },
  gmail_mark_read: { provider: 'google', effect: true, desc: 'Mark a Gmail message read or unread. Needs confirmation.', params: { id: 'message id', read: 'true or false' },
    summary: (a) => `تعليم رسالة Gmail ${a.id} كـ ${String(a.read) === 'false' ? 'غير مقروءة' : 'مقروءة'}`,
    async run(env, uid, a, t) { const read = String(a.read) !== 'false'; await call(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${gid(a.id)}/modify`, t, { method: 'POST', headers: J, body: JSON.stringify(read ? { removeLabelIds: ['UNREAD'] } : { addLabelIds: ['UNREAD'] }) }); return { id: a.id, read }; } },
  gmail_draft: { provider: 'google', effect: true, desc: 'Save a Gmail draft (not sent). Needs confirmation.', params: { to: 'recipient email', subject: 'subject', body: 'plain text body' },
    summary: (a) => `حفظ مسودة Gmail إلى ${a.to}\nالموضوع: ${a.subject}\n${short(a.body, 300)}`,
    async run(env, uid, a, t) { const j = await call('https://gmail.googleapis.com/gmail/v1/users/me/drafts', t, { method: 'POST', headers: J, body: JSON.stringify({ message: { raw: mime(String(a.to), String(a.subject || ''), String(a.body || '')) } }) }); return { draft: j.id }; } },
  gmail_reply: { provider: 'google', effect: true, desc: 'Reply to an existing Gmail message in its thread. Needs confirmation.', params: { id: 'message id to reply to', body: 'reply text' },
    summary: (a) => `رد على رسالة Gmail ${a.id}:\n${short(a.body, 400)}`,
    async run(env, uid, a, t) {
      const d = await call(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${gid(a.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Reply-To&metadataHeaders=Subject&metadataHeaders=Message-ID`, t);
      const to = hdr(d, 'Reply-To') || hdr(d, 'From'); let sub = hdr(d, 'Subject'); if (!/^re:/i.test(sub)) sub = 'Re: ' + sub; const mid = hdr(d, 'Message-ID');
      const j = await call('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', t, { method: 'POST', headers: J, body: JSON.stringify({ threadId: d.threadId, raw: mime(to, sub, String(a.body || ''), mid ? `In-Reply-To: ${mid}\r\nReferences: ${mid}\r\n` : '') }) });
      return { sent: j.id, to };
    } },
  // ── Calendar ──
  calendar_get: { provider: 'google', effect: false, desc: 'Read one calendar event by id (from calendar_list).', params: { event_id: 'event id' },
    async run(env, uid, a, t) { const e = await call(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${gid(a.event_id)}`, t); return { id: e.id, title: e.summary, start: e.start, end: e.end, location: e.location, description: short(e.description, 800), attendees: (e.attendees || []).map((x) => x.email) }; } },
  // ── Drive ──
  drive_read: { provider: 'google', effect: false, desc: 'Read the text of a Drive file (Docs export as text, plain text files as-is) by id from drive_search.', params: { file_id: 'file id' },
    async run(env, uid, a, t) {
      const id = gid(a.file_id); const m = await call(`https://www.googleapis.com/drive/v3/files/${id}?fields=name,mimeType`, t);
      const url = m.mimeType.startsWith('application/vnd.google-apps') ? `https://www.googleapis.com/drive/v3/files/${id}/export?mimeType=text/plain` : `https://www.googleapis.com/drive/v3/files/${id}?alt=media`;
      if (!m.mimeType.startsWith('application/vnd.google-apps') && !/^text\/|json|xml|csv/.test(m.mimeType)) return { name: m.name, note: 'ملف غير نصي، مش هقدر أقرأه' };
      const r = await call(url, t, {}, true); return { name: m.name, text: short(await r.text(), 8000) };
    } },
  drive_rename: { provider: 'google', effect: true, desc: 'Rename a Drive file or folder. Needs confirmation.', params: { file_id: 'file id', name: 'new name' },
    summary: (a) => `تغيير اسم ملف في درايف ${a.file_id} إلى: ${a.name}`,
    async run(env, uid, a, t) { return await call(`https://www.googleapis.com/drive/v3/files/${gid(a.file_id)}?fields=id,name,webViewLink`, t, { method: 'PATCH', headers: J, body: JSON.stringify({ name: String(a.name) }) }); } },
  drive_move: { provider: 'google', effect: true, desc: 'Move a Drive file into another folder. Needs confirmation.', params: { file_id: 'file id', folder_id: 'destination folder id' },
    summary: (a) => `نقل ملف درايف ${a.file_id} إلى مجلد ${a.folder_id}`,
    async run(env, uid, a, t) { const id = gid(a.file_id); const m = await call(`https://www.googleapis.com/drive/v3/files/${id}?fields=parents`, t); return await call(`https://www.googleapis.com/drive/v3/files/${id}?addParents=${gid(a.folder_id)}&removeParents=${(m.parents || []).join(',')}&fields=id,name,webViewLink`, t, { method: 'PATCH', headers: J, body: '{}' }); } },
  drive_share: { provider: 'google', effect: true, desc: 'Share a Drive file with one person by email (reader or writer). Needs confirmation.', params: { file_id: 'file id', email: 'person email', role: 'reader or writer' },
    summary: (a) => `مشاركة ملف درايف ${a.file_id} مع ${a.email} (${a.role === 'writer' ? 'تعديل' : 'قراءة'})`,
    async run(env, uid, a, t) { await call(`https://www.googleapis.com/drive/v3/files/${gid(a.file_id)}/permissions?sendNotificationEmail=true`, t, { method: 'POST', headers: J, body: JSON.stringify({ type: 'user', role: a.role === 'writer' ? 'writer' : 'reader', emailAddress: String(a.email) }) }); return { shared: a.email }; } },
  // ── GitHub ──
  github_file_read: { provider: 'github', effect: false, desc: 'Read a text file from a GitHub repo.', params: { repo: 'owner/name', path: 'file path', ref: 'optional branch' },
    async run(env, uid, a, t) { const j = await call(`https://api.github.com/repos/${repoOf(a.repo)}/contents/${String(a.path || '').split('/').map(encodeURIComponent).join('/')}${a.ref ? '?ref=' + encodeURIComponent(a.ref) : ''}`, t, { headers: GH }); if (Array.isArray(j)) return j.map((x) => ({ name: x.name, type: x.type })); return { path: j.path, text: short(dec64(j.content), 8000) }; } },
  github_issues_list: { provider: 'github', effect: false, desc: 'List open issues or PRs of a repo.', params: { repo: 'owner/name', state: 'open or closed' },
    async run(env, uid, a, t) { const j = await call(`https://api.github.com/repos/${repoOf(a.repo)}/issues?state=${a.state === 'closed' ? 'closed' : 'open'}&per_page=15`, t, { headers: GH }); return j.map((x) => ({ number: x.number, title: x.title, pr: !!x.pull_request, by: x.user && x.user.login, url: x.html_url })); } },
  github_search_code: { provider: 'github', effect: false, desc: 'Search code in one repo.', params: { repo: 'owner/name', query: 'text' },
    async run(env, uid, a, t) { const j = await call(`https://api.github.com/search/code?q=${encodeURIComponent(String(a.query) + ' repo:' + repoOf(a.repo))}&per_page=8`, t, { headers: GH }); return (j.items || []).map((x) => ({ path: x.path, url: x.html_url })); } },
  github_issue_edit: { provider: 'github', effect: true, desc: 'Edit the title or body of an issue or PR. Needs confirmation.', params: { repo: 'owner/name', number: 'number', title: 'optional new title', body: 'optional new body' },
    summary: (a) => `تعديل ${a.repo}#${a.number}${a.title ? '\nالعنوان: ' + a.title : ''}${a.body ? '\n' + short(a.body, 300) : ''}`,
    async run(env, uid, a, t) { const p = {}; if (a.title) p.title = String(a.title); if (a.body) p.body = String(a.body); const j = await call(`https://api.github.com/repos/${repoOf(a.repo)}/issues/${Number(a.number)}`, t, { method: 'PATCH', headers: { ...GH, ...J }, body: JSON.stringify(p) }); return { url: j.html_url }; } },
  github_pr_merge: { provider: 'github', effect: true, desc: 'Merge a pull request (squash). Needs confirmation.', params: { repo: 'owner/name', number: 'PR number' },
    summary: (a) => `دمج Pull Request ${a.repo}#${a.number} (squash)`,
    async run(env, uid, a, t) { const j = await call(`https://api.github.com/repos/${repoOf(a.repo)}/pulls/${Number(a.number)}/merge`, t, { method: 'PUT', headers: { ...GH, ...J }, body: JSON.stringify({ merge_method: 'squash' }) }); return { merged: !!j.merged }; } },
  github_repo_delete: { provider: 'github', effect: true, desc: 'PERMANENTLY delete a GitHub repository. Needs confirmation.', params: { repo: 'owner/name' },
    summary: (a) => `⚠️ حذف مستودع GitHub نهائيًا: ${a.repo} (مفيش رجوع)`,
    async run(env, uid, a, t) { await call(`https://api.github.com/repos/${repoOf(a.repo)}`, t, { method: 'DELETE', headers: GH }, true); return { deleted: a.repo }; } },
  // ── Notion ──
  notion_read_page: { provider: 'notion', effect: false, desc: 'Read the text of a Notion page by id.', params: { page_id: 'page id' },
    async run(env, uid, a, t) { const j = await call(`https://api.notion.com/v1/blocks/${gid(a.page_id)}/children?page_size=60`, t, { headers: { 'Notion-Version': '2022-06-28' } }); return (j.results || []).map((b) => ({ id: b.id, type: b.type, text: ((b[b.type] || {}).rich_text || []).map((x) => x.plain_text).join('') })).filter((b) => b.text); } },
  notion_append: { provider: 'notion', effect: true, desc: 'Append text paragraphs to a Notion page. Needs confirmation.', params: { page_id: 'page id', content: 'text' },
    summary: (a) => `إضافة نص لصفحة Notion ${a.page_id}:\n${short(a.content, 400)}`,
    async run(env, uid, a, t) { await call(`https://api.notion.com/v1/blocks/${gid(a.page_id)}/children`, t, { method: 'PATCH', headers: { 'Notion-Version': '2022-06-28', ...J }, body: JSON.stringify({ children: String(a.content || '').split('\n').filter(Boolean).slice(0, 50).map((l) => ({ object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: l.slice(0, 1900) } }] } })) }) }); return { appended: true }; } },
  notion_archive: { provider: 'notion', effect: true, desc: 'Archive (delete) a Notion page or block. Needs confirmation.', params: { page_id: 'page id' },
    summary: (a) => `حذف (أرشفة) صفحة Notion ${a.page_id}`,
    async run(env, uid, a, t) { await call(`https://api.notion.com/v1/pages/${gid(a.page_id)}`, t, { method: 'PATCH', headers: { 'Notion-Version': '2022-06-28', ...J }, body: JSON.stringify({ archived: true }) }); return { archived: true }; } },
  // ── Slack ──
  slack_users: { provider: 'slack', effect: false, desc: 'List Slack workspace members.', params: {},
    async run(env, uid, a, t) { const j = await call('https://slack.com/api/users.list?limit=100', t); if (!j.ok) throw new Error(j.error); return j.members.filter((m) => !m.deleted && !m.is_bot).map((m) => ({ id: m.id, name: m.real_name || m.name })); } },
  slack_dm: { provider: 'slack', effect: true, desc: 'Send a direct message to a Slack user id. Needs confirmation.', params: { user: 'user id from slack_users', text: 'message' },
    summary: (a) => `رسالة خاصة على Slack إلى ${a.user}:\n${short(a.text, 400)}`,
    async run(env, uid, a, t) { const o = await call('https://slack.com/api/conversations.open', t, { method: 'POST', headers: J, body: JSON.stringify({ users: String(a.user) }) }); if (!o.ok) throw new Error(o.error); const j = await call('https://slack.com/api/chat.postMessage', t, { method: 'POST', headers: J, body: JSON.stringify({ channel: o.channel.id, text: String(a.text || '') }) }); if (!j.ok) throw new Error(j.error); return { sent: true }; } },
  slack_react: { provider: 'slack', effect: true, desc: 'Add an emoji reaction to a Slack message. Needs confirmation.', params: { channel: 'channel id', ts: 'message ts', emoji: 'emoji name without colons' },
    summary: (a) => `إضافة تفاعل :${a.emoji}: على رسالة Slack في ${a.channel}`,
    async run(env, uid, a, t) { const j = await call('https://slack.com/api/reactions.add', t, { method: 'POST', headers: J, body: JSON.stringify({ channel: a.channel, timestamp: a.ts, name: String(a.emoji).replace(/:/g, '') }) }); if (!j.ok) throw new Error(j.error); return { reacted: true }; } },
  slack_delete: { provider: 'slack', effect: true, desc: 'Delete one of the user own Slack messages. Needs confirmation.', params: { channel: 'channel id', ts: 'message ts' },
    summary: (a) => `حذف رسالة Slack في ${a.channel} (ts ${a.ts})`,
    async run(env, uid, a, t) { const j = await call('https://slack.com/api/chat.delete', t, { method: 'POST', headers: J, body: JSON.stringify({ channel: a.channel, ts: a.ts }) }); if (!j.ok) throw new Error(j.error); return { deleted: true }; } },
  // ── Dropbox ──
  dropbox_list: { provider: 'dropbox', effect: false, desc: 'List a Dropbox folder ("" for root).', params: { path: 'folder path' },
    async run(env, uid, a, t) { const j = await call('https://api.dropboxapi.com/2/files/list_folder', t, { method: 'POST', headers: J, body: JSON.stringify({ path: String(a.path || ''), limit: 30 }) }); return (j.entries || []).map((x) => ({ name: x.name, path: x.path_display, type: x['.tag'] })); } },
  dropbox_read: { provider: 'dropbox', effect: false, desc: 'Read a text file from Dropbox.', params: { path: 'file path' },
    async run(env, uid, a, t) { const r = await call('https://content.dropboxapi.com/2/files/download', t, { method: 'POST', headers: { 'Dropbox-API-Arg': JSON.stringify({ path: String(a.path) }) } }, true); return { text: short(await r.text(), 8000) }; } },
  dropbox_upload: { provider: 'dropbox', effect: true, desc: 'Create or overwrite a text file in Dropbox. Needs confirmation.', params: { path: 'full path e.g. /notes/a.txt', content: 'text' },
    summary: (a) => `رفع ملف نصي لـ Dropbox: ${a.path} (${String(a.content || '').length} حرف)`,
    async run(env, uid, a, t) { const r = await call('https://content.dropboxapi.com/2/files/upload', t, { method: 'POST', headers: { 'Dropbox-API-Arg': JSON.stringify({ path: String(a.path), mode: 'add', autorename: true }), 'Content-Type': 'application/octet-stream' }, body: new TextEncoder().encode(String(a.content || '')) }); const j = await r.json(); return { path: j.path_display }; } },
  dropbox_mkdir: { provider: 'dropbox', effect: true, desc: 'Create a Dropbox folder. Needs confirmation.', params: { path: 'folder path' },
    summary: (a) => `إنشاء مجلد في Dropbox: ${a.path}`,
    async run(env, uid, a, t) { const j = await call('https://api.dropboxapi.com/2/files/create_folder_v2', t, { method: 'POST', headers: J, body: JSON.stringify({ path: String(a.path) }) }); return { path: j.metadata && j.metadata.path_display }; } },
  dropbox_move: { provider: 'dropbox', effect: true, desc: 'Move or rename a Dropbox file/folder. Needs confirmation.', params: { from: 'path', to: 'path' },
    summary: (a) => `نقل في Dropbox: ${a.from} ← ${a.to}`,
    async run(env, uid, a, t) { const j = await call('https://api.dropboxapi.com/2/files/move_v2', t, { method: 'POST', headers: J, body: JSON.stringify({ from_path: String(a.from), to_path: String(a.to), autorename: true }) }); return { path: j.metadata && j.metadata.path_display }; } },
  dropbox_delete: { provider: 'dropbox', effect: true, desc: 'Delete a Dropbox file/folder. Needs confirmation.', params: { path: 'path' },
    summary: (a) => `حذف من Dropbox: ${a.path}`,
    async run(env, uid, a, t) { await call('https://api.dropboxapi.com/2/files/delete_v2', t, { method: 'POST', headers: J, body: JSON.stringify({ path: String(a.path) }) }); return { deleted: a.path }; } },
  // ── Spotify ──
  spotify_search: { provider: 'spotify', effect: false, desc: 'Search Spotify tracks.', params: { query: 'text' },
    async run(env, uid, a, t) { const j = await call(`https://api.spotify.com/v1/search?type=track&limit=6&q=${encodeURIComponent(String(a.query))}`, t); return j.tracks.items.map((x) => ({ uri: x.uri, track: x.name, artists: x.artists.map((y) => y.name) })); } },
  spotify_playlists: { provider: 'spotify', effect: false, desc: 'List the user playlists.', params: {},
    async run(env, uid, a, t) { const j = await call('https://api.spotify.com/v1/me/playlists?limit=20', t); return j.items.map((x) => ({ id: x.id, name: x.name, tracks: x.tracks && x.tracks.total })); } },
  spotify_create_playlist: { provider: 'spotify', effect: true, desc: 'Create a private Spotify playlist. Needs confirmation.', params: { name: 'playlist name', description: 'optional' },
    summary: (a) => `إنشاء قائمة تشغيل على Spotify: ${a.name}`,
    async run(env, uid, a, t) { const j = await call('https://api.spotify.com/v1/me/playlists', t, { method: 'POST', headers: J, body: JSON.stringify({ name: String(a.name), description: String(a.description || ''), public: false }) }); return { id: j.id, url: j.external_urls && j.external_urls.spotify }; } },
  spotify_add_tracks: { provider: 'spotify', effect: true, desc: 'Add tracks (spotify:track:... uris, comma separated) to a playlist. Needs confirmation.', params: { playlist_id: 'playlist id', uris: 'comma separated track uris' },
    summary: (a) => `إضافة أغاني لقائمة Spotify ${a.playlist_id}: ${short(a.uris, 200)}`,
    async run(env, uid, a, t) { await call(`https://api.spotify.com/v1/playlists/${gid(a.playlist_id)}/tracks`, t, { method: 'POST', headers: J, body: JSON.stringify({ uris: String(a.uris).split(',').map((x) => x.trim()).filter(Boolean).slice(0, 50) }) }); return { added: true }; } },
  // ── LinkedIn ──
  linkedin_profile: { provider: 'linkedin', effect: false, desc: 'The connected LinkedIn profile name/email.', params: {},
    async run(env, uid, a, t) { const j = await call('https://api.linkedin.com/v2/userinfo', t); return { name: j.name, email: j.email }; } },
  // ── Facebook ──
  facebook_page_posts: { provider: 'facebook', effect: false, desc: 'Recent posts of a managed Facebook Page.', params: { page_id: 'page id' },
    async run(env, uid, a, t) { const pg = await call(`https://graph.facebook.com/v21.0/${gid(a.page_id)}?fields=access_token`, t); const j = await call(`https://graph.facebook.com/v21.0/${gid(a.page_id)}/posts?limit=8&fields=id,message,created_time`, pg.access_token); return j.data || []; } },
  facebook_delete_post: { provider: 'facebook', effect: true, desc: 'Delete a post on a managed Facebook Page. Needs confirmation.', params: { page_id: 'page id', post_id: 'post id' },
    summary: (a) => `حذف منشور فيسبوك ${a.post_id} من الصفحة ${a.page_id}`,
    async run(env, uid, a, t) { const pg = await call(`https://graph.facebook.com/v21.0/${gid(a.page_id)}?fields=access_token`, t); await call(`https://graph.facebook.com/v21.0/${String(a.post_id).replace(/[^\w_]/g, '')}`, pg.access_token, { method: 'DELETE' }); return { deleted: a.post_id }; } },
  // ── Instagram ──
  instagram_comments: { provider: 'instagram', effect: false, desc: 'Recent comments on an Instagram post by media id.', params: { media_id: 'media id from instagram_media' },
    async run(env, uid, a, t) { const j = await call(`https://graph.instagram.com/${gid(a.media_id)}/comments?fields=id,text,username&limit=10`, t); return j.data || []; } },
  instagram_reply: { provider: 'instagram', effect: true, desc: 'Reply to an Instagram comment. Needs confirmation.', params: { comment_id: 'comment id', text: 'reply' },
    summary: (a) => `رد على تعليق Instagram ${a.comment_id}:\n${short(a.text, 300)}`,
    async run(env, uid, a, t) { await call(`https://graph.instagram.com/${gid(a.comment_id)}/replies`, t, { method: 'POST', headers: FORM, body: new URLSearchParams({ message: String(a.text) }) }); return { replied: true }; } },
  // ── Canva (free Connect APIs; brand-template autofill is Enterprise-only, so it is not included) ──
  canva_designs: { provider: 'canva', effect: false, desc: 'List or search the user Canva designs.', params: { query: 'optional search text' },
    async run(env, uid, a, t) { const j = await call('https://api.canva.com/rest/v1/designs?limit=15' + (a.query ? '&query=' + encodeURIComponent(String(a.query)) : ''), t); return (j.items || []).map((d) => ({ id: d.id, title: d.title, edit: d.urls && d.urls.edit_url, view: d.urls && d.urls.view_url })); } },
  canva_folder: { provider: 'canva', effect: false, desc: 'List items in a Canva folder ("root" for the top level).', params: { folder_id: 'folder id or root' },
    async run(env, uid, a, t) { const j = await call(`https://api.canva.com/rest/v1/folders/${gid(a.folder_id || 'root')}/items?limit=30`, t); return (j.items || []).map((x) => ({ type: x.type, id: (x.design || x.folder || x.image || {}).id, name: (x.design || x.folder || x.image || {}).title || (x.folder || {}).name || (x.image || {}).name })); } },
  canva_create_design: { provider: 'canva', effect: true, desc: 'Create a new blank Canva design from a preset (doc, whiteboard, presentation) with a title. Needs confirmation.', params: { preset: 'doc | whiteboard | presentation', title: 'design title' },
    summary: (a) => `إنشاء تصميم Canva جديد (${a.preset}): ${a.title}`,
    async run(env, uid, a, t) { const p = ['doc', 'whiteboard', 'presentation'].includes(String(a.preset)) ? String(a.preset) : 'presentation'; const j = await call('https://api.canva.com/rest/v1/designs', t, { method: 'POST', headers: J, body: JSON.stringify({ design_type: { type: 'preset', name: p }, title: String(a.title || 'تصميم جديد').slice(0, 255) }) }); const d = j.design || {}; return { id: d.id, edit: d.urls && d.urls.edit_url }; } },
  canva_upload_asset: { provider: 'canva', effect: true, desc: 'Upload an image/file to the user Canva library from a public https URL. Needs confirmation.', params: { name: 'asset name', url: 'public https url' },
    summary: (a) => `رفع ملف إلى مكتبة Canva: ${a.name}\n${a.url}`,
    async run(env, uid, a, t) { const j = await call('https://api.canva.com/rest/v1/url-asset-uploads', t, { method: 'POST', headers: J, body: JSON.stringify({ name: String(a.name || 'asset').slice(0, 50), url: String(a.url) }) }); return { job: j.job && j.job.id, status: j.job && j.job.status }; } },
  canva_export: { provider: 'canva', effect: true, desc: 'Export a Canva design as png, pdf or jpg and return download links. Needs confirmation.', params: { design_id: 'design id', format: 'png | pdf | jpg' },
    summary: (a) => `تصدير تصميم Canva ${a.design_id} بصيغة ${a.format || 'pdf'}`,
    async run(env, uid, a, t) {
      const f = ['png', 'pdf', 'jpg'].includes(String(a.format)) ? String(a.format) : 'pdf';
      const j = await call('https://api.canva.com/rest/v1/exports', t, { method: 'POST', headers: J, body: JSON.stringify({ design_id: gid(a.design_id), format: { type: f } }) });
      const id = j.job && j.job.id; if (!id) throw new Error('no export job');
      for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 2000)); const s = await call('https://api.canva.com/rest/v1/exports/' + id, t); if (s.job.status === 'success') return { urls: s.job.urls }; if (s.job.status === 'failed') throw new Error('export failed'); }
      return { job: id, note: 'لسه بيتجهز' };
    } },
};

Object.assign(MORE_TOOLS, {
  reminder_add: {
    provider: 'public', effect: false,
    desc: 'Book a reminder for the user. Work out when_local from the current Cairo time you were given: "بعد ساعة", "بكرة الساعة 5", "كل يوم الصبح" etc. Use Cairo wall time.',
    params: { text: 'what to remind about, short', when_local: 'YYYY-MM-DDTHH:MM in Cairo time, or the user own words like بكرة الساعة ٧ الصبح', in_minutes: 'minutes from now, alternative to when_local', repeat: 'once or daily' },
    async run(env, uid, a) { return addReminder(env, uid, a.text, a.when_local, a.repeat, 'site', a.in_minutes); },
  },
  reminder_list: {
    provider: 'public', effect: false,
    desc: 'List the reminders the user still has open, with their Cairo time.',
    params: {},
    async run(env, uid) { return listReminders(env, uid); },
  },
  reminder_delete: {
    provider: 'public', effect: false,
    desc: 'Delete one of the user reminders by its id (get ids from reminder_list).',
    params: { id: 'reminder id' },
    async run(env, uid, a) { return deleteReminder(env, uid, a.id); },
  },
});
