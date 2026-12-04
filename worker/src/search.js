// Real web search for any question, free: Gemini's built-in Google Search grounding on the free API key.
// Returns plain-text notes with sources that get injected into the system prompt, so the normal streaming path answers.
const SEARCH_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash'];
export const SEARCH_RE = /(ابحث|دور على|دوّر|سيرش|search for|look up|google|جوجل|اخر|آخر|أحدث|احدث|latest|newest|current|حاليا|حالياً|دلوقتي|النهارده|النهاردة|اليوم|امبارح|الاسبوع|هذا الاسبوع|هذا الأسبوع|today|yesterday|this week|2026|2025|مين رئيس|من هو رئيس|مين اللي كسب|نتيجة|نتايج|مباراة|ماتش|الدوري|سعر|اسعار|أسعار|price|release date|موعد|متى|امتى|هل (?:صدر|نزل|اتعمل)|who won|score|stock|وصفة|مراجعة|review|ما هو افضل|ايه احسن|أفضل (?:موبايل|لابتوب|هاتف))/i;
async function tavilyNotes(env, query) {
  if (!env.TAVILY_API_KEY) return null;
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 8000);
    const r = await fetch('https://api.tavily.com/search', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.TAVILY_API_KEY }, signal: ac.signal,
      body: JSON.stringify({ query: String(query).slice(0, 380), search_depth: 'basic', max_results: 5, include_answer: true, topic: /أخبار|اخبار|خبر|news|امبارح|today|النهارده|اليوم/i.test(query) ? 'news' : 'general' }),
    });
    clearTimeout(t);
    if (!r.ok) { globalThis.__serr = 'tavily ' + r.status; return null; }
    const j = await r.json();
    const rows = (j.results || []).slice(0, 5).map((x) => '- ' + String(x.title || '').slice(0, 100) + (x.published_date ? ' (' + x.published_date + ')' : '') + ': ' + String(x.content || '').replace(/\s+/g, ' ').slice(0, 320)).join('\n');
    const txt = (j.answer ? 'ملخص: ' + String(j.answer).slice(0, 600) + '\n' : '') + rows;
    if (!txt.trim()) return null;
    const sources = (j.results || []).slice(0, 5).filter((x) => x && x.url).map((x) => ({ title: String(x.title || '').slice(0, 120), url: String(x.url) }));
    return { notes: '\n[نتائج بحث الويب الآن — اعتمد عليها في الإجابة وقل إنك بحثت]\n' + txt + '\n', sources };
  } catch (e) { globalThis.__serr = 'tavily ' + String((e && e.message) || e); return null; }
}
export async function groundedNotes(env, query, ctxMsgs) {
  const tv = await tavilyNotes(env, query);
  if (tv) return tv;
  if (!env.GEMINI_API_KEY) return { notes: '', sources: [] };
  const q = String(query || '').slice(0, 800);
  const hist = (ctxMsgs || []).filter((m) => m.role !== 'system').slice(-4, -1).map((m) => (m.role === 'user' ? 'User: ' : 'Assistant: ') + String(m.content).slice(0, 300)).join('\n');
  const prompt = `Use Google Search and write concise research notes (max 220 words, facts only, with dates and numbers) that help answer the user's last message. Do not address the user. Language of notes: same as the user.\n${hist ? 'Conversation so far:\n' + hist + '\n' : ''}User's last message: ${q}`;
  for (const model of SEARCH_MODELS) {
    try {
      const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 9000);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, signal: ac.signal,
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: 900 } }),
      });
      clearTimeout(t);
      if (!r.ok) { globalThis.__serr = model + ' ' + r.status + ' ' + (await r.text()).slice(0, 200); continue; }
      const j = await r.json();
      const c = j.candidates && j.candidates[0];
      const text = c && c.content && c.content.parts ? c.content.parts.map((p) => p.text || '').join('').trim() : '';
      if (!text) continue;
      const gm = (c.groundingMetadata && c.groundingMetadata.groundingChunks) || [];
      const seen = new Set();
      const sources = [];
      for (const g of gm) {
        const w = g && g.web;
        if (!w || !w.uri || seen.has(w.uri)) continue;
        seen.add(w.uri);
        sources.push({ title: String(w.title || '').slice(0, 120), url: String(w.uri) });
        if (sources.length >= 5) break;
      }
      return { notes: '\n[نتائج بحث الويب الآن — اعتمد عليها في الإجابة وقل إنك بحثت]\n' + text + '\n', sources };
    } catch {}
  }
  return { notes: '', sources: [] };
}
