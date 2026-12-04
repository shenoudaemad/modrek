import { groundedNotes } from './search.js';
import { execTool, runPendingAction } from './agent.js';
// Admin-only benchmark runner: POST /admin/bench with header x-bench-key. Runs one prompt on one named model.
export async function handleBench(request, env, anyChat) {
  const key = request.headers.get('x-bench-key') || '';
  if (!env.BENCH_KEY || key !== env.BENCH_KEY) return new Response('forbidden', { status: 403 });
  const b = await request.json().catch(() => null);
  if (!b || !b.model || !Array.isArray(b.messages)) return new Response('bad', { status: 400 });
  const t0 = Date.now();
  try {
    if (b.provider === 'tool') { // admin proof of a tool through the real execTool / confirm path, as a synthetic user
      const uid = 'bench-user';
      const r = await execTool(env, uid, b.tool, b.args || {}, 'bench');
      if (r.pending && b.confirm) { const d = await runPendingAction(env, uid, r.pending.id, true, 'bench'); return Response.json({ stage: 'confirmed', card: r.pending.summary, done: d }); }
      return Response.json(r);
    }
    if (b.provider === 'chain') { // failover test: drop named keys so the chain must fall through
      const e2 = Object.assign({}, env); for (const k of (b.drop || [])) e2[k] = undefined;
      const r = await anyChat(e2, b.messages, b.max_tokens || 400, false, !!b.hard);
      return Response.json({ ok: !!r, text: r ? r.response : '', ms: Date.now() - t0 });
    }
    if (b.provider === 'cf') {
      const r = await env.AI.run(b.model, { messages: b.messages, max_tokens: b.max_tokens || 1500 });
      const text = r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || '';
      return Response.json({ ok: true, text, ms: Date.now() - t0 });
    }
    if (b.provider === 'list') { const r = await fetch(b.url, { headers: { Authorization: 'Bearer ' + env[b.keyname] } }); const j = await r.json().catch(() => ({})); return Response.json({ ok: r.ok, ids: (j.data || []).map((m) => m.id), err: r.ok ? '' : JSON.stringify(j).slice(0, 200) }); }
    if (b.provider === 'openai') { // any OpenAI-compatible endpoint: b.url, b.keyname = env secret name
      const r = await fetch(b.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env[b.keyname] }, body: JSON.stringify({ model: b.model, messages: b.messages, max_tokens: b.max_tokens || 1500, ...(b.extra || {}) }) });
      const j = await r.json().catch(() => ({}));
      const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      return Response.json({ ok: r.ok && !!text, status: r.status, text: text || '', err: text ? '' : JSON.stringify(j).slice(0, 300), ms: Date.now() - t0 });
    }
    if (b.provider === 'ground') { const t = await groundedNotes(env, b.messages[0].content, b.messages); return Response.json({ ok: !!t, text: t, err: globalThis.__serr || '', ms: Date.now() - t0 }); }
    const body = { model: b.model, messages: b.messages, max_tokens: b.max_tokens || 1500 };
    if (b.effort) body.reasoning_effort = b.effort;
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GEMINI_API_KEY }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    let text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (text) text = text.replace(/<thought>[\s\S]*?<\/thought>/g, '');
    return Response.json({ ok: r.ok && !!text, status: r.status, text: text || '', err: text ? '' : JSON.stringify(j).slice(0, 300), usage: j.usage, ms: Date.now() - t0 });
  } catch (e) { return Response.json({ ok: false, err: String((e && e.message) || e).slice(0, 300), ms: Date.now() - t0 }); }
}
