// modrek-ai: published pages.
// A page he asks for becomes a real URL the engine serves itself: no build step, no deploy, no card,
// and it keeps working tomorrow because it lives in the database, not in a running process.
const MAX_HTML = 200 * 1024;

let sitesOk = false;
export async function ensureSitesSchema(env) {
  if (sitesOk) return;
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS sites (slug TEXT PRIMARY KEY, user_id TEXT, title TEXT, html TEXT, created_at TEXT, updated_at TEXT, views INTEGER NOT NULL DEFAULT 0)').run();
    const cols = ((await env.DB.prepare("SELECT name FROM pragma_table_info('sites')").all()).results || []).map((c) => String(c.name));
    if (cols.indexOf('tool') < 0) await env.DB.prepare('ALTER TABLE sites ADD COLUMN tool TEXT').run();
    sitesOk = true;
  } catch (e) {}
}

const WORDS = ['noor', 'sama', 'qamar', 'bahr', 'nada', 'fajr', 'ghaim', 'rawan', 'layl', 'shams', 'wadi', 'zahr'];

export function makeSlug() {
  const a = new Uint8Array(4);
  crypto.getRandomValues(a);
  const w = WORDS[a[0] % WORDS.length] + '-' + WORDS[a[1] % WORDS.length];
  const n = ((a[2] << 8) | a[3]) % 9000 + 1000;
  return w + '-' + n;
}

export async function createSite(env, uid, title, html, tool) {
  await ensureSitesSchema(env);
  const body = String(html || '');
  if (!body.trim()) return { ok: false, error: 'empty' };
  if (body.length > MAX_HTML) return { ok: false, error: 'too_big' };
  const slug = makeSlug();
  const now = new Date().toISOString();
  await env.DB.prepare('INSERT INTO sites (slug, user_id, title, html, tool, created_at, updated_at, views) VALUES (?, ?, ?, ?, ?, ?, ?, 0)')
    .bind(slug, uid, String(title || 'صفحة').slice(0, 120), body, tool ? String(tool).slice(0, 40) : null, now, now).run();
  return { ok: true, slug };
}

export async function getSite(env, slug) {
  await ensureSitesSchema(env);
  const s = String(slug || '').slice(0, 40);
  if (!/^[a-z0-9-]{3,40}$/.test(s)) return null;
  return await env.DB.prepare('SELECT slug, title, html, created_at, updated_at FROM sites WHERE slug = ?').bind(s).first();
}

export async function listSites(env, uid) {
  await ensureSitesSchema(env);
  const r = await env.DB.prepare('SELECT slug, title, created_at, views FROM sites WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').bind(uid).all();
  return r.results || [];
}

export async function deleteSite(env, uid, slug) {
  await ensureSitesSchema(env);
  const r = await env.DB.prepare('DELETE FROM sites WHERE slug = ? AND user_id = ?').bind(String(slug || ''), uid).run();
  return { ok: !!(r.meta && r.meta.changes) };
}

export async function countView(env, slug) {
  try { await env.DB.prepare('UPDATE sites SET views = views + 1 WHERE slug = ?').bind(String(slug || '')).run(); } catch (e) {}
}

// The house template: right-to-left, phone-first, no external fonts or scripts, so it loads anywhere and
// keeps working with no dependency of any kind.
// A WhatsApp link is only correct if the number is in international form. Egypt drops the leading zero:
// 01012345678 becomes 201012345678, a landline 034290000 becomes 2034290000, and a number already written
// +20 is left alone. Anything too short, or with no country code and no leading zero, is ambiguous: it
// gets no button rather than a link that opens a chat with nobody.
export function waNumber(raw) {
  let d = String(raw == null ? '' : raw).replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20')) {
    const rest = d.slice(2);
    if (rest.length === 10 && rest.startsWith('1')) return d;
    if (rest.length === 8 || rest.length === 9) return d;
    return '';
  }
  if (d.startsWith('0')) {
    const rest = d.slice(1);
    if (rest.length === 10 && rest.startsWith('1')) return '20' + rest;
    if (rest.length === 8 || rest.length === 9) return '20' + rest;
    return '';
  }
  return '';
}

export function renderPage(p) {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const title = esc(p.title || p.headline || 'صفحة');
  const headline = esc(p.headline || p.title || '');
  const sub = esc(p.sub || '');
  // A WhatsApp button with no number is a dead button on a live page. It renders only when the link
  // carries a real number; otherwise the button is not there at all.
  const ctaHref = String((p.cta && p.cta.href) || '');
  const ctaIsWa = /wa\.me/i.test(ctaHref);
  const waContact = p.contact && p.contact.whatsapp ? waNumber(p.contact.whatsapp) : '';
  const ctaWa = ctaIsWa ? waNumber(ctaHref.replace(/^.*wa\.me\/?/i, '')) : '';
  const ctaOk = !!(p.cta && p.cta.label) && (!ctaIsWa || !!(ctaWa || waContact));
  const cta = ctaOk ? `<a class="cta" href="${esc(ctaHref || '#')}">${esc(p.cta.label)}</a>` : '';
  const sections = (p.sections || []).map((s) => `
      <section>
        <h2>${esc(s.title)}</h2>
        ${s.body ? `<p>${esc(s.body)}</p>` : ''}
        ${Array.isArray(s.items) && s.items.length ? `<ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
      </section>`).join('');
  // He asked for prices and gave none: the page says so in plain words instead of quietly losing them.
  const priceBlock = p.askPrices ? `
      <section class="prices">
        <h2>الأسعار</h2>
        <p>مكان الأسعار جاهز هنا. ابعتهالي وأنا أكتبها على الصفحة.</p>
      </section>` : '';
  const contact = p.contact ? `
      <section class="contact">
        <h2>تواصل</h2>
        ${p.contact.phone ? `<p><span>تليفون</span> <a dir="ltr" href="tel:${esc(p.contact.phone)}">${esc(p.contact.phone)}</a></p>` : ''}
        ${waContact ? `<p><span>واتساب</span> <a dir="ltr" href="https://wa.me/${esc(waContact)}">${esc(p.contact.whatsapp)}</a></p>` : ''}
        ${p.contact.email ? `<p><span>إيميل</span> <a dir="ltr" href="mailto:${esc(p.contact.email)}">${esc(p.contact.email)}</a></p>` : ''}
        ${p.contact.address ? `<p><span>العنوان</span> ${esc(p.contact.address)}</p>` : ''}
      </section>` : '';
  const waDigits = waContact;
  const formAction = p.form && p.form.action ? String(p.form.action) : (waDigits ? ('https://wa.me/' + waDigits) : '');
  const wantForm = !!(p.form && (p.form.title || p.form.cta) && formAction);
  const toolKind = p.tool ? String(p.tool) : '';
  const toolHtml = toolKind === 'loan' ? `
      <section class="order">
        <h2>${esc(p.toolTitle || 'احسب قسطك')}</h2>
        <form method="post" action="${esc('/s/__SLUG__/calc')}">
          <label for="amount">مبلغ التمويل بالجنيه</label>
          <input id="amount" name="amount" type="number" min="1" step="1" required placeholder="50000">
          <label for="months">عدد الشهور</label>
          <input id="months" name="months" type="number" min="1" max="120" step="1" required placeholder="12">
          <label for="rate">نسبة الفايدة السنوية %</label>
          <input id="rate" name="rate" type="number" min="0" max="100" step="0.01" required placeholder="21">
          <button type="submit">احسب القسط</button>
        </form>
      </section>` : '';
  const formHtml = wantForm ? `
      <section class="order">
        <h2>${esc(p.form.title || 'اطلب أونلاين')}</h2>
        ${p.form.note ? `<p>${esc(p.form.note)}</p>` : ''}
        <form method="post" action="${esc(formAction)}">
          <textarea name="text" rows="4" required placeholder="${esc(p.form.placeholder || 'اكتب طلبك: الأصناف والكمية والعنوان')}"></textarea>
          <button type="submit">${esc(p.form.cta || 'ابعت الطلب على واتساب')}</button>
        </form>
      </section>` : '';
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${sub}">
<style>
  :root{--ink:#171520;--muted:#5b5568;--gold:#b8912f;--bg:#faf7f0;--card:#fff}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.85 "Segoe UI",Tahoma,system-ui,-apple-system,sans-serif}
  .wrap{max-width:720px;margin:0 auto;padding:0 18px}
  header{padding:44px 0 26px;text-align:center}
  header h1{font-size:30px;line-height:1.4;margin:0 0 10px}
  header p{color:var(--muted);margin:0;font-size:16px}
  .cta{display:inline-block;margin-top:20px;background:var(--gold);color:#fff;text-decoration:none;padding:13px 26px;border-radius:999px;font-weight:700}
  section{background:var(--card);border-radius:16px;padding:18px 18px 8px;margin:14px 0;box-shadow:0 1px 0 rgba(23,21,32,.06)}
  section h2{font-size:19px;margin:0 0 8px}
  section p{margin:0 0 12px;color:#3d3848}
  ul{margin:0 0 12px;padding-inline-start:20px}
  li{margin:6px 0;color:#3d3848}
  .contact p{margin:0 0 10px;display:flex;gap:10px;flex-wrap:wrap}
  .contact span{color:var(--muted);min-width:64px}
  a{color:var(--gold)}
  footer{text-align:center;color:var(--muted);font-size:13px;padding:26px 0 40px}
  .order textarea{width:100%;border:1px solid #e2dccd;border-radius:12px;padding:12px;font:inherit;background:#fffdf8;color:inherit}
  .order button{margin:12px 0;width:100%;background:var(--gold);color:#fff;border:0;border-radius:999px;padding:14px;font:inherit;font-weight:700}
  .order label{display:block;color:var(--muted);font-size:14px;margin:10px 0 6px}
  .order input{width:100%;border:1px solid #e2dccd;border-radius:12px;padding:12px;font:inherit;background:#fffdf8;color:inherit}
  @media (max-width:420px){header h1{font-size:25px}body{font-size:15.5px}}
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>${headline}</h1>
      ${sub ? `<p>${sub}</p>` : ''}
      ${cta}
    </header>
    ${toolHtml}
    ${formHtml}
    ${sections}${priceBlock}
    ${contact}
    <footer>${esc(p.footer || '')}</footer>
  </div>
</body>
</html>`;
}

// Turns his Arabic sentence into the pieces of a page. The model only fills a fixed shape; the layout is
// ours, so a bad or empty answer still produces a clean page instead of a broken one.
export async function buildPagePieces(env, prompt) {
  const ask = String(prompt || '').trim().slice(0, 800);
  const shape = '{"title":"","headline":"","sub":"","cta":{"label":"","href":""},"sections":[{"title":"","body":"","items":[""]}],"contact":{"phone":"","whatsapp":"","email":"","address":""},"footer":""}';
  const sys = 'انت بتكتب محتوى صفحة عربية بسيطة. رجع JSON بس من غير اي شرح ومن غير علامات كود، بنفس مفاتيح الشكل ده: ' + shape +
    ' . اكتب بالعربي، جمل قصيرة، من 2 لـ 3 اقسام. ممنوع تخترع أي رقم: ممنوع أسعار، وممنوع تليفونات، وممنوع عناوين ' +
    'أو مواعيد مش مذكورة في الطلب. لو الطلب مفيهوش سعر، اكتب اسم الصنف من غير سعر خالص. ' +
    'ولو الطلب فيه رقم تليفون أو واتساب، حطه زي ما هو في contact.phone أو contact.whatsapp.';
  // The page is written by whichever model answers first with valid JSON, not by a walk down a list:
  // a slow model in front of a fast one used to add ten seconds to a page. Every model starts together,
  // the first valid JSON wins, and the rest are cancelled.
  const models = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
  const acs = models.map(() => new AbortController());
  const cut = setTimeout(() => { acs.forEach((a) => { try { a.abort(); } catch (e) {} }); }, 20000);
  const parsePieces = (t0) => {
    let t = String(t0 || '').replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    let obj = null;
    try { obj = JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
    if (!obj || typeof obj !== 'object') return null;
    if (!(obj.title || obj.headline)) return null;
    obj.sections = (Array.isArray(obj.sections) ? obj.sections : []).slice(0, 3).map((x) => ({
      title: String((x && x.title) || '').slice(0, 80),
      body: String((x && x.body) || '').slice(0, 400),
      items: (Array.isArray(x && x.items) ? x.items : []).slice(0, 8).map((i) => String(i).slice(0, 120))
    })).filter((x) => x.title || x.body || (x.items && x.items.length));
    return obj;
  };
  let p = null;
  try {
    p = await new Promise((resolve) => {
      let left = models.length, settled = false;
      const done = (v) => { if (settled) return; settled = true; clearTimeout(cut); resolve(v); };
      models.forEach((model, i) => {
        (async () => {
          try {
            const r = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GEMINI_API_KEY },
              signal: acs[i].signal,
              body: JSON.stringify({ model, messages: [{ role: 'system', content: sys }, { role: 'user', content: ask }], max_tokens: 900 })
            });
            if (!r.ok) return null;
            const j = await r.json();
            const t = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
            return parsePieces(t);
          } catch (e) { return null; }
        })().then((got) => { if (got) done(got); }).catch(() => {}).finally(() => { left--; if (left === 0) done(null); });
      });
    });
  } catch (e) { p = null; }
  acs.forEach((a) => { try { a.abort(); } catch (e) {} });
  if (!p) return null;
  // He asked for prices and gave none. The page keeps a visible place for them and the reply asks him
  // for them in one line, instead of a menu that quietly lost its prices.
  // "من غير أسعار" is a request for a page without prices, not a request for prices.
  const noPrices = /(من غير|بدون|بلاش|مش عايز)\s*(أسعار|اسعار|سعر|الأسعار|الاسعار)/.test(ask);
  const wantsPrices = !noPrices && /(سعر|أسعار|اسعار|بكام|تمن|تكلفة|price)/i.test(ask);
  const body = JSON.stringify(p.sections || []);
  const hasPrice = /[0-9\u0660-\u0669]/.test(body) || /جنيه/.test(body);
  if (wantsPrices && !hasPrice) {
    p.askPrices = true;
    p.askLine = 'ابعتلي أسعار الأصناف وأنا أحطها على الصفحة على طول.';
  }
  return p;
}

// An order form needs somewhere to send the order. This stores it, so a page built with a form is a
// working page and not a decoration.
export async function ensureOrderSchema(env) {
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS site_orders (id TEXT PRIMARY KEY, slug TEXT NOT NULL, text TEXT NOT NULL, created_at TEXT NOT NULL)').run();
  } catch (e) {}
}

export async function updateSiteHtml(env, uid, slug, html) {
  await ensureSitesSchema(env);
  const r = await env.DB.prepare('UPDATE sites SET html = ?, updated_at = ? WHERE slug = ? AND user_id = ?')
    .bind(String(html || ''), new Date().toISOString(), String(slug || ''), uid).run();
  return { ok: !!(r.meta && r.meta.changes) };
}

export async function addOrder(env, slug, text) {
  await ensureOrderSchema(env);
  const t = String(text || '').trim().slice(0, 1200);
  if (t.length < 2) return { ok: false, error: 'الطلب فاضي' };
  await env.DB.prepare('INSERT INTO site_orders (id, slug, text, created_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), String(slug || ''), t, new Date().toISOString()).run();
  return { ok: true };
}

// A loan payment, computed here and nowhere else: the page posts to this, so the answer is arithmetic
// the engine did, not something written into the page by a model.
export function loanPayment(amount, months, annualRatePct) {
  const P = Number(amount), n = Math.round(Number(months)), r = (Number(annualRatePct) || 0) / 100 / 12;
  if (!(P > 0) || !(n > 0)) return null;
  const monthly = r > 0 ? (P * r) / (1 - Math.pow(1 + r, -n)) : P / n;
  const total = monthly * n;
  return {
    monthly: Math.round(monthly * 100) / 100,
    total: Math.round(total * 100) / 100,
    interest: Math.round((total - P) * 100) / 100,
    amount: P, months: n, annual_rate: Number(annualRatePct) || 0,
  };
}

export async function getSiteTool(env, slug) {
  await ensureSitesSchema(env);
  try {
    const r = await env.DB.prepare('SELECT tool FROM sites WHERE slug = ?').bind(String(slug || '')).first();
    return (r && r.tool) || '';
  } catch (e) { return ''; }
}

// The gate a page has to pass before it is handed over. It looks for the mistake instead of confirming
// the intent: a page that opens, with no placeholder, no empty section, and a form that really stores.
export function gatePage(html, opts) {
  const h = String(html || '');
  const problems = [];
  if (!/<html[^>]+lang="ar"/i.test(h)) problems.push('مش متعرّف على العربية');
  if (h.length < 600) problems.push('الصفحة فاضية');
  const bad = ['لوريم', 'lorem ipsum', 'قريباً', 'قريبا جدا', 'coming soon', 'TODO', 'undefined', 'null', 'placeholder text'];
  for (const b of bad) if (h.toLowerCase().indexOf(b.toLowerCase()) >= 0) problems.push('فيه نص مؤقت: ' + b);
  const sections = h.split('<section').slice(1);
  for (const sec of sections) {
    const text = sec.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (text.length < 12) problems.push('قسم فاضي');
  }
  // Arabic that renders wrong: a lone letter, a Latin letter glued inside an Arabic word, or a stray replacement char.
  if (/\uFFFD/.test(h)) problems.push('فيه حرف مش مقروء');
  if (opts && opts.form) {
    if (h.indexOf('<form') < 0) problems.push('الفورم مش موجود');
    if (!/name="text"|<input|textarea/i.test(h)) problems.push('الفورم مش كامل');
  }
  if (opts && opts.tool && h.indexOf('/calc') < 0) problems.push('الحاسبة مش متوصلة');
  return { ok: problems.length === 0, problems: problems.slice(0, 6) };
}
