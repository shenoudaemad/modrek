// modrek-ai: the provider layer. Every model the engine can call is declared here once, with what it
// is good at and which secret enables it. Adding a paid provider later is one entry: the chat path
// never names a provider directly, it asks this list.
//
// Health is shared through KV instead of living only in one isolate's memory: when a free model runs
// out of quota, every isolate learns it, so the next request does not waste its first second on a
// model that cannot answer.

import { storeGet, storePut, storeDel } from './store.js';
export const PROVIDERS = [
  {
    id: 'gemini', label: 'Google Gemini (free tier)', keyEnv: 'GEMINI_API_KEY', paid: false,
    kind: 'openai', base: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    models: [
      { id: 'gemma-4-26b-a4b-it', tier: 'fast', caps: ['chat'] },
      { id: 'gemini-3.5-flash-lite', tier: 'fast', caps: ['chat', 'tools'] },
      { id: 'gemini-3.1-flash-lite', tier: 'fast', caps: ['chat', 'tools'] },
      { id: 'gemini-3.8-flash', tier: 'strong', caps: ['chat', 'tools'] },
      { id: 'gemini-3.6-flash', tier: 'strong', caps: ['chat', 'tools'] },
      { id: 'gemini-4-hydrogen', tier: 'strong', caps: ['chat', 'tools'] },
    ],
  },
  {
    id: 'groq', label: 'Groq (free tier)', keyEnv: 'GROQ_API_KEY', paid: false,
    kind: 'openai', base: 'https://api.groq.com/openai/v1/chat/completions',
    models: [
      { id: 'openai/gpt-oss-120b', tier: 'strong', caps: ['chat', 'tools'] },
      { id: 'qwen/qwen3.8-27b', tier: 'fast', caps: ['chat'] },
      { id: 'openai/gpt-oss-20b', tier: 'fast', caps: ['chat'] },
    ],
  },
  {
    id: 'openrouter', label: 'OpenRouter (free models)', keyEnv: 'OPENROUTER_API_KEY', paid: false,
    kind: 'openai', base: 'https://openrouter.ai/api/v1/chat/completions',
    models: [
      { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', tier: 'strong', caps: ['chat'] },
      { id: 'google/gemma-4-31b-it:free', tier: 'fast', caps: ['chat'] },
      { id: 'nvidia/nemotron-3.5-super-vl:free', tier: 'fast', caps: ['chat'] },
    ],
  },
  {
    id: 'cloudflare', label: 'Cloudflare Workers AI', keyEnv: 'AI', paid: false, binding: true,
    models: [
      { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', tier: 'strong', caps: ['chat'] },
      { id: '@cf/mistralai/mistral-small-3.1-24b-instruct', tier: 'fast', caps: ['chat'] },
    ],
  },
];

const COOL_KEY = 'provider_cool_v1';

export function enabledProviders(env) {
  return PROVIDERS.filter((p) => (p.binding ? !!env[p.keyEnv] : !!env[p.keyEnv]));
}

export function modelsFor(env, need) {
  const out = [];
  for (const p of enabledProviders(env)) {
    for (const m of p.models) {
      if (need && need.tier && m.tier !== need.tier) continue;
      if (need && need.cap && !m.caps.includes(need.cap)) continue;
      out.push({ provider: p.id, model: m.id, tier: m.tier, key: p.id + ':' + m.id });
    }
  }
  return out;
}

// ── shared cooldowns: { "groq:openai/gpt-oss-120b": 1796384459000, ... } ──
let coolCacheAt = 0, coolCacheMap = {};
export async function sharedCooldowns(env) {
  if (!env.DB) return {};
  // Free KV allows very few writes and modest reads per day. Reading the map at most every 10s per worker instance
  // keeps the engine inside the free tier; a just-marked model may be retried once, which is cheap.
  if (Date.now() - coolCacheAt < 10000) return { ...coolCacheMap };
  try {
    const raw = await storeGet(env, COOL_KEY);
    if (!raw) return {};
    const map = JSON.parse(raw);
    const now = Date.now();
    const live = {};
    for (const k of Object.keys(map)) if (Number(map[k]) > now) live[k] = Number(map[k]);
    coolCacheAt = Date.now(); coolCacheMap = live;
    return live;
  } catch (e) {
    return {};
  }
}

let lastPersistAt = 0;
export async function markCool(env, key, seconds) {
  if (!env.DB || !key) return;
  try {
    const until = Date.now() + Math.max(30, Number(seconds) || 300) * 1000;
    coolCacheMap[key] = until; coolCacheAt = Date.now();
    if (env.__cool) env.__cool[key] = until;
    // Persist at most once every 30s per instance: KV free tier is 1,000 writes a day and a burst of rate limits
    // used to burn it in minutes. The in-memory maps already protect this instance.
    if (Date.now() - lastPersistAt < 30000) return;
    lastPersistAt = Date.now();
    const map = await sharedCooldowns(env);
    map[key] = until;
    await storePut(env, COOL_KEY, JSON.stringify(map), { expirationTtl: 7200 });
  } catch (e) { /* never block a reply on health bookkeeping */ }
}

export function isCool(env, key) {
  if (simDown(env, String(key || '').split(':')[0])) return true;
  const map = env && env.__cool;
  return !!(map && Number(map[key]) > Date.now());
}

// What the engine can tell about itself without exposing a key.
export function describe(env) {
  const cool = (env && env.__cool) || {};
  return {
    providers: PROVIDERS.map((p) => ({
      id: p.id, label: p.label, enabled: !!env[p.keyEnv], paid: !!p.paid,
      models: p.models.map((m) => ({ id: m.id, tier: m.tier, cooling: Number(cool[p.id + ':' + m.id]) > Date.now() })),
    })),
  };
}


// ── provider buckets: one key is one quota pool ───────────────────────────────
// A free key runs out as a whole, not model by model. When a provider answers 429 the
// whole bucket goes down together and the chain moves to the next key, so a spent pool
// costs one failed call instead of one per model.
const USAGE = new Map(); // pid -> { req, ok, r429, last, coolUntil, why }
export function bucketList(env) { return PROVIDERS.filter((p) => !!env[p.keyEnv]).map((p) => p.id) }
export function simDown(env, pid) { return String(env.SIM_DOWN || '').split(',').map((x) => x.trim()).filter(Boolean).indexOf(pid) > -1 }
export function noteCall(env, pid, status) {
  const u = USAGE.get(pid) || { req: 0, ok: 0, r429: 0, last: 0 };
  u.req++; u.last = Date.now();
  if (status === 429) u.r429++; else if (!status || status < 400) u.ok++;
  USAGE.set(pid, u);
}
export async function bucketDown(env, pid, seconds, why) {
  const p = PROVIDERS.find((x) => x.id === pid);
  if (!p) return;
  const until = Date.now() + Math.max(30, Number(seconds) || 60) * 1000;
  for (const m of p.models) { const k = pid + ':' + m.id; if (env.__cool) env.__cool[k] = until; coolCacheMap[k] = until; }
  coolCacheAt = Date.now();
  const u = USAGE.get(pid) || { req: 0, ok: 0, r429: 0, last: 0 };
  u.coolUntil = until; u.why = why || 'rate'; USAGE.set(pid, u);
  try {
    if (!env.DB) return;
    if (Date.now() - lastPersistAt < 30000) return; // free KV: a burst of 429s must not burn the write budget
    lastPersistAt = Date.now();
    const map = await sharedCooldowns(env);
    for (const m of p.models) map[pid + ':' + m.id] = until;
    await storePut(env, COOL_KEY, JSON.stringify(map), { expirationTtl: 7200 });
  } catch (e) { /* never block a reply on bookkeeping */ }
}
export function bucketsDown(env) {
  const now = Date.now();
  return bucketList(env).filter((pid) => {
    if (simDown(env, pid)) return true;
    const p = PROVIDERS.find((x) => x.id === pid);
    return p.models.every((m) => Number(((env && env.__cool) || {})[pid + ':' + m.id]) > now || Number(coolCacheMap[pid + ':' + m.id]) > now);
  });
}
export function allBucketsCool(env) { const l = bucketList(env); return l.length > 0 && bucketsDown(env).length === l.length }
export function bucketReport(env) {
  const now = Date.now();
  return bucketList(env).map((pid) => {
    const u = USAGE.get(pid) || {};
    const p = PROVIDERS.find((x) => x.id === pid);
    return { id: pid, models: p.models.length, req: u.req || 0, ok: u.ok || 0, r429: u.r429 || 0, last: u.last || 0, cooling_ms: Math.max(0, (u.coolUntil || 0) - now), why: u.why || '', simulated: simDown(env, pid), down: bucketsDown(env).indexOf(pid) > -1 };
  });
}
