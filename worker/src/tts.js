// modrek-ai: neural text-to-speech. Free sources only.
// Primary: Microsoft Edge read-aloud neural voices (free consumer endpoint, same protocol as
// the open-source edge-tts client). Fallback: Gemini TTS on the free API key.
// Output is MP3 (edge) or WAV (gemini, PCM wrapped here).

const EDGE_TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_CHROMIUM = '143.0.3650.75';
const EDGE_WSS = 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=' +
  EDGE_TRUSTED_TOKEN + '&Sec-MS-GEC-Version=2-' + EDGE_CHROMIUM + '&Sec-MS-GEC=';
const EDGE_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' +
  EDGE_CHROMIUM.split('.')[0] + '.0.0.0 Safari/537.36 Edg/' + EDGE_CHROMIUM.split('.')[0] + '.0.0.0';
const WIN_EPOCH = 11644473600;

// ── Microsoft's modified SHA-256 variant + CS64 token (ported from edge-tts drm.py) ──
const M32 = 0xFFFFFFFF;
const SHA_INITIAL = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
const SHA_STATE = [4255104674, 2435071207, 3192492180, 3442351626, 1811967817, 79508907, 4272990180, 66059218];
const SHA_SCHEDULE = [3945054110, 358115615, 2696978146, 217723578, 2787307148, 3520959633, 3235718560, 4192668342, 4039316851, 1884868174, 1904797190, 15051571, 3529027680, 1920361828];
const SHA_K = [1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221, 3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580, 3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986, 2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895, 666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037, 2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344, 430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779, 1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298];
const SHA_BLOCK_K = SHA_K.slice(); SHA_BLOCK_K[14] = 3386640039;
const SHA_ADJ = 3386640039, SHA_S0ADJ = 94112640, SHA_S1ADJ = 758464;

const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
const sig0 = (x) => (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
const sig1 = (x) => (rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10)) >>> 0;
const SIG0 = (x) => (rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)) >>> 0;
const SIG1 = (x) => (rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)) >>> 0;

function shaRounds(state, words, firstRound) {
  let [a, b, c, d, e, f, g, h] = state;
  const K = firstRound === 14 ? SHA_BLOCK_K : SHA_K;
  for (let i = firstRound; i < 64; i++) {
    const t1 = (h + SIG1(e) + ((g ^ (e & (f ^ g))) >>> 0) + K[i] + words[i]) >>> 0;
    const t2 = (SIG0(a) + (((a & b) | (c & (a | b))) >>> 0)) >>> 0;
    h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
  }
  return [a, b, c, d, e, f, g, h];
}

function expandSchedule(words, firstWord) {
  for (let i = firstWord; i < 64; i++) {
    words.push((sig1(words[i - 2]) + words[i - 7] + sig0(words[i - 15]) + words[i - 16]) >>> 0);
  }
}

function shaInit(data) {
  // data: Uint8Array of at least 7 bytes (the first block is fixed except these bytes)
  const words = new Array(14).fill(0);
  words.push(((data[0] << 16) | (data[1] << 8) | data[2]) >>> 0);
  words.push(((data[3] << 24) | (data[4] << 16) | (data[5] << 8) | data[6]) >>> 0);
  for (let index = 16; index < 30; index++) {
    let value = SHA_SCHEDULE[index - 16];
    if (index - 2 >= 14) value += (index === 16 ? (sig1(words[index - 2]) ^ SHA_S1ADJ) : sig1(words[index - 2]));
    if (index - 7 >= 14) value += words[index - 7];
    if (index - 15 >= 14) value += (index === 29 ? (sig0(words[index - 15]) ^ SHA_S0ADJ) : sig0(words[index - 15]));
    words.push(value >>> 0);
  }
  words.push((sig1(words[28]) + words[23] + sig0(words[15]) + words[14] + SHA_ADJ - SHA_K[14]) >>> 0);
  expandSchedule(words, 31);
  const working = shaRounds(SHA_STATE, words, 14);
  return SHA_INITIAL.map((x, i) => (x + working[i]) >>> 0);
}

function shaVariantDigest(data) {
  if (data.length < 7) throw new Error('token salt too short');
  const length = 57 + data.length;
  const rest = data.slice(7);
  const padLen = ((55 - length) % 64 + 64) % 64;
  const padded = new Uint8Array(rest.length + 1 + padLen + 8);
  padded.set(rest, 0);
  padded[rest.length] = 0x80;
  const bitLen = length * 8;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(padded.length - 4, bitLen >>> 0, false);
  let state = shaInit(data.slice(0, 7));
  for (let off = 0; off < padded.length; off += 64) {
    const words = [];
    for (let i = 0; i < 16; i++) words.push(dv.getUint32(off + i * 4, false));
    expandSchedule(words, 16);
    const working = shaRounds(state, words, 0);
    state = state.map((x, i) => (x + working[i]) >>> 0);
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  state.forEach((w, i) => ov.setUint32(i * 4, w, false));
  return out;
}

// CS64 digest constants (ported from edge-tts drm.py)
const CS64_COEFF = [
  [0xE82E91B1, 0xB32700D0], [0x44DE24C6, 0x88DFF51D], [0x3BEB65BC, 0x29514038],
  [0xC89C5933, 0xB328CBDF], [0x8D1EC211, 0xD405B4D5], [0x314EF5D5, 0x26E55F3C],
  [0xE92491B1, 0x607801C6], [0xF0A5B9D5, 0x82B2C1FB], [0x06064CF3, 0xFA51A3DA],
  [0xDA79FA60, 0x207CC464], [0xBED20560, 0x3C3C74F3], [0x89F9C9F8, 0xD2D14B61],
  [0x35FA38C6, 0xBB04A2C1], [0xCB49E3C6, 0xC5626167],
];
const CS64_FACTOR = 0x82893933, CS64_ADJ0 = 0xF2F90B1A, CS64_ADJ1 = 0x0B1A0000;
const imul = Math.imul;

function rol16(v) { v >>>= 0; return ((v << 16) | (v >>> 16)) >>> 0; }

function wordsLe4Even(bytes) {
  const pad = (4 - (bytes.length % 4)) % 4;
  const words = [];
  for (let i = 0; i < bytes.length + pad; i += 4) {
    words.push(((bytes[i] || 0) | ((bytes[i + 1] || 0) << 8) | ((bytes[i + 2] || 0) << 16) | ((bytes[i + 3] || 0) << 24)) >>> 0);
  }
  if (words.length % 2) words.push(0);
  return words;
}

function cs64Digest(data, digest) {
  let keyA = (digest[0] | (digest[1] << 8) | (digest[2] << 16) | (digest[3] << 24)) >>> 0;
  let keyB = (digest[4] | (digest[5] << 8) | (digest[6] << 16) | (digest[7] << 24)) >>> 0;
  keyA |= 1; keyB |= 1;
  const factors = [imul(keyA, CS64_FACTOR) >>> 0, imul(keyB, CS64_FACTOR) >>> 0];
  const terms = CS64_COEFF.map((c, i) => imul(c[0], factors[i % 2]) >>> 0);
  const offsets = CS64_COEFF.map((c) => c[1]);
  const prefixed = new Uint8Array(1 + data.length);
  prefixed.set(data, 1);
  const words = wordsLe4Even(prefixed);
  words.forEach((word, index) => {
    let term = imul(word, index % 2 === 0 ? keyA : keyB) >>> 0;
    let offset = imul(rol16(word), index % 2 === 0 ? 0xEF0569FB : 0xC31713DB) >>> 0;
    if (index === 0) { term = (term + imul(CS64_ADJ0, factors[0])) >>> 0; offset = (offset + CS64_ADJ1) >>> 0; }
    terms.push(term);
    offsets.push(offset);
  });
  let swapAcc = 0, swapLast = 0, state = 0, acc = 0;
  for (let index = 0; index < terms.length; index += 2) {
    const x = terms[index], y = terms[index + 1];
    let t = rol16((offsets[index] + x) >>> 0);
    let q = imul(t, 0x76F50F34) >>> 0;
    swapAcc = (swapAcc + ((imul(rol16(q), 0xC3EFEA97) + q) >>> 0)) >>> 0;
    t = rol16((offsets[index + 1] + y) >>> 0);
    q = imul(t, 0x1881CE3C) >>> 0;
    swapLast = (imul(rol16(q), 0x35BD1EC9) + q) >>> 0;
    swapAcc = (swapAcc + swapLast) >>> 0;
    state = (imul(state, keyA) + x) >>> 0;
    state = imul(rol16(state), 0xCF98B111) >>> 0;
    state = imul(rol16(state), 0x87085B9F) >>> 0;
    state = imul(rol16(state), 0x12CEB96D) >>> 0;
    state = imul(rol16(state), 0x257E1D83) >>> 0;
    acc = (acc + state) >>> 0;
    t = (imul(state, keyB) + y) >>> 0;
    t = imul(rol16(t), 0xA27416F5) >>> 0;
    t = imul(rol16(t), 0xD38396FF) >>> 0;
    state = imul(rol16(imul(rol16(t), 0x7C932B89) >>> 0), 0xBFA49F69) >>> 0;
    acc = (acc + state) >>> 0;
  }
  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}

function hexUpper(buf) {
  return Array.from(buf).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

async function edgeGec() {
  let ticks = Math.floor(Date.now() / 1000) + WIN_EPOCH;
  ticks -= ticks % 300;
  ticks *= 1e7;
  const data = new TextEncoder().encode(String(ticks) + EDGE_TRUSTED_TOKEN);
  const digest = shaVariantDigest(data);
  const [c1, c2] = cs64Digest(data, digest);
  const cs = new Uint8Array(8);
  const cv = new DataView(cs.buffer);
  cv.setUint32(0, c1, true);
  cv.setUint32(4, c2, true);
  return hexUpper(cs) + '-' + hexUpper(digest);
}

function uuidNoDash() {
  return crypto.randomUUID().replace(/-/g, '');
}

function jsDate() {
  // "Fri Dec 04 2026 09:52:00 GMT+0000 (Coordinated Universal Time)"
  const d = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n) => String(n).padStart(2, '0');
  return days[d.getUTCDay()] + ' ' + mons[d.getUTCMonth()] + ' ' + p(d.getUTCDate()) + ' ' + d.getUTCFullYear() +
    ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()) + ' GMT+0000 (Coordinated Universal Time)';
}

function xmlEscape(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export async function edgeTts(text, voice, format) {
  const outFmt = String(format || 'audio-24khz-48kbitrate-mono-mp3');
  const gec = await edgeGec();
  const url = EDGE_WSS + encodeURIComponent(gec) + '&ConnectionId=' + uuidNoDash();
  const resp = await fetch(url, {
    headers: {
      Upgrade: 'websocket',
      'User-Agent': EDGE_UA,
      Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      Pragma: 'no-cache',
      'Cache-Control': 'no-cache',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (resp.status !== 101 || !resp.webSocket) throw new Error('edge tts handshake ' + resp.status);
  const ws = resp.webSocket;
  ws.accept();
  const chunks = [];
  let chainQ = Promise.resolve();
  const result = await new Promise((resolve, reject) => {
    let settled = false;
    const fin = (err) => {
      if (settled) return;
      settled = true;
      chainQ.then(() => {
        clearTimeout(to);
        try { ws.close(); } catch (e) {}
        if (err && !chunks.length) reject(err); else resolve();
      });
    };
    const to = setTimeout(() => { try { ws.close(); } catch (e) {} reject(new Error('edge tts timeout')); }, 15000);
    const cfg = 'X-Timestamp:' + jsDate() + '\r\n' +
      'Content-Type:application/json; charset=utf-8\r\n' +
      'Path:speech.config\r\n\r\n' +
      '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},' +
      '"outputFormat":"' + outFmt + '"}}}}';
    ws.send(cfg);
    const ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>" +
      "<voice name='" + voice + "'><prosody pitch='+0Hz' rate='+0%' volume='+0%'>" + xmlEscape(text) +
      '</prosody></voice></speak>';
    ws.send('X-RequestId:' + uuidNoDash() + '\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:' + jsDate() + 'Z\r\nPath:ssml\r\n\r\n' + ssml);
    ws.addEventListener('message', (ev) => {
      if (typeof ev.data === 'string') {
        try {
          const idx = ev.data.indexOf('\r\n\r\n');
          const head = idx >= 0 ? ev.data.slice(0, idx) : ev.data;
          if (/^Path:turn\.end$/m.test(head)) fin(null);
        } catch (e) { /* ignore */ }
        return;
      }
      chainQ = chainQ.then(async () => {
        try {
          const raw = ev.data && typeof ev.data.arrayBuffer === 'function' ? await ev.data.arrayBuffer() : ev.data;
          const buf = new Uint8Array(raw);
          if (buf.length < 2) return;
          const hlen = (buf[0] << 8) | buf[1];
          const head = new TextDecoder().decode(buf.slice(2, 2 + hlen));
          if (!/^Path:audio$/m.test(head)) return;
          if (!/^Content-Type:audio\/(mpeg|ogg|webm)$/m.test(head)) return;
          const body = buf.slice(2 + hlen);
          if (body.length) chunks.push(body);
        } catch (e) { /* ignore malformed frame */ }
      });
    });
    ws.addEventListener('error', () => fin(new Error('edge tts ws error')));
    ws.addEventListener('close', () => fin(chunks.length ? null : new Error('edge tts closed without audio')));
  }).then(() => {
    if (!chunks.length) throw new Error('edge tts: no audio');
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.length; }
    const head = out.slice(0, 4);
    const mime = head[0] === 0x4F && head[1] === 0x67 && head[2] === 0x67 && head[3] === 0x53 ? 'audio/ogg'
      : (head[0] === 0x1A && head[1] === 0x45) ? 'audio/webm' : 'audio/mpeg';
    return { bytes: out, mime };
  });
  return result;
}

function pcmToWav(pcm, sampleRate) {
  const hdr = new ArrayBuffer(44);
  const v = new DataView(hdr);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ws(36, 'data'); v.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length);
  out.set(new Uint8Array(hdr), 0); out.set(pcm, 44);
  return out;
}

function b64ToBytes(b64) {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

let GEM_LAST_ERR = '';
async function geminiTtsModel(env, model, text, voiceName, styleLine) {
  // A style line concatenated into the text is READ ALOUD by this model: the transcript came back as the
  // instruction followed by the sentence. So the style goes in the system instruction, and the prompt
  // carries only the words to speak.
  // systemInstruction is rejected by this endpoint (400), and a style line inside the prompt is spoken
  // aloud. So the style is not sent at all: the voice itself carries the character.
  const si = {};
  const bodies = [
    // classic generateContent speech schema
    {
      ...si,
      contents: [{ parts: [{ text }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } },
    },
    // newer speech_config array schema
    {
      input: [{ text }],
      generation_config: { speech_config: [{ voice: voiceName }], response_format: { mime_type: 'audio/wav' } },
    },
  ];
  let bi = -1;
  GEM_LAST_ERR = '';
  for (const body of bodies) {
    bi++;
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) { let m = 'body' + bi + ' http ' + r.status; try { m += ' ' + String(await r.text()).slice(0, 120); } catch (e) {} GEM_LAST_ERR = (GEM_LAST_ERR ? GEM_LAST_ERR + ' || ' : '') + m; continue; }
      const j = await r.json();
      // classic shape
      let parts = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
      if (parts) {
        for (const p of parts) {
          const d = p && (p.inlineData || p.inline_data);
          if (d && d.data) {
            const bytes = b64ToBytes(d.data);
            const mime = d.mimeType || d.mime_type || '';
            if (/wav/i.test(mime)) return { bytes, mime: 'audio/wav' };
            const rate = (mime.match(/rate=(\d+)/) || [])[1] || '24000';
            return { bytes: pcmToWav(bytes, Number(rate)), mime: 'audio/wav' };
          }
        }
      }
      // interactions-style shape: steps[].content[].data
      const steps = j && j.steps;
      if (steps) {
        for (const s of steps) {
          for (const c of (s && s.content) || []) {
            if (c && c.data && typeof c.data === 'string') {
              const bytes = b64ToBytes(c.data);
              if (bytes[0] === 0x52 && bytes[1] === 0x49) return { bytes, mime: 'audio/wav' };
              return { bytes: pcmToWav(bytes, 24000), mime: 'audio/wav' };
            }
          }
        }
      }
    } catch (e) { /* try next shape/model */ }
  }
  return null;
}

// The product voice, chosen by the owner and not to be changed without his word: a deep masculine
// Egyptian voice with its style line. The female Egyptian voice is out; the male edge voice is the only
// fallback. If both fail, the caller sends text with no audio.
const PRODUCT_VOICE_AR = 'Algenib';
// Measured: any style line put in front of the text is SPOKEN by this model (a 35-character line came out
// at 18.9 seconds with the line, 2.3 seconds without it). So the style lives in the voice choice only, and
// the text is sent clean. The owner's style wording is kept here for the record, not sent.
const STYLE_AR = 'Deep, masculine Egyptian Arabic voice, low and textured with a calm unhurried pace, warm and direct like a friend talking on the phone, clearly Egyptian colloquial and not formal MSA. ';
const STYLE_AR_WANTED = 'deep, masculine Egyptian Arabic voice, low and textured, calm unhurried pace, warm and direct like a friend on the phone, clearly Egyptian colloquial and not formal MSA';
const TTS_VOICES = { ar: 'ar-EG-ShakirNeural', en: 'en-US-EmmaNeural' };
const GEMINI_TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];

export async function synthSpeech(env, text, lang, opts) {
  const askedV = String((opts && opts.voice) || '').trim();
  // A caller that needs a container it can hand on (the Telegram bot: voice notes take OGG/OPUS, MP3 or
  // M4A, never WAV) asks for mp3 and gets the engine that produces it first, with a second try because
  // that engine occasionally closes a connection without sending audio.
  if (String((opts && opts.format) || '').toLowerCase() === 'mp3') {
    const mVoice = /Neural$/.test(askedV) ? askedV : ((lang === 'ar' ? String(env.TTS_VOICE_AR || '') : String(env.TTS_VOICE_EN || '')) || (lang === 'ar' ? TTS_VOICES.ar : TTS_VOICES.en));
    for (let i = 0; i < 2; i++) {
      try {
        const r = await edgeTts(text, mVoice);
        if (r && r.bytes.length > 200) return { bytes: r.bytes, mime: r.mime || 'audio/mpeg', engine: 'edge:' + mVoice };
      } catch (e) {
      }
      if (i === 0) await new Promise((res) => setTimeout(res, 300));
    }
  }
  const namedGem = /^[A-Z][a-z]+$/.test(askedV) ? askedV : '';
  // Arabic goes to the product voice first: the named Gemini voice with its style line on every call.
  const gemVoice = namedGem || PRODUCT_VOICE_AR; // one product voice, whatever the language
  if (gemVoice && env.GEMINI_API_KEY) {
    const styleLine = ''; // measured: any line here is read aloud
    // The owner's voice is not to be swapped, so the product voice gets two more tries with a short gap
    // before anything falls back. Every fallback is logged with its reason and counted.
    let why = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      for (const m of GEMINI_TTS_MODELS) {
        try {
          const r = await geminiTtsModel(env, m, String(text || ''), gemVoice, styleLine);
          if (r && r.bytes.length > 200) return { bytes: r.bytes, mime: r.mime, engine: 'gemini:' + m + ':' + gemVoice };
          why = 'empty';
        } catch (e) { why = String((e && e.message) || e).slice(0, 140); }
      }
      if (attempt < 2) await new Promise((res) => setTimeout(res, 500));
    }
    // No audio is a smaller betrayal than a different voice: the owner said never change it, so the
    // product voice failing means text only, and the caller says so in the answer.
    console.log(JSON.stringify({ mz_tts_fallback: { voice: gemVoice, tries: 3, reason: why || 'unknown', gemini: String(GEM_LAST_ERR).slice(0, 160), result: 'text_only' } }));
    return null;
  }
  // 1) Edge neural voices (free, no key, Egyptian Arabic available)
  // The voice is one setting: TTS_VOICE_AR / TTS_VOICE_EN in wrangler vars, and a caller may name a
  // full neural voice (ar-EG-ShakirNeural) to override it for one request.
  const asked = askedV;
  const voice = /Neural$/.test(asked)
    ? asked
    : ((lang === 'ar' ? String(env.TTS_VOICE_AR || '') : String(env.TTS_VOICE_EN || '')) || (lang === 'ar' ? TTS_VOICES.ar : TTS_VOICES.en));
  try {
    const r = await edgeTts(text, voice);
    if (r && r.bytes.length > 200) return { bytes: r.bytes, mime: r.mime, engine: 'edge:' + voice };
  } catch (e) { /* fall through to Gemini TTS */ }
  // 2) Gemini TTS on the free API key
  if (env.GEMINI_API_KEY) {
    const gv = namedGem || (lang === 'ar' ? PRODUCT_VOICE_AR : 'Puck');
    for (const m of GEMINI_TTS_MODELS) {
      try {
        const r = await geminiTtsModel(env, m, text, gv, '');
        if (r && r.bytes.length > 200) return { bytes: r.bytes, mime: r.mime, engine: 'gemini:' + m };
      } catch (e) { /* next */ }
    }
  }
  return null;
}
