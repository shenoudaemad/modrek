// modrek-ai: extra OAuth providers (generic registry). Each works for the owner's own account in
// development mode. A provider shows as "not enabled" until its client id/secret Worker secrets exist.
const UA = { 'User-Agent': 'modrek-ai' };
const form = (o) => new URLSearchParams(o);
const basic = (id, sec) => 'Basic ' + btoa(id + ':' + sec);
async function jpost(url, init) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, j };
}


const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function pkceVerifier(e, st) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(e.CANVA_OAUTH_CLIENT_SECRET) + '|pkce'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(String(st)))) + b64url(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('2' + st))).slice(0, 20);
}
async function pkceChallenge(v) { return b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))); }

// Only Google and GitHub are supported. Their OAuth lives in connect.js; nothing else is offered.
export const PROVIDERS = {};

export function providerEnabled(env, p) { const c = PROVIDERS[p]; return !!(c && env[c.idKey] && env[c.secKey]); }

async function req(url, t, init = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: 'Bearer ' + t, ...UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(12000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('http ' + r.status + (j && (j.error && (j.error.message || j.error) || j.message) ? ' ' + String(j.error && (j.error.message || j.error) || j.message).slice(0, 120) : ''));
  return j;
}
const NV = { 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' };
const txt = (rt) => (rt || []).map((x) => x.plain_text).join('');

export const EXTRA_TOOLS = {
  notion_search: {
    provider: 'notion', effect: false, desc: 'Search the user Notion pages and databases by title.', params: { query: 'text to search' },
    async run(env, uid, a, t) {
      const j = await req('https://api.notion.com/v1/search', t, { method: 'POST', headers: NV, body: JSON.stringify({ query: String(a.query || ''), page_size: 8 }) });
      return (j.results || []).map((r) => ({ id: r.id, type: r.object, url: r.url, title: r.object === 'page' ? txt(Object.values(r.properties || {}).find((p) => p.type === 'title')?.title) : txt(r.title) }));
    },
  },
  notion_create_page: {
    provider: 'notion', effect: true, desc: 'Create a Notion page under an existing page id (from notion_search). Needs confirmation.', params: { parent_page_id: 'id of an existing page', title: 'title', content: 'text content' },
    summary: (a) => `إنشاء صفحة Notion: ${a.title}\n${String(a.content || '').slice(0, 300)}`,
    async run(env, uid, a, t) {
      const j = await req('https://api.notion.com/v1/pages', t, { method: 'POST', headers: NV, body: JSON.stringify({ parent: { page_id: String(a.parent_page_id || '') }, properties: { title: { title: [{ text: { content: String(a.title || '').slice(0, 200) } }] } }, children: String(a.content || '').split('\n').filter(Boolean).slice(0, 50).map((l) => ({ object: 'block', type: 'paragraph', paragraph: { rich_text: [{ text: { content: l.slice(0, 1900) } }] } })) }) });
      return { url: j.url };
    },
  },
  slack_channels: {
    provider: 'slack', effect: false, desc: 'List public Slack channels.', params: {},
    async run(env, uid, a, t) { const j = await req('https://slack.com/api/conversations.list?limit=50&exclude_archived=true', t); if (!j.ok) throw new Error(j.error); return j.channels.map((c) => ({ id: c.id, name: c.name })); },
  },
  slack_history: {
    provider: 'slack', effect: false, desc: 'Read recent messages of a public Slack channel (id from slack_channels).', params: { channel: 'channel id', limit: 'default 10' },
    async run(env, uid, a, t) { const j = await req('https://slack.com/api/conversations.history?channel=' + encodeURIComponent(String(a.channel || '')) + '&limit=' + Math.min(Number(a.limit) || 10, 25), t); if (!j.ok) throw new Error(j.error); return j.messages.map((m) => ({ user: m.user, text: String(m.text || '').slice(0, 300), ts: m.ts })); },
  },
  slack_post: {
    provider: 'slack', effect: true, desc: 'Post a message to a Slack channel. Needs confirmation.', params: { channel: 'channel id', text: 'message' },
    summary: (a) => `نشر في Slack (${a.channel}):\n${String(a.text || '').slice(0, 400)}`,
    async run(env, uid, a, t) { const j = await req('https://slack.com/api/chat.postMessage', t, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: a.channel, text: String(a.text || '') }) }); if (!j.ok) throw new Error(j.error); return { posted: true }; },
  },
  dropbox_search: {
    provider: 'dropbox', effect: false, desc: 'Search Dropbox files by name.', params: { query: 'text' },
    async run(env, uid, a, t) { const j = await req('https://api.dropboxapi.com/2/files/search_v2', t, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: String(a.query || ''), options: { max_results: 10 } }) }); return (j.matches || []).map((m) => { const x = m.metadata && m.metadata.metadata || {}; return { name: x.name, path: x.path_display, modified: x.server_modified }; }); },
  },
  spotify_now_playing: {
    provider: 'spotify', effect: false, desc: 'What the user is playing on Spotify right now.', params: {},
    async run(env, uid, a, t) { const r = await fetch('https://api.spotify.com/v1/me/player/currently-playing', { headers: { Authorization: 'Bearer ' + t }, signal: AbortSignal.timeout(10000) }); if (r.status === 204) return { playing: false }; if (!r.ok) throw new Error('http ' + r.status); const j = await r.json(); return { playing: !!j.is_playing, track: j.item && j.item.name, artists: j.item && (j.item.artists || []).map((x) => x.name) }; },
  },
  spotify_top_tracks: {
    provider: 'spotify', effect: false, desc: 'The user top Spotify tracks (recent).', params: {},
    async run(env, uid, a, t) { const j = await req('https://api.spotify.com/v1/me/top/tracks?limit=10&time_range=short_term', t); return (j.items || []).map((x) => ({ track: x.name, artists: (x.artists || []).map((y) => y.name) })); },
  },
  linkedin_post: {
    provider: 'linkedin', effect: true, desc: 'Publish a text post on the user personal LinkedIn profile. Needs confirmation.', params: { text: 'post text' },
    summary: (a) => `نشر على LinkedIn (علني):\n${String(a.text || '').slice(0, 600)}`,
    async run(env, uid, a, t) {
      const me = await req('https://api.linkedin.com/v2/userinfo', t);
      await req('https://api.linkedin.com/v2/ugcPosts', t, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Restli-Protocol-Version': '2.0.0' }, body: JSON.stringify({ author: 'urn:li:person:' + me.sub, lifecycleState: 'PUBLISHED', specificContent: { 'com.linkedin.ugc.ShareContent': { shareCommentary: { text: String(a.text || '') }, shareMediaCategory: 'NONE' } }, visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' } }) });
      return { posted: true };
    },
  },
  facebook_pages: {
    provider: 'facebook', effect: false, desc: 'List the Facebook Pages the user manages.', params: {},
    async run(env, uid, a, t) { const j = await req('https://graph.facebook.com/v21.0/me/accounts?fields=id,name,category', t); return j.data || []; },
  },
  facebook_post: {
    provider: 'facebook', effect: true, desc: 'Publish a post on a Facebook Page the user manages (page_id from facebook_pages). Needs confirmation.', params: { page_id: 'page id', message: 'post text' },
    summary: (a) => `نشر على صفحة فيسبوك (${a.page_id}) (علني):\n${String(a.message || '').slice(0, 600)}`,
    async run(env, uid, a, t) {
      const pg = await req('https://graph.facebook.com/v21.0/' + encodeURIComponent(String(a.page_id || '')) + '?fields=access_token', t);
      const r = await fetch('https://graph.facebook.com/v21.0/' + encodeURIComponent(String(a.page_id)) + '/feed', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ message: String(a.message || ''), access_token: pg.access_token }), signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error('facebook ' + r.status);
      return { posted: true };
    },
  },
  instagram_media: {
    provider: 'instagram', effect: false, desc: 'Recent posts of the connected Instagram Business/Creator account.', params: {},
    async run(env, uid, a, t) { const r = await fetch('https://graph.instagram.com/me/media?fields=id,caption,permalink,timestamp,media_type&limit=8&access_token=' + encodeURIComponent(t), { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('http ' + r.status); return (await r.json()).data || []; },
  },
  instagram_publish: {
    provider: 'instagram', effect: true, desc: 'Publish a photo post on Instagram (image_url must be a public JPEG URL). Needs confirmation.', params: { image_url: 'public https JPEG url', caption: 'caption' },
    summary: (a) => `نشر صورة على Instagram (علني):\n${a.image_url}\n${String(a.caption || '').slice(0, 400)}`,
    async run(env, uid, a, t) {
      const c = await fetch('https://graph.instagram.com/me/media', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ image_url: String(a.image_url || ''), caption: String(a.caption || ''), access_token: t }), signal: AbortSignal.timeout(15000) });
      const cj = await c.json().catch(() => ({})); if (!c.ok || !cj.id) throw new Error('instagram container ' + c.status);
      const p = await fetch('https://graph.instagram.com/me/media_publish', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ creation_id: cj.id, access_token: t }), signal: AbortSignal.timeout(20000) });
      if (!p.ok) throw new Error('instagram publish ' + p.status);
      return { posted: true };
    },
  },
};
