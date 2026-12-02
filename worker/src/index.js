// modrek-ai: Anthropic-messages-compatible proxy over Cloudflare Workers AI.
// No API keys: the model runs on the account's Workers AI binding.

const MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';
const ALLOWED_ORIGINS = new Set(['https://shenoudaemad.github.io']);
const MAX_BODY = 512 * 1024;
const MAX_OUTPUT_TOKENS = 8192;
const CTX_CHAR_BUDGET = 60000; // keep prompt inside the model's context window
const RATE_LIMIT = 30; // requests per minute per IP, best-effort per isolate
const rateBuckets = new Map();

function corsHeaders(origin) {
  const h = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'content-type, x-api-key, anthropic-version, anthropic-beta, anthropic-dangerous-direct-browser-access',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function jsonError(status, message, origin, type = 'api_error') {
  return new Response(JSON.stringify({ type: 'error', error: { type, message } }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('\n');
  }
  return '';
}

function toOpenAIMessages(body) {
  const msgs = [];
  let sys = '';
  if (typeof body.system === 'string') sys = body.system;
  else if (Array.isArray(body.system)) sys = body.system.map((b) => (b && b.text) || '').join('\n');
  if (sys.trim()) msgs.push({ role: 'system', content: sys });
  for (const m of body.messages || []) {
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const t = textOf(m.content);
    if (!t.trim()) continue;
    const last = msgs[msgs.length - 1];
    if (last && last.role === role) last.content += '\n' + t;
    else msgs.push({ role, content: t });
  }
  return msgs;
}

function trimContext(msgs) {
  let total = msgs.reduce((s, m) => s + m.content.length, 0);
  const sys = msgs.filter((m) => m.role === 'system');
  let convo = msgs.filter((m) => m.role !== 'system');
  let i = 0;
  while (total > CTX_CHAR_BUDGET && i < convo.length - 1) {
    total -= convo[i].content.length;
    i++;
  }
  convo = convo.slice(i);
  while (convo.length && convo[0].role !== 'user') convo = convo.slice(1);
  return [...sys, ...convo];
}

function sseEvent(obj) {
  return `event: ${obj.type}\ndata: ${JSON.stringify(obj)}\n\n`;
}

function anthropicSSE(text, model, usage) {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      const send = (o) => controller.enqueue(enc.encode(sseEvent(o)));
      send({
        type: 'message_start',
        message: {
          id: 'msg_modrek', type: 'message', role: 'assistant', model, content: [],
          stop_reason: null,
          usage: { input_tokens: (usage && usage.prompt_tokens) || 0, output_tokens: 0 },
        },
      });
      send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
      send({ type: 'ping' });
      const CHUNK = 400;
      for (let i = 0; i < text.length; i += CHUNK) {
        send({
          type: 'content_block_delta', index: 0,
          delta: { type: 'text_delta', text: text.slice(i, i + CHUNK) },
        });
      }
      send({ type: 'content_block_stop', index: 0 });
      send({
        type: 'message_delta',
        delta: { stop_reason: 'end_turn', stop_sequence: null },
        usage: { output_tokens: (usage && usage.completion_tokens) || 0 },
      });
      send({ type: 'message_stop' });
      controller.close();
    },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method === 'GET') {
      return new Response(JSON.stringify({ ok: true, service: 'modrek-ai' }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
      });
    }
    if (request.method !== 'POST') {
      return jsonError(405, 'Method not allowed', origin, 'invalid_request_error');
    }

    // basic per-IP rate limit (per isolate, best effort)
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const now = Date.now();
    let b = rateBuckets.get(ip);
    if (!b || now - b.start > 60000) {
      b = { start: now, count: 0 };
      rateBuckets.set(ip, b);
    }
    if (++b.count > RATE_LIMIT) {
      return jsonError(429, 'تم تجاوز حد الطلبات — انتظر دقيقة ثم أعد المحاولة', origin, 'rate_limit_error');
    }

    const len = Number(request.headers.get('Content-Length') || 0);
    if (len > MAX_BODY) return jsonError(413, 'الطلب كبير جداً', origin, 'request_too_large');

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, 'Invalid JSON body', origin, 'invalid_request_error');
    }
    if (!body || !Array.isArray(body.messages) || !body.messages.length) {
      return jsonError(400, 'messages is required', origin, 'invalid_request_error');
    }

    const msgs = trimContext(toOpenAIMessages(body));
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') {
      return jsonError(400, 'A user message is required', origin, 'invalid_request_error');
    }
    const maxTokens = Math.min(Math.max(Number(body.max_tokens) || 1024, 1), MAX_OUTPUT_TOKENS);
    const wantsStream = body.stream === true;

    let result;
    try {
      result = await env.AI.run(MODEL, { messages: msgs, max_tokens: maxTokens });
    } catch (e) {
      const m = (e && e.message) || 'unknown';
      if (/limit|quota|exceed|usage/i.test(m)) {
        return jsonError(429, 'وصلنا لحد الاستخدام اليومي المجاني — حاول تاني بعد منتصف الليل بتوقيت UTC', origin, 'rate_limit_error');
      }
      return jsonError(500, 'AI backend error: ' + m, origin);
    }

    let text = (result && result.response) || '';
    text = text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();
    const usage = result && result.usage;
    const model = body.model || MODEL;

    if (wantsStream) {
      return new Response(anthropicSSE(text, model, usage), {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          ...corsHeaders(origin),
        },
      });
    }
    return new Response(
      JSON.stringify({
        id: 'msg_modrek', type: 'message', role: 'assistant', model,
        content: [{ type: 'text', text }],
        stop_reason: 'end_turn', stop_sequence: null,
        usage: {
          input_tokens: (usage && usage.prompt_tokens) || 0,
          output_tokens: (usage && usage.completion_tokens) || 0,
        },
      }),
      { headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } }
    );
  },
};
