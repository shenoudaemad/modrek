// Multi-step research: plan sub-questions, search each, then hand the model numbered, dated notes.
// Free only: Tavily free tier for search, Gemini free tier for the planning step.
export const DEEP_RE = /(بحث معمق|بحث عميق|ابحث بعمق|ابحث بشكل معمق|deep research|قارن بين|مقارنة شاملة|تقرير شامل|تقرير عن|حلل لي|حلّل لي|اعمل بحث)/i;

const GEMINI_OPENAI = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const PLAN_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

async function tavily(env, query, max) {
  if (!env.TAVILY_API_KEY) return { rows: [], err: 'no_key' };
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 9000);
    const r = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.TAVILY_API_KEY },
      signal: ac.signal,
      body: JSON.stringify({ query: String(query).slice(0, 380), search_depth: 'advanced', max_results: max || 5, include_answer: false, topic: 'general' }),
    });
    clearTimeout(t);
    if (!r.ok) return { rows: [], err: 'http ' + r.status };
    const j = await r.json();
    return { rows: (j.results || []).filter((x) => x && x.url).map((x) => ({ title: String(x.title || '').slice(0, 140), url: String(x.url), content: String(x.content || '').replace(/\s+/g, ' ').slice(0, 700), date: x.published_date || '' })), err: null };
  } catch (e) { return { rows: [], err: String((e && e.message) || e) }; }
}

async function planQueries(env, question) {
  if (!env.GEMINI_API_KEY) return [];
  const prompt = 'اكتب من 2 إلى 3 استعلامات بحث قصيرة (كل واحد في سطر، بدون ترقيم وبدون شرح) تغطي جوانب مختلفة لهذا السؤال. اكتبهم بنفس لغة السؤال.';
  for (const model of PLAN_MODELS) {
    try {
      const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 8000);
      const r = await fetch(GEMINI_OPENAI, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GEMINI_API_KEY },
        signal: ac.signal,
        body: JSON.stringify({ model, messages: [{ role: 'system', content: prompt }, { role: 'user', content: String(question).slice(0, 500) }], max_tokens: 120, temperature: 0.2 }),
      });
      clearTimeout(t);
      if (!r.ok) continue;
      const j = await r.json();
      const txt = String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '');
      const qs = txt.split('\n').map((x) => x.replace(/^[\s\-*\d.)]+/, '').trim()).filter((x) => x.length > 3 && x.length < 200).slice(0, 3);
      if (qs.length) return qs;
    } catch { /* next model */ }
  }
  return [];
}

export async function deepResearch(env, question) {
  const q = String(question || '').slice(0, 500);
  const sub = await planQueries(env, q);
  const queries = (sub.length ? sub : [q]).slice(0, 3);
  const seen = new Set(); const rows = []; const errs = [];
  for (const query of queries) {
    const { rows: rs, err } = await tavily(env, query, 5);
    if (err) errs.push(err);
    for (const x of rs) { if (seen.has(x.url)) continue; seen.add(x.url); rows.push(x); if (rows.length >= 10) break; }
    if (rows.length >= 10) break;
  }
  if (!rows.length) return { notes: '', sources: [], queries, errs };
  const sources = rows.slice(0, 8).map((x) => ({ title: x.title, url: x.url }));
  const body = rows.slice(0, 8).map((x, i) => `[${i + 1}] ${x.title}${x.date ? ' (' + x.date + ')' : ''}\n${x.content}`).join('\n\n');
  const notes = '\n[نتائج بحث معمق — بحثت في ' + queries.length + ' استعلام وجمعت ' + rows.length + ' نتيجة. الأرقام اللي فيهم بتواريخها]\n'
    + body
    + '\n[قواعد الإجابة] اعتمد على النتائج دي بس. اذكر رقم المصدر [n] بعد كل جملة مأخوذة منه. لو النتائج متضاربة قول إنها متضاربة واذكر الاختلاف. لو النتيجة قديمة، اذكر تاريخها. ممنوع تألف رقم أو اسم مش موجود في النتائج.\n';
  return { notes, sources, queries, errs };
}
