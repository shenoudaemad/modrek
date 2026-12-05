// Payment decision email: one message to the customer when a request is approved or rejected.
// The decision never depends on the email: it is written to an outbox row in the same request and a cron
// drain retries it a few times. Nothing internal goes in the body: no Vodafone number, no transaction
// reference, no admin name, no worker or route detail.

let schemaOk = false;
export async function ensureEmailSchema(env) {
  if (schemaOk) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS email_outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, to_email TEXT, kind TEXT, plan TEXT, amount INTEGER, reason TEXT, status TEXT NOT NULL DEFAULT 'queued', attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER, last_error TEXT, created_at INTEGER, sent_at INTEGER, provider_id TEXT)").run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_email_outbox_due ON email_outbox(status, next_at)').run();
    const ch = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('email_outbox') WHERE name = 'channel'").first();
    if (!ch) await env.DB.prepare("ALTER TABLE email_outbox ADD COLUMN channel TEXT NOT NULL DEFAULT 'email'").run();
    schemaOk = true;
  } catch (e) { /* concurrent isolate */ }
}

const BENEFITS = {
  pro: ['ردود أكتر كل يوم (٥٠ بدل ٢٥)', 'تحليل الملفات والصور والإجابة منها', 'القراءة بصوت عالي', 'ذاكرة محادثة أطول'],
  max: ['ردود بلا حد يومي', 'توليد الصور بأعلى جودة', 'مساعد الكود للمهام الطويلة', 'الوضع الصوتي الكامل', 'أولوية في الطابور', 'ملخص أسبوعي'],
};
const TIER_OF = { pro_monthly: 'pro', pro_yearly: 'pro', monthly: 'max', yearly: 'max' };
const PLAN_AR = { pro_monthly: 'Pro شهري', pro_yearly: 'Pro سنوي', monthly: 'Max شهري', yearly: 'Max سنوي' };

function esc(x) {
  return String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Subject and body for both cases. Kept in one place so the text a customer sees is reviewable here.
export function decisionEmail({ kind, plan, amount, reason, name, at }) {
  const planAr = PLAN_AR[plan] || plan || '';
  const tier = TIER_OF[plan] || 'pro';
  const who = String(name || '').trim();
  const hi = who ? 'أهلًا ' + who + '،' : 'أهلًا،';
  if (kind === 'submitted') {
    let when = '';
    try { when = new Date(Number(at) || Date.now()).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { when = ''; }
    const subject = 'استلمنا طلب اشتراكك في Modrek — ' + planAr;
    const text = [hi, '', 'وصلنا طلب الاشتراك بتاعك، وهو دلوقتي قيد المراجعة.', 'الباقة: ' + planAr, 'المبلغ: ' + amount + ' جنيه', when ? 'تاريخ الطلب: ' + when : '', '', 'التحويل بيتراجع يدوي، فالتفعيل مش فوري. أول ما يتراجع هتلاقي إيميل تاني بالنتيجة، وإشعار في التطبيق.', '', 'لو في حاجة مش واضحة، رد على الإيميل ده.', 'Modrek'].filter((x) => x !== '').join('\n');
    const html = '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;color:#1b1530;max-width:560px;margin:0 auto">'
      + '<p>' + esc(hi) + '</p>'
      + '<p>وصلنا طلب الاشتراك بتاعك، وهو دلوقتي قيد المراجعة.</p>'
      + '<table dir="rtl" style="border-collapse:collapse;margin:12px 0"><tr><td style="padding:4px 12px;color:#6b6480">الباقة</td><td style="padding:4px 12px;font-weight:700">' + esc(planAr) + '</td></tr>'
      + '<tr><td style="padding:4px 12px;color:#6b6480">المبلغ</td><td style="padding:4px 12px;font-weight:700">' + esc(amount) + ' جنيه</td></tr>'
      + (when ? '<tr><td style="padding:4px 12px;color:#6b6480">تاريخ الطلب</td><td style="padding:4px 12px">' + esc(when) + '</td></tr>' : '')
      + '</table>'
      + '<p>التحويل بيتراجع يدوي، فالتفعيل مش فوري. أول ما يتراجع هتلاقي إيميل تاني بالنتيجة، وإشعار في التطبيق.</p>'
      + '<p style="color:#6b6480;font-size:13px">لو في حاجة مش واضحة، رد على الإيميل ده.</p>'
      + '<p style="color:#6b6480;font-size:13px;margin-bottom:0">Modrek</p></div>';
    return { subject, text, html };
  }
  if (kind === 'approved') {
    const subject = 'اشتراكك في Modrek اتفعّل — ' + planAr;
    const items = (BENEFITS[tier] || []).map((b) => '<li style="margin:6px 0">' + esc(b) + '</li>').join('');
    const text = [hi, '', 'استلمنا تحويلك واشتراكك في Modrek اتفعّل.', 'الباقة: ' + planAr, 'المبلغ: ' + amount + ' جنيه', '', 'اللي بقى متاح لك:', ...(BENEFITS[tier] || []).map((b) => '- ' + b), '', 'تلاقي كل ده في التطبيق على طول، من غير أي خطوة زيادة: افتح https://modrek.pages.dev/app وسجّل دخول بنفس الإيميل ده.', '', 'لو عندك أي استفسار، رد على الإيميل ده.', 'Modrek'].join('\n');
    const html = '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;color:#1b1530;max-width:560px;margin:0 auto">'
      + '<p>' + esc(hi) + '</p>'
      + '<p>استلمنا تحويلك واشتراكك في Modrek اتفعّل.</p>'
      + '<table dir="rtl" style="border-collapse:collapse;margin:12px 0"><tr><td style="padding:4px 12px;color:#6b6480">الباقة</td><td style="padding:4px 12px;font-weight:700">' + esc(planAr) + '</td></tr>'
      + '<tr><td style="padding:4px 12px;color:#6b6480">المبلغ</td><td style="padding:4px 12px;font-weight:700">' + esc(amount) + ' جنيه</td></tr></table>'
      + '<p style="margin-bottom:4px"><b>اللي بقى متاح لك:</b></p><ul style="padding-inline-start:20px;margin-top:0">' + items + '</ul>'
      + '<p>تلاقي كل ده في التطبيق على طول، من غير أي خطوة زيادة: افتح <a href="https://modrek.pages.dev/app">modrek.pages.dev/app</a> وسجّل دخول بنفس الإيميل ده.</p>'
      + '<p style="color:#6b6480;font-size:13px">لو عندك أي استفسار، رد على الإيميل ده.</p>'
      + '<p style="color:#6b6480;font-size:13px;margin-bottom:0">Modrek</p></div>';
    return { subject, text, html };
  }
  const why = String(reason || '').trim() || 'مقدرناش نتأكد من التحويل.';
  const subject = 'طلب الاشتراك في Modrek ما اتموافقش عليه — ' + planAr;
  const text = [hi, '', 'راجعنا طلب الاشتراك بتاعك، وما قدرناش نوافق عليه.', 'الباقة: ' + planAr, 'المبلغ: ' + amount + ' جنيه', 'السبب: ' + why, '', 'الاشتراك ما اتفعّلش، وما اتخصمش منك أي حاجة عن طريقنا.', 'لو التحويل اتبعت فعلًا، ابعت الطلب تاني من التطبيق وتأكد إن رقم المحفظة ورقم العملية صح، وهنراجعه من جديد.', '', 'لو في حاجة مش واضحة، رد على الإيميل ده.', 'Modrek'].join('\n');
  const html = '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;color:#1b1530;max-width:560px;margin:0 auto">'
    + '<p>' + esc(hi) + '</p>'
    + '<p>راجعنا طلب الاشتراك بتاعك، وما قدرناش نوافق عليه.</p>'
    + '<table dir="rtl" style="border-collapse:collapse;margin:12px 0"><tr><td style="padding:4px 12px;color:#6b6480">الباقة</td><td style="padding:4px 12px;font-weight:700">' + esc(planAr) + '</td></tr>'
    + '<tr><td style="padding:4px 12px;color:#6b6480">المبلغ</td><td style="padding:4px 12px;font-weight:700">' + esc(amount) + ' جنيه</td></tr>'
    + '<tr><td style="padding:4px 12px;color:#6b6480">السبب</td><td style="padding:4px 12px">' + esc(why) + '</td></tr></table>'
    + '<p>الاشتراك ما اتفعّلش، وما اتخصمش منك أي حاجة عن طريقنا.</p>'
    + '<p>لو التحويل اتبعت فعلًا، ابعت الطلب تاني من التطبيق وتأكد إن رقم المحفظة ورقم العملية صح، وهنراجعه من جديد.</p>'
    + '<p style="color:#6b6480;font-size:13px">لو في حاجة مش واضحة، رد على الإيميل ده.</p>'
    + '<p style="color:#6b6480;font-size:13px;margin-bottom:0">Modrek</p></div>';
  return { subject, text, html };
}

// Queue the message for a decision. Never throws: a mail problem cannot roll back an approval.
export async function queueDecisionEmail(env, { userId, kind, plan, amount, reason, at }) {
  try {
    await ensureEmailSchema(env);
    const u = await env.DB.prepare('SELECT email, name FROM users WHERE id = ?').bind(String(userId)).first();
    const to = u && String(u.email || '').trim();
    if (!to) return { queued: false, reason: 'no_email' };
    const stamp = Number(at) || Date.now();
    const r = await env.DB.prepare('INSERT INTO email_outbox (user_id, to_email, kind, plan, amount, reason, status, attempts, next_at, created_at, channel) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)')
      .bind(String(userId), to, String(kind), String(plan || ''), Number(amount) || 0, String(reason || '').slice(0, 300), 'queued', Date.now(), stamp, 'email').run();
    // WhatsApp is queued alongside the email whether or not a number exists yet: with no number or no
    // token it simply stays queued, so nothing fails and nothing is lost.
    let wa = null;
    try {
      const waPhone = await env.DB.prepare("SELECT 1 AS x FROM pragma_table_info('users') WHERE name = 'wa_phone'").first();
      const phone = waPhone ? (await env.DB.prepare('SELECT wa_phone FROM users WHERE id = ?').bind(String(userId)).first()) : null;
      const toPhone = phone && phone.wa_phone ? String(phone.wa_phone) : '';
      const w = await env.DB.prepare('INSERT INTO email_outbox (user_id, to_email, kind, plan, amount, reason, status, attempts, next_at, created_at, channel) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)')
        .bind(String(userId), toPhone, String(kind), String(plan || ''), Number(amount) || 0, String(reason || '').slice(0, 300), 'queued', Date.now(), stamp, 'whatsapp').run();
      wa = { id: (w.meta && w.meta.last_row_id) || null, to: toPhone || null };
    } catch (e) {}
    return { queued: true, id: (r.meta && r.meta.last_row_id) || null, to, whatsapp: wa };
  } catch (e) { return { queued: false, error: String(e).slice(0, 120) }; }
}

function senderAddress(env) {
  return String(env.EMAIL_FROM || 'Modrek <no-reply@modrek.pages.dev>');
}

// One provider call. Brevo first (a verified single sender address is enough, no domain needed), then
// Resend if that is what is configured. With no key the row stays queued and nothing is sent.
async function sendOne(env, row) {
  const msg = decisionEmail({ kind: row.kind, plan: row.plan, amount: row.amount, reason: row.reason, name: row.name, at: row.created_at });
  const brevo = String(env.BREVO_API_KEY || '');
  const resend = String(env.RESEND_API_KEY || '');
  if (brevo) {
    const from = String(env.EMAIL_FROM_ADDRESS || 'shenoudaemadofficialpage@gmail.com');
    const fromName = String(env.EMAIL_FROM_NAME || 'Modrek');
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': brevo, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { email: from, name: fromName }, to: [{ email: row.to_email }], subject: msg.subject, htmlContent: msg.html, textContent: msg.text }),
    });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, id: j && j.messageId ? String(j.messageId) : null, error: r.ok ? null : String((j && j.message) || r.status).slice(0, 200) };
  }
  if (resend) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + resend, 'content-type': 'application/json' },
      body: JSON.stringify({ from: senderAddress(env), to: [row.to_email], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, id: (j && j.id) || null, error: r.ok ? null : String((j && j.message) || r.status).slice(0, 200) };
  }
  return { ok: false, id: null, error: 'no_provider_configured', skip: true };
}

// WhatsApp Business Cloud API, template messages only: business-initiated messages must use a template
// approved in Meta, so each event maps to a template name and four body parameters.
const WA_TEMPLATE = { submitted: 'modrek_payment_submitted', approved: 'modrek_payment_approved', rejected: 'modrek_payment_rejected' };
function waParams(row) {
  let when = '';
  try { when = new Date(Number(row.created_at) || Date.now()).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) {}
  const planAr = PLAN_AR[row.plan] || row.plan || '';
  const who = String(row.name || '').trim() || 'عميل Modrek';
  if (row.kind === 'rejected') return [who, planAr, String(row.amount || '') + ' جنيه', String(row.reason || '').trim() || 'مقدرناش نتأكد من التحويل'];
  if (row.kind === 'submitted') return [who, planAr, String(row.amount || '') + ' جنيه', when];
  return [who, planAr, String(row.amount || '') + ' جنيه', 'modrek.pages.dev/app'];
}
async function sendWhatsApp(env, row) {
  const token = String(env.WHATSAPP_TOKEN || '');
  const phoneId = String(env.WHATSAPP_PHONE_ID || '');
  const to = String(row.to_email || '').replace(/[^0-9]/g, '');
  if (!token || !phoneId) return { ok: false, skip: true, error: 'no_whatsapp_configured' };
  if (!to) return { ok: false, skip: true, error: 'no_number' };
  const tpl = String(env.WHATSAPP_TEMPLATE_PREFIX || '') + (WA_TEMPLATE[row.kind] || '');
  const r = await fetch('https://graph.facebook.com/v21.0/' + phoneId + '/messages', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: { name: tpl, language: { code: String(env.WHATSAPP_TEMPLATE_LANG || 'ar') }, components: [{ type: 'body', parameters: waParams(row).map((t) => ({ type: 'text', text: String(t).slice(0, 200) })) }] } }),
  });
  const j = await r.json().catch(() => ({}));
  const id = j && j.messages && j.messages[0] && j.messages[0].id;
  return { ok: r.ok && !!id, id: id || null, error: r.ok ? null : String((j && j.error && j.error.message) || r.status).slice(0, 200) };
}

// Cron drain: a few retries with backoff, then the row is left as failed for a human to see.
export async function drainEmailOutbox(env, limit = 20) {
  await ensureEmailSchema(env);
  const out = { sent: 0, failed: 0, skipped: 0 };
  try {
    const rows = (await env.DB.prepare("SELECT o.id, o.user_id, o.to_email, o.kind, o.plan, o.amount, o.reason, o.attempts, o.created_at, o.channel, u.name FROM email_outbox o LEFT JOIN users u ON u.id = o.user_id WHERE o.status = 'queued' AND (o.next_at IS NULL OR o.next_at <= ?) ORDER BY o.id LIMIT ?").bind(Date.now(), limit).all()).results || [];
    for (const row of rows) {
      if (row.channel === 'whatsapp') {
        const w = await sendWhatsApp(env, row);
        if (w.skip) { out.skipped++; continue; }
        const attemptsW = Number(row.attempts || 0) + 1;
        if (w.ok) {
          await env.DB.prepare("UPDATE email_outbox SET status = 'sent', attempts = ?, sent_at = ?, provider_id = ?, last_error = NULL WHERE id = ?").bind(attemptsW, Date.now(), w.id, row.id).run();
          out.sent++;
        } else {
          const doneW = attemptsW >= 5;
          await env.DB.prepare('UPDATE email_outbox SET status = ?, attempts = ?, next_at = ?, last_error = ? WHERE id = ?').bind(doneW ? 'failed' : 'queued', attemptsW, Date.now() + Math.min(3600000, 60000 * Math.pow(2, attemptsW)), String(w.error || '').slice(0, 200), row.id).run();
          out.failed++;
        }
        continue;
      }
      if (!String(env.BREVO_API_KEY || env.RESEND_API_KEY || '')) { out.skipped++; continue; }
      const res = await sendOne(env, row);
      const attempts = Number(row.attempts || 0) + 1;
      if (res.ok) {
        await env.DB.prepare("UPDATE email_outbox SET status = 'sent', attempts = ?, sent_at = ?, provider_id = ?, last_error = NULL WHERE id = ?").bind(attempts, Date.now(), res.id, row.id).run();
        out.sent++;
      } else {
        const done = attempts >= 5;
        const next = Date.now() + Math.min(60 * 60 * 1000, 60 * 1000 * Math.pow(2, attempts));
        await env.DB.prepare('UPDATE email_outbox SET status = ?, attempts = ?, next_at = ?, last_error = ? WHERE id = ?').bind(done ? 'failed' : 'queued', attempts, next, String(res.error || '').slice(0, 200), row.id).run();
        out.failed++;
      }
    }
  } catch (e) { /* never break the cron */ }
  return out;
}
