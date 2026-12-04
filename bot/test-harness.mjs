// Runs the bot worker in Node with Telegram and the engine stubbed, so the new
// paths can be proven without touching his live chat.
import bot from './index.mjs';

const calls = [];
const kv = new Map();
const env = {
  TG_TOKEN: 'TESTTOKEN', TG_SECRET: 'tgsecret', BOT_SECRET: 'botsecret',
  ADMIN_CHAT: '42', ALLOWED_CHATS: '42',
  ENGINE_URL: 'https://engine.test',
  TG: {
    async get(k){ return kv.has(k) ? kv.get(k) : null },
    async put(k,v){ kv.set(k,v); throw new Error('KV put() limit exceeded for the day') },
    async delete(k){ kv.delete(k) }
  },
};

const FILES_REPLY = 'حاضر، عملتلك الموقع.\n<<<FILE:index.html>>>\n<!DOCTYPE html>\n<html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>مطعم</title></head>\n<body><h1>مطعم النيل</h1></body></html>\n<<<END>>>\n<<<FILE:style.css>>>\nh1{color:#8b1e1e}\n<<<END>>>\nاتفضل، جاهز.';

globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u.includes('api.telegram.org') && u.includes('/file/bot')) {
    return new Response(new Uint8Array(4000), { headers: { 'content-type': 'audio/ogg' } });
  }
  if (u.includes('api.telegram.org') && u.endsWith('/getFile')) {
    calls.push({ method: 'getFile' });
    return new Response(JSON.stringify({ ok: true, result: { file_path: 'documents/file_1.pdf' } }), { headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('api.telegram.org')) {
    const method = u.split('/').pop();
    if (init.body instanceof FormData) {
      const name = init.body.get('document')?.name || '';
      const size = init.body.get('document')?.size || 0;
      calls.push({ method, name, size });
    } else {
      let payload = {};
      try { payload = JSON.parse(init.body || '{}') } catch {}
      calls.push({ method, text: payload.text || '', chat_id: payload.chat_id });
    }
    return new Response(JSON.stringify({ ok: true, result: { message_id: calls.length } }), { headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('/v1/messages')) {
    const body = JSON.parse(init.body || '{}');
    const lastU = String((body.messages || []).slice(-1)[0] && (body.messages || []).slice(-1)[0].content || '');
    const shortReply = /تمام الدنيا/.test(lastU) || /قولي حاجة قصيرة/.test(lastU);
    calls.push({ method: 'ENGINE', model: body.model, build: !!body.build, max_tokens: body.max_tokens, deep: !!body.deep, hasMemory: /ذاكرة المستخدم/.test(body.system || ''), sysHead: (body.system||'').slice(-120) });
    return new Response(JSON.stringify({ content: [{ type: 'text', text: shortReply ? 'الدنيا تمام، وأنا جاهز لأي حاجة.' : FILES_REPLY }] }), { headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('/bot/memory/extract')) {
    calls.push({ method: 'MEM_EXTRACT' });
    return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('/v1/transcribe')) {
    calls.push({ method: 'TRANSCRIBE' });
    return new Response(JSON.stringify({ text: 'قولي حاجة قصيرة عن يومك' }), { headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('/v1/doc')) {
    calls.push({ method: 'DOC' });
    return new Response(JSON.stringify({ text: 'الملف: عقد إيجار، المدة سنة، الإيجار ٤٥٠٠ جنيه شهرياً.' }), { headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('api.telegram.org') && u.includes('/file/bot')) {
    return new Response(new Uint8Array(4000), { headers: { 'content-type': 'application/pdf' } });
  }
  if (u.includes('/v1/tts')) {
    calls.push({ method: 'TTS' });
    return new Response(new Uint8Array(2048), { headers: { 'content-type': 'audio/mpeg' } });
  }
  if (u.includes('/bot/memory')) {
    calls.push({ method: 'MEM_READ' });
    return new Response(JSON.stringify({ facts: ['بيشتغل على مشروع اسمه مدرك', 'بيسكن في الإسكندرية'] }), { headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('/v1/vision')) {
    calls.push({ method: 'VISION' });
    return new Response(JSON.stringify({ text: 'الصورة فيها قطة على كرسي.' }), { headers: { 'content-type': 'application/json' } });
  }
  return new Response('{}', { headers: { 'content-type': 'application/json' } });
};

async function send(text, extra = {}) {
  const update = { update_id: Math.floor(Math.random() * 1e9), message: { message_id: 1, chat: { id: 42 }, text, ...extra } };
  const req = new Request('https://bot.test/', {
    method: 'POST',
    headers: { 'X-Telegram-Bot-Api-Secret-Token': 'tgsecret', 'content-type': 'application/json' },
    body: JSON.stringify(update),
  });
  await bot.fetch(req, env, { waitUntil() {} });
  return calls.splice(0);
}

const show = (label, rows) => {
  console.log('\n== ' + label);
  for (const r of rows) console.log('   ' + JSON.stringify(r));
};

show('project request: اعملي موقع لمطعم', await send('اعملي موقع لمطعم'));
show('/model max', await send('/model max'));
show('/model (show current)', await send('/model'));
show('normal question WITH KV writes failing', await send('من انت؟'));
show('normal question', await send('ايه أسرع طريقة أتعلم بيها بايثون؟'));
show('/voice on', await send('/voice on'));
show('question with voice on', await send('قولي حاجة قصيرة'));
show('/voice', await send('/voice'));
show('/research أفضل مصادر لتعلم البرمجة', await send('/research أفضل مصادر لتعلم البرمجة'));
show('document sent', await send('', { document: { file_id: 'F1', file_name: 'contract.pdf', mime_type: 'application/pdf', file_size: 4000 } }));
show('VOICE note in (default: voice note back)', await send('', { voice: { file_id: 'V1', duration: 2 } }));
show('/voice off then voice note in', await send('/voice off'));
show('voice note in with voice off', await send('', { voice: { file_id: 'V2', duration: 2 } }));
show('/voice', await send('/voice'));
console.log('\nKV mdl:42 =', kv.get('mdl:42'));
