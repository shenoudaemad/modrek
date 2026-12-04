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

export const PROVIDERS = {
  notion: {
    name: 'Notion', idKey: 'NOTION_OAUTH_CLIENT_ID', secKey: 'NOTION_OAUTH_CLIENT_SECRET',
    authUrl: (e, st, cb) => 'https://api.notion.com/v1/oauth/authorize?owner=user&response_type=code&client_id=' + encodeURIComponent(e.NOTION_OAUTH_CLIENT_ID) + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st),
    async exchange(e, code, cb) {
      const { ok, j } = await jpost('https://api.notion.com/v1/oauth/token', {
        method: 'POST', headers: { Authorization: basic(e.NOTION_OAUTH_CLIENT_ID, e.NOTION_OAUTH_CLIENT_SECRET), 'Content-Type': 'application/json', 'Notion-Version': '2022-06-28' },
        body: JSON.stringify({ grant_type: 'authorization_code', code, redirect_uri: cb }),
      });
      if (!ok || !j.access_token) return null;
      return { access: j.access_token, label: j.workspace_name || 'Notion' };
    },
  },
  slack: {
    name: 'Slack', idKey: 'SLACK_OAUTH_CLIENT_ID', secKey: 'SLACK_OAUTH_CLIENT_SECRET',
    authUrl: (e, st, cb) => 'https://slack.com/oauth/v2/authorize?client_id=' + encodeURIComponent(e.SLACK_OAUTH_CLIENT_ID) + '&user_scope=' + encodeURIComponent('channels:read,channels:history,chat:write,users:read,groups:read,im:read,im:write,reactions:write') + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st),
    async exchange(e, code, cb) {
      const { j } = await jpost('https://slack.com/api/oauth.v2.access', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ code, client_id: e.SLACK_OAUTH_CLIENT_ID, client_secret: e.SLACK_OAUTH_CLIENT_SECRET, redirect_uri: cb }) });
      const tok = j.authed_user && j.authed_user.access_token; if (!j.ok || !tok) return null;
      return { access: tok, label: (j.team && j.team.name) || 'Slack', scope: j.authed_user.scope };
    },
  },
  dropbox: {
    name: 'Dropbox', idKey: 'DROPBOX_OAUTH_CLIENT_ID', secKey: 'DROPBOX_OAUTH_CLIENT_SECRET',
    authUrl: (e, st, cb) => 'https://www.dropbox.com/oauth2/authorize?response_type=code&token_access_type=offline&client_id=' + encodeURIComponent(e.DROPBOX_OAUTH_CLIENT_ID) + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st),
    async exchange(e, code, cb) {
      const { ok, j } = await jpost('https://api.dropboxapi.com/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ code, grant_type: 'authorization_code', client_id: e.DROPBOX_OAUTH_CLIENT_ID, client_secret: e.DROPBOX_OAUTH_CLIENT_SECRET, redirect_uri: cb }) });
      if (!ok || !j.access_token) return null;
      let label = 'Dropbox';
      try { const a = await fetch('https://api.dropboxapi.com/2/users/get_current_account', { method: 'POST', headers: { Authorization: 'Bearer ' + j.access_token }, signal: AbortSignal.timeout(8000) }); if (a.ok) label = (await a.json()).email || label; } catch {}
      return { access: j.access_token, refresh: j.refresh_token, expires_in: j.expires_in, scope: j.scope, label };
    },
    async refresh(e, rt) {
      const { ok, j } = await jpost('https://api.dropboxapi.com/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', refresh_token: rt, client_id: e.DROPBOX_OAUTH_CLIENT_ID, client_secret: e.DROPBOX_OAUTH_CLIENT_SECRET }) });
      return ok && j.access_token ? { access: j.access_token, expires_in: j.expires_in } : null;
    },
  },
  spotify: {
    name: 'Spotify', idKey: 'SPOTIFY_OAUTH_CLIENT_ID', secKey: 'SPOTIFY_OAUTH_CLIENT_SECRET',
    authUrl: (e, st, cb) => 'https://accounts.spotify.com/authorize?response_type=code&client_id=' + encodeURIComponent(e.SPOTIFY_OAUTH_CLIENT_ID) + '&scope=' + encodeURIComponent('user-read-playback-state user-modify-playback-state user-read-currently-playing user-top-read user-read-recently-played playlist-read-private playlist-modify-private') + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st),
    async exchange(e, code, cb) {
      const { ok, j } = await jpost('https://accounts.spotify.com/api/token', { method: 'POST', headers: { Authorization: basic(e.SPOTIFY_OAUTH_CLIENT_ID, e.SPOTIFY_OAUTH_CLIENT_SECRET), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code, redirect_uri: cb }) });
      if (!ok || !j.access_token) return null;
      let label = 'Spotify';
      try { const a = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: 'Bearer ' + j.access_token }, signal: AbortSignal.timeout(8000) }); if (a.ok) { const u = await a.json(); label = u.display_name || u.id || label; } } catch {}
      return { access: j.access_token, refresh: j.refresh_token, expires_in: j.expires_in, scope: j.scope, label };
    },
    async refresh(e, rt) {
      const { ok, j } = await jpost('https://accounts.spotify.com/api/token', { method: 'POST', headers: { Authorization: basic(e.SPOTIFY_OAUTH_CLIENT_ID, e.SPOTIFY_OAUTH_CLIENT_SECRET), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', refresh_token: rt }) });
      return ok && j.access_token ? { access: j.access_token, expires_in: j.expires_in, refresh: j.refresh_token } : null;
    },
  },
  linkedin: {
    name: 'LinkedIn', idKey: 'LINKEDIN_OAUTH_CLIENT_ID', secKey: 'LINKEDIN_OAUTH_CLIENT_SECRET',
    authUrl: (e, st, cb) => 'https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=' + encodeURIComponent(e.LINKEDIN_OAUTH_CLIENT_ID) + '&scope=' + encodeURIComponent('openid profile w_member_social') + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st),
    async exchange(e, code, cb) {
      const { ok, j } = await jpost('https://www.linkedin.com/oauth/v2/accessToken', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code, redirect_uri: cb, client_id: e.LINKEDIN_OAUTH_CLIENT_ID, client_secret: e.LINKEDIN_OAUTH_CLIENT_SECRET }) });
      if (!ok || !j.access_token) return null;
      let label = 'LinkedIn';
      try { const a = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: 'Bearer ' + j.access_token }, signal: AbortSignal.timeout(8000) }); if (a.ok) label = (await a.json()).name || label; } catch {}
      return { access: j.access_token, expires_in: j.expires_in, scope: j.scope, label };
    },
  },
  facebook: {
    name: 'Facebook (صفحاتك)', idKey: 'FACEBOOK_OAUTH_CLIENT_ID', secKey: 'FACEBOOK_OAUTH_CLIENT_SECRET',
    authUrl: (e, st, cb) => 'https://www.facebook.com/v21.0/dialog/oauth?response_type=code&client_id=' + encodeURIComponent(e.FACEBOOK_OAUTH_CLIENT_ID) + '&scope=' + encodeURIComponent('public_profile,pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_engagement') + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st),
    async exchange(e, code, cb) {
      let { ok, j } = await jpost('https://graph.facebook.com/v21.0/oauth/access_token?' + form({ client_id: e.FACEBOOK_OAUTH_CLIENT_ID, client_secret: e.FACEBOOK_OAUTH_CLIENT_SECRET, redirect_uri: cb, code }), {});
      if (!ok || !j.access_token) return null;
      const ll = await jpost('https://graph.facebook.com/v21.0/oauth/access_token?' + form({ grant_type: 'fb_exchange_token', client_id: e.FACEBOOK_OAUTH_CLIENT_ID, client_secret: e.FACEBOOK_OAUTH_CLIENT_SECRET, fb_exchange_token: j.access_token }), {});
      const tok = ll.ok && ll.j.access_token ? ll.j.access_token : j.access_token;
      const exp = ll.ok && ll.j.expires_in ? ll.j.expires_in : j.expires_in;
      let label = 'Facebook';
      try { const a = await fetch('https://graph.facebook.com/v21.0/me?fields=name&access_token=' + encodeURIComponent(tok), { signal: AbortSignal.timeout(8000) }); if (a.ok) label = (await a.json()).name || label; } catch {}
      return { access: tok, expires_in: exp, label };
    },
  },
  instagram: {
    name: 'Instagram (Business/Creator)', idKey: 'INSTAGRAM_OAUTH_CLIENT_ID', secKey: 'INSTAGRAM_OAUTH_CLIENT_SECRET',
    authUrl: (e, st, cb) => 'https://www.instagram.com/oauth/authorize?force_reauth=true&response_type=code&client_id=' + encodeURIComponent(e.INSTAGRAM_OAUTH_CLIENT_ID) + '&scope=' + encodeURIComponent('instagram_business_basic,instagram_business_content_publish,instagram_business_manage_comments') + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st),
    async exchange(e, code, cb) {
      const { ok, j } = await jpost('https://api.instagram.com/oauth/access_token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ client_id: e.INSTAGRAM_OAUTH_CLIENT_ID, client_secret: e.INSTAGRAM_OAUTH_CLIENT_SECRET, grant_type: 'authorization_code', redirect_uri: cb, code }) });
      const short = ok && (j.access_token || (j.data && j.data[0] && j.data[0].access_token));
      if (!short) return null;
      const ll = await jpost('https://graph.instagram.com/access_token?' + form({ grant_type: 'ig_exchange_token', client_secret: e.INSTAGRAM_OAUTH_CLIENT_SECRET, access_token: short }), {});
      const tok = ll.ok && ll.j.access_token ? ll.j.access_token : short;
      let label = 'Instagram';
      try { const a = await fetch('https://graph.instagram.com/me?fields=username&access_token=' + encodeURIComponent(tok), { signal: AbortSignal.timeout(8000) }); if (a.ok) label = '@' + ((await a.json()).username || ''); } catch {}
      return { access: tok, expires_in: ll.ok ? ll.j.expires_in : 3600, label };
    },
  },
  canva: {
    name: 'Canva', idKey: 'CANVA_OAUTH_CLIENT_ID', secKey: 'CANVA_OAUTH_CLIENT_SECRET',
    async authUrl(e, st, cb) {
      const ch = await pkceChallenge(await pkceVerifier(e, st));
      return 'https://www.canva.com/api/oauth/authorize?response_type=code&code_challenge_method=s256&code_challenge=' + ch + '&client_id=' + encodeURIComponent(e.CANVA_OAUTH_CLIENT_ID) + '&scope=' + encodeURIComponent('profile:read design:meta:read design:content:read design:content:write asset:read asset:write folder:read folder:write') + '&redirect_uri=' + encodeURIComponent(cb) + '&state=' + encodeURIComponent(st);
    },
    async exchange(e, code, cb, st) {
      const { ok, j } = await jpost('https://api.canva.com/rest/v1/oauth/token', { method: 'POST', headers: { Authorization: basic(e.CANVA_OAUTH_CLIENT_ID, e.CANVA_OAUTH_CLIENT_SECRET), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'authorization_code', code, code_verifier: await pkceVerifier(e, st), redirect_uri: cb }) });
      if (!ok || !j.access_token) return null;
      let label = 'Canva';
      try { const a = await fetch('https://api.canva.com/rest/v1/users/me/profile', { headers: { Authorization: 'Bearer ' + j.access_token }, signal: AbortSignal.timeout(8000) }); if (a.ok) label = ((await a.json()).profile || {}).display_name || label; } catch {}
      return { access: j.access_token, refresh: j.refresh_token, expires_in: j.expires_in, scope: j.scope, label };
    },
    async refresh(e, rt) {
      const { ok, j } = await jpost('https://api.canva.com/rest/v1/oauth/token', { method: 'POST', headers: { Authorization: basic(e.CANVA_OAUTH_CLIENT_ID, e.CANVA_OAUTH_CLIENT_SECRET), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', refresh_token: rt }) });
      return ok && j.access_token ? { access: j.access_token, expires_in: j.expires_in, refresh: j.refresh_token } : null;
    },
  },
};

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
