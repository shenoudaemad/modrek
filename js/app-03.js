
  // ── Conversation History ──
  let conversationHistory = [];
  let msgCount = 0;
  let isTyping = false;
  let sidebarCollapsed = false;
  let currentAbortController = null;

  // ── API Key helpers ──
  const EMBEDDED_API_KEY = 'modrek-ai';
  function getApiKey() { return EMBEDDED_API_KEY; }
  function saveApiKey(k) {}
  function showApiKeyModal() {}
  function saveApiKeyAndClose() {}

  // Keep the request small: the last 12 turns, and never more than ~12k characters of
  // history. Older turns are dropped from the request, not from the visible chat.
  function trimHistory(h) {
    var out = [], chars = 0;
    for (var i = h.length - 1; i >= 0 && out.length < 12; i--) {
      var len = String(h[i].content || '').length;
      if (chars + len > 12000 && out.length) break;
      out.unshift(h[i]); chars += len;
    }
    return out;
  }

  // ── Call Claude API ──
  async function callClaude(userMessage) {
    conversationHistory.push({ role: 'user', content: userMessage });

    const response = await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': getApiKey(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1000,
        system: (window.__mvoice ? '[وضع الصوت] رد بصوت عالي: جملتين تلاتة قصيرة، من غير قوائم ولا كود ولا ماركداون.\n' : '') + `أنت مُدرِك — مساعد عربي/إنجليزي. شخصيتك: ذكي، ودود، دقيق. أسلوبك: عامية أو فصحى حسب المستخدم، markdown عند الحاجة، إيموجي باعتدال. لو سُئلت عن هويتك: تطوير المهندس شنوده عماد، ومتذكرش أي شركة أو موديل تاني.`,
        messages: trimHistory(conversationHistory)
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'API Error');
    }

    const data = await response.json();
    const assistantMsg = data.content.map(b => b.text || '').join('');
    conversationHistory.push({ role: 'assistant', content: assistantMsg });
    return assistantMsg;
  }

  // Image: send a photo or screenshot to the vision endpoint and show the answer in the chat.
  function pickImage() {
    let f = document.getElementById('mzImgInput');
    if (!f) {
      f = document.createElement('input');
      f.type = 'file'; f.accept = 'image/*'; f.id = 'mzImgInput'; f.style.display = 'none';
      f.onchange = function () { const file = f.files && f.files[0]; f.value = ''; if (file) sendImage(file); };
      document.body.appendChild(f);
    }
    f.click();
  }
  // Documents: a PDF or text file goes to the doc endpoint and the answer lands in the chat.
  function pickDoc() {
    let f = document.getElementById('mzDocInput');
    if (!f) {
      f = document.createElement('input');
      f.type = 'file'; f.accept = '.pdf,.txt,.mp4,.mov,.webm,application/pdf,text/plain,video/*'; f.id = 'mzDocInput'; f.style.display = 'none';
      f.onchange = function () { const file = f.files && f.files[0]; f.value = ''; if (file) sendDoc(file); };
      document.body.appendChild(f);
    }
    f.click();
  }
  async function sendDoc(file) {
    if (isTyping) return;
    if (window.mzGate && !mzGate('pro')) return;
    if (!getApiKey()) { showApiKeyModal(); return; }
    if (file.size > 8 * 1024 * 1024) { showToast('الملف كبير أوي — أقصى حجم ٨ ميجا'); return; }
    const welcome = document.getElementById('welcomeScreen');
    if (welcome) welcome.remove();
    const chat = document.getElementById('chatArea');
    const field = document.getElementById('inputField');
    const ask = (field.value || '').trim() || 'لخص الملف ده في نقاط قصيرة.';
    const u = document.createElement('div');
    u.className = 'msg-group';
    const icon = /^video\//.test(file.type) || /\.(mp4|mov|webm)$/i.test(file.name) ? '🎬 ' : '📄 ';
    u.innerHTML = '<div class="msg-user"><div class="msg-bubble-user">' + icon + escapeHtml(file.name) + '<br>' + escapeHtml(ask) + '</div><div class="msg-avatar-small msg-avatar-user">أ</div></div>';
    chat.appendChild(u);
    field.value = '';
    chat.scrollTop = chat.scrollHeight;
    const t = document.createElement('div');
    t.className = 'msg-group'; t.id = 'typing';
    t.innerHTML = '<div class="msg-ai"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>';
    chat.appendChild(t);
    chat.scrollTop = chat.scrollHeight;
    try {
      const b64 = await new Promise(function (res, rej) { const r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = rej; r.readAsDataURL(file); });
      const mime = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : /\.(mp4|mov|webm)$/i.test(file.name) ? 'video/mp4' : 'text/plain');
      const r = await fetch(MODREK_API_BASE + '/v1/doc', { method: 'POST', headers: (function(){var h={'Content-Type':'application/json'};try{var t=JSON.parse(localStorage.getItem('modrek_session')||'{}').token;if(t)h.Authorization='Bearer '+t}catch(e){}return h})(), body: JSON.stringify({ file: b64, mime: mime, prompt: ask }) });
      const j = await r.json().catch(function () { return {}; });
      const txt = (j && j.text) || 'مقدرتش أقرا الملف دلوقتي — جرّب تاني.';
      const ty = document.getElementById('typing'); if (ty) ty.remove();
      const a = document.createElement('div');
      a.className = 'msg-group';
      a.innerHTML = '<div class="msg-ai"><div class="msg-bubble-ai">' + (typeof md === 'function' ? md(txt) : escapeHtml(txt).replace(/\n/g, '<br>')) + '</div></div>';
      chat.appendChild(a);
      chat.scrollTop = chat.scrollHeight;
      addHistory('📄 ' + file.name + ' — ' + ask);
      addHistory(txt);
    } catch (e) {
      const ty = document.getElementById('typing'); if (ty) ty.remove();
      showToast('حصلت مشكلة في رفع الملف — جرّب تاني');
    }
  }
  async function sendImage(file) {
    if (isTyping) return;
    if (window.mzGate && !mzGate('pro')) return;
    if (!getApiKey()) { showApiKeyModal(); return; }
    if (file.size > 4 * 1024 * 1024) { showToast('الصورة كبيرة أوي — أقصى حجم ٤ ميجا'); return; }
    const welcome = document.getElementById('welcomeScreen');
    if (welcome) welcome.remove();
    const chat = document.getElementById('chatArea');
    const url = URL.createObjectURL(file);
    const field = document.getElementById('inputField');
    const ask = (field.value || '').trim() || 'ايه اللي في الصورة دي؟';
    const u = document.createElement('div');
    u.className = 'msg-group';
    u.innerHTML = '<div class="msg-user"><div class="msg-bubble-user"><img src="' + url + '" style="max-width:220px;border-radius:10px;display:block;margin-bottom:6px">' + escapeHtml(ask) + '</div><div class="msg-avatar-small msg-avatar-user">أ</div></div>';
    chat.appendChild(u);
    field.value = '';
    chat.scrollTop = chat.scrollHeight;
    const t = document.createElement('div');
    t.className = 'msg-group'; t.id = 'typing';
    t.innerHTML = '<div class="msg-ai"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>';
    chat.appendChild(t);
    chat.scrollTop = chat.scrollHeight;
    try {
      const b64 = await new Promise(function (res, rej) { const r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = rej; r.readAsDataURL(file); });
      const r = await fetch(MODREK_API_BASE + '/v1/vision', { method: 'POST', headers: (function(){var h={'Content-Type':'application/json'};try{var t=JSON.parse(localStorage.getItem('modrek_session')||'{}').token;if(t)h.Authorization='Bearer '+t}catch(e){}return h})(), body: JSON.stringify({ image: b64, prompt: ask }) });
      const j = await r.json().catch(function () { return {}; });
      const txt = (j && j.text) || 'مقدرتش أقرا الصورة دلوقتي — جرّب تاني.';
      const ty = document.getElementById('typing'); if (ty) ty.remove();
      const a = document.createElement('div');
      a.className = 'msg-group';
      a.innerHTML = '<div class="msg-ai"><div class="msg-bubble-ai">' + (typeof md === 'function' ? md(txt) : escapeHtml(txt).replace(/\n/g, '<br>')) + '</div></div>';
      chat.appendChild(a);
      chat.scrollTop = chat.scrollHeight;
      addHistory('📷 ' + ask);
      addHistory(txt);
    } catch (e) {
      const ty = document.getElementById('typing'); if (ty) ty.remove();
      showToast('حصلت مشكلة في رفع الصورة — جرّب تاني');
    }
  }
  async function sendMessage() {
    if (window.mzLimit && mzLimit.locked()) return;
    const field = document.getElementById('inputField');
    const text = field.value.trim();
    if (!getApiKey()) { showApiKeyModal(); void 0; return; }
    if (!text || isTyping) return;

    // Hide welcome
    const welcome = document.getElementById('welcomeScreen');
    if (welcome) welcome.remove();

    const chat = document.getElementById('chatArea');
    msgCount++;

    // User message
    const userDiv = document.createElement('div');
    userDiv.className = 'msg-group';
    userDiv.innerHTML = `
      <div class="msg-user">
        <div class="msg-bubble-user">${escapeHtml(text)}</div>
        <div class="msg-avatar-small msg-avatar-user">أ</div>
      </div>`;
    chat.appendChild(userDiv);

    field.value = '';
    field.style.height = 'auto';
    document.getElementById('charCount').textContent = '0 / 4000';
    chat.scrollTop = chat.scrollHeight;
    addHistory(text);

    // Typing indicator
    isTyping = true;
    const typingDiv = document.createElement('div');
    typingDiv.className = 'msg-group';
    typingDiv.id = 'typing';
    typingDiv.innerHTML = `
      <div class="msg-ai">
        <div class="msg-avatar-small" style="background:transparent;padding:2px"><img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUEBAQEAwUEBAQGBQUGCA0ICAcHCBALDAkNExAUExIQEhIUFx0ZFBYcFhISGiMaHB4fISEhFBkkJyQgJh0gISD/2wBDAQUGBggHCA8ICA8gFRIVICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICD/wAARCABgAG0DASIAAhEBAxEB/8QAGwABAAIDAQEAAAAAAAAAAAAAAAQGAwcIAQX/xAApEAACAQQCAQMEAgMAAAAAAAAAAQIDBAURBiESIkFhBxMxUTJCI5Gx/8QAGAEBAQEBAQAAAAAAAAAAAAAAAAMCBAX/xAAiEQEAAwABAgcBAAAAAAAAAAAAAQIDEQQyEhNRYYGRsdH/2gAMAwEAAhEDEQA/AOMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACfjsbO+lKc6sbe3p/wA6s/b4S/s9bel7Js1Ws2niGbWisc2QAWefGaFWKdreKm468nV3Ja1F+W4rrSktrv4bK9cW1a0rujXpuE0k9P3T/DXwb0yvn3QnntTTtlhBYeLcNz3MMlKxwttGdSNvXuXKrNU4eFGHnU1J9Npa6XfaK/p/oks8AAAAAAAAAAAuGEgqmFp06UJ7nOSn4yjHye1/Z/h/w62ulv32qeSbW8r2jmqUk4VF4zpyW4zXyi+GkZ25lDfOdK8Q2fxrKVcfGvUk/vznb1af2/OpTanJf46lNpqKcX1qTWu/JMkYO24LmvqPxLGc5uqFrbVqlSOXubeoreitxk6fqS9Dc9eUklHttJdyes73N3d3LcZOlvuTi9Ny129/L3/s+Y229t9nb1PWV0p4Kx8uLDoppp5tp49vv+/no6s4Tib7hvjc8o5twephsHhMnZ2lPGZalWuJyuIyaj4R9VRub6633r9IwT4LxTG53iltecX4jqXE8XWy1pnsvLF1FcVJVHUnD1puq4xW9716euzmGzvbvHX9C/sLmra3dvNVKVajJwnTkntSi12mn7mTJ5XJZrKV8pmL+4yF9cS86txc1HUqVH+3J9s8t6jpfDfST6f4DnvJ8jV5LwrkOIjRqrjlje8hpaq15SX2411CSelHyX57aRrX664riWK5XhaXGaGHtbqriaNXLW2FuncWtC8cpeUYS3LXpUet/wDTU+zwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/9k=" style="width:100%;height:100%;object-fit:contain"></div>
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>`;
    chat.appendChild(typingDiv);
    chat.scrollTop = chat.scrollHeight;

    try {
      const response = await callClaude(text);

      const typing = document.getElementById('typing');
      if (typing) typing.remove();

      // Typewriter effect
      const aiDiv = document.createElement('div');
      aiDiv.className = 'msg-group';
      const bubbleId = 'bubble-' + Date.now();
      aiDiv.innerHTML = `
        <div class="msg-ai">
          <div class="msg-avatar-small" style="background:transparent;padding:2px"><img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUEBAQEAwUEBAQGBQUGCA0ICAcHCBALDAkNExAUExIQEhIUFx0ZFBYcFhISGiMaHB4fISEhFBkkJyQgJh0gISD/2wBDAQUGBggHCA8ICA8gFRIVICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICD/wAARCABgAG0DASIAAhEBAxEB/8QAGwABAAIDAQEAAAAAAAAAAAAAAAQGAwcIAQX/xAApEAACAQQCAQMEAgMAAAAAAAAAAQIDBAURBiESIkFhBxMxUTJCI5Gx/8QAGAEBAQEBAQAAAAAAAAAAAAAAAAMCBAX/xAAiEQEAAwABAgcBAAAAAAAAAAAAAQIDEQQyEhNRYYGRsdH/2gAMAwEAAhEDEQA/AOMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACfjsbO+lKc6sbe3p/wA6s/b4S/s9bel7Js1Ws2niGbWisc2QAWefGaFWKdreKm468nV3Ja1F+W4rrSktrv4bK9cW1a0rujXpuE0k9P3T/DXwb0yvn3QnntTTtlhBYeLcNz3MMlKxwttGdSNvXuXKrNU4eFGHnU1J9Npa6XfaK/p/oks8AAAAAAAAAAAuGEgqmFp06UJ7nOSn4yjHye1/Z/h/w62ulv32qeSbW8r2jmqUk4VF4zpyW4zXyi+GkZ25lDfOdK8Q2fxrKVcfGvUk/vznb1af2/OpTanJf46lNpqKcX1qTWu/JMkYO24LmvqPxLGc5uqFrbVqlSOXubeoreitxk6fqS9Dc9eUklHttJdyes73N3d3LcZOlvuTi9Ny129/L3/s+Y229t9nb1PWV0p4Kx8uLDoppp5tp49vv+/no6s4Tib7hvjc8o5twephsHhMnZ2lPGZalWuJyuIyaj4R9VRub6633r9IwT4LxTG53iltecX4jqXE8XWy1pnsvLF1FcVJVHUnD1puq4xW9716euzmGzvbvHX9C/sLmra3dvNVKVajJwnTkntSi12mn7mTJ5XJZrKV8pmL+4yF9cS86txc1HUqVH+3J9s8t6jpfDfST6f4DnvJ8jV5LwrkOIjRqrjlje8hpaq15SX2411CSelHyX57aRrX664riWK5XhaXGaGHtbqriaNXLW2FuncWtC8cpeUYS3LXpUet/wDTU+zwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/9k=" style="width:100%;height:100%;object-fit:contain"></div>
          <div class="msg-bubble-ai" id="${bubbleId}"><span class="cursor-blink">▌</span></div>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:4px">
          <div class="msg-actions">
            <button class="msg-act-btn" data-onclick="copyMsg(this)">📋 نسخ</button>
            <button class="msg-act-btn" data-onclick="showToast('👍 تسلم على تقييمك!')">👍</button>
            <button class="msg-act-btn" data-onclick="showToast('👎 هنحسّن إجاباتنا!')">👎</button>
            <button class="msg-act-btn" data-onclick="regenLast()">↺ أعد التوليد</button>
          </div>
        </div>`;
      chat.appendChild(aiDiv);
      chat.scrollTop = chat.scrollHeight;

      // Animate typing
      await typewriterEffect(bubbleId, response, chat);

    } catch (err) {
      const typing = document.getElementById('typing');
      if (typing) typing.remove();

      const errDiv = document.createElement('div');
      errDiv.className = 'msg-group';
      errDiv.innerHTML = `
        <div class="msg-ai">
          <div class="msg-avatar-small">م</div>
          <div class="msg-bubble-ai" style="border-color:rgba(234,67,53,0.3);color:#f6aea9">
            ⚠️ حصل خطأ: ${escapeHtml(err.message)}<br>
            <small style="opacity:0.7">تأكد من الاتصال بالإنترنت وجرّب تاني.</small>
          </div>
        </div>`;
      chat.appendChild(errDiv);
      chat.scrollTop = chat.scrollHeight;
      // Remove last user msg from history on error
      conversationHistory.pop();
    } finally {
      isTyping = false;
    }
  }

  async function typewriterEffect(bubbleId, fullText, chat) {
    const bubble = document.getElementById(bubbleId);
    if (!bubble) return;
    const formatted = formatResponse(fullText);
    // Fast reveal: chunk by chunk
    let raw = '';
    const words = fullText.split('');
    const chunkSize = 3;
    for (let i = 0; i < words.length; i += chunkSize) {
      raw += words.slice(i, i + chunkSize).join('');
      bubble.innerHTML = formatResponse(raw) + '<span class="cursor-blink">▌</span>';
      chat.scrollTop = chat.scrollHeight;
      await new Promise(r => setTimeout(r, 18));
    }
    bubble.innerHTML = formatted;
    chat.scrollTop = chat.scrollHeight;
  }

  async function regenLast() {
    if (isTyping || conversationHistory.length < 2) return;
    // Remove last assistant message
    conversationHistory.pop();
    const lastUser = conversationHistory[conversationHistory.length - 1];
    if (!lastUser || lastUser.role !== 'user') return;
    conversationHistory.pop();
    const text = lastUser.content;
    // Remove last two msg-groups from DOM
    const chat = document.getElementById('chatArea');
    const groups = chat.querySelectorAll('.msg-group');
    if (groups.length >= 2) {
      groups[groups.length - 1].remove();
      groups[groups.length - 2].remove();
    }
    // Re-inject user text
    const field = document.getElementById('inputField');
    field.value = text;
    await sendMessage();
  }

  function formatResponse(text) {
    // Code blocks
    text = text.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) =>
      `<div class="code-block"><div class="code-lang">${lang || 'code'}</div>${escapeHtml(code.trim())}</div>`);
    // Inline code
    text = text.replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.4);padding:2px 6px;border-radius:4px;font-family:monospace;font-size:0.9em;color:#aecbfa">$1</code>');
    // Bold
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Italic
    text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
    // Numbered list
    text = text.replace(/^\d+\.\s(.+)$/gm, '<div style="margin:3px 0;padding-right:4px">🔹 $1</div>');
    // Bullet list
    text = text.replace(/^[-•]\s(.+)$/gm, '<div style="margin:3px 0;padding-right:4px">• $1</div>');
    // Headings
    text = text.replace(/^###\s(.+)$/gm, '<div style="font-size:1em;font-weight:700;margin:10px 0 4px;color:#a8c7fa">$1</div>');
    text = text.replace(/^##\s(.+)$/gm, '<div style="font-size:1.1em;font-weight:800;margin:12px 0 4px;color:#669df6">$1</div>');
    text = text.replace(/^#\s(.+)$/gm, '<div style="font-size:1.2em;font-weight:900;margin:14px 0 6px;color:#4285f4">$1</div>');
    // Horizontal rule
    text = text.replace(/^---$/gm, '<hr style="border:none;border-top:1px solid rgba(66,133,244,0.15);margin:12px 0">');
    // Line breaks
    text = text.replace(/\n/g, '<br>');
    return text;
  }

  function escapeHtml(text) {
    return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  function autoResize(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }

  function updateCharCount(el) {
    document.getElementById('charCount').textContent = el.value.length + ' / 4000';
  }

  function fillInput(text) {
    const field = document.getElementById('inputField');
    field.value = text;
    field.focus();
    autoResize(field);
    updateCharCount(field);
  }

  function newChat() {
    const chat = document.getElementById('chatArea');
    chat.innerHTML = `      <div class="welcome" id="welcomeScreen">
        <div style="margin-bottom:8px"><img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUEBAQEAwUEBAQGBQUGCA0ICAcHCBALDAkNExAUExIQEhIUFx0ZFBYcFhISGiMaHB4fISEhFBkkJyQgJh0gISD/2wBDAQUGBggHCA8ICA8gFRIVICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICD/wAARCABgAG0DASIAAhEBAxEB/8QAGwABAAIDAQEAAAAAAAAAAAAAAAQGAwcIAQX/xAApEAACAQQCAQMEAgMAAAAAAAAAAQIDBAURBiESIkFhBxMxUTJCI5Gx/8QAGAEBAQEBAQAAAAAAAAAAAAAAAAMCBAX/xAAiEQEAAwABAgcBAAAAAAAAAAAAAQIDEQQyEhNRYYGRsdH/2gAMAwEAAhEDEQA/AOMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACfjsbO+lKc6sbe3p/wA6s/b4S/s9bel7Js1Ws2niGbWisc2QAWefGaFWKdreKm468nV3Ja1F+W4rrSktrv4bK9cW1a0rujXpuE0k9P3T/DXwb0yvn3QnntTTtlhBYeLcNz3MMlKxwttGdSNvXuXKrNU4eFGHnU1J9Npa6XfaK/p/oks8AAAAAAAAAAAuGEgqmFp06UJ7nOSn4yjHye1/Z/h/w62ulv32qeSbW8r2jmqUk4VF4zpyW4zXyi+GkZ25lDfOdK8Q2fxrKVcfGvUk/vznb1af2/OpTanJf46lNpqKcX1qTWu/JMkYO24LmvqPxLGc5uqFrbVqlSOXubeoreitxk6fqS9Dc9eUklHttJdyes73N3d3LcZOlvuTi9Ny129/L3/s+Y229t9nb1PWV0p4Kx8uLDoppp5tp49vv+/no6s4Tib7hvjc8o5twephsHhMnZ2lPGZalWuJyuIyaj4R9VRub6633r9IwT4LxTG53iltecX4jqXE8XWy1pnsvLF1FcVJVHUnD1puq4xW9716euzmGzvbvHX9C/sLmra3dvNVKVajJwnTkntSi12mn7mTJ5XJZrKV8pmL+4yF9cS86txc1HUqVH+3J9s8t6jpfDfST6f4DnvJ8jV5LwrkOIjRqrjlje8hpaq15SX2411CSelHyX57aRrX664riWK5XhaXGaGHtbqriaNXLW2FuncWtC8cpeUYS3LXpUet/wDTU+zwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/9k=" style="height:110px;width:auto;object-fit:contain;border-radius:16px;filter:drop-shadow(0 0 30px rgba(66,133,244,0.7));animation:logoPulse 3s ease-in-out infinite"></div>
        <div>
          <h1>مرحباً بك في <span class="gradient-text">مُدرِك</span></h1>
          <p style="margin-top:12px">ذكاء اصطناعي متكامل يفهم العربية ويتحدثها بطلاقة. اسألني أي شيء، اطلب مني أي مهمة، دعني أساعدك.</p>
          <div style="margin-top:20px;padding:12px 24px;border-radius:14px;background:linear-gradient(135deg,rgba(66,133,244,0.08),rgba(43,95,217,0.08));border:1px solid rgba(66,133,244,0.15);display:inline-block;text-align:center">
            <div style="font-size:10px;color:var(--muted);letter-spacing:2px;text-transform:uppercase;margin-bottom:5px">Developed by</div>
            <div style="font-size:17px;font-weight:900;background:linear-gradient(90deg,#4285f4,#9168c0,#2b5fd9,#4285f4);background-size:200%;-webkit-background-clip:text;-webkit-text-fill-color:transparent;letter-spacing:4px;animation:gradientFlow 4s linear infinite">SHENOUDA EMAD</div>
            <div style="font-size:10px;color:var(--muted);margin-top:6px;letter-spacing:1px">© 2026 Shenouda Emad · Modrek · All Rights Reserved</div>
          </div>
        </div>
      </div>`;
    showToast('✨ محادثة جديدة!');
  }

  function addHistory(text) {
    const list = document.getElementById('historyList');
    const item = document.createElement('div');
    item.className = 'hist-item';
    item.innerHTML = `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg><span>${text.slice(0,30)}${text.length>30?'...':''}</span>`;
    list.insertBefore(item, list.firstChild);
  }

  function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebarCollapsed = !sidebarCollapsed;
    sidebar.classList.toggle('collapsed', sidebarCollapsed);
    // Mobile
    if (window.innerWidth <= 768) {
      sidebar.classList.toggle('mobile-open');
    }
  }

  function setNav(el, mode) {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
    const msgs = { chat:'💬 وضع المحادثة', explore:'🔍 وضع الاستكشاف', image:'🖼️ توليد الصور', code:'💻 مساعد الكود', docs:'📄 تحليل المستندات', voice:'🎙️ الصوت والنطق' };
    showToast(msgs[mode] || 'تم التبديل!');
  }

  function setFeat(el) {
    document.querySelectorAll('.feat-tab').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
    showToast('تم تفعيل: ' + el.textContent);
  }

  function toggleFeatMenu(e) {
    e.stopPropagation();
    const m = document.getElementById('featMenu');
    m.style.display = m.style.display === 'none' ? 'block' : 'none';
  }
  function closeFeatMenu() {
    document.getElementById('featMenu').style.display = 'none';
  }
  function setFeatMode(mode) {
    const msgs = { chat:'💬 وضع المحادثة', image:'🖼️ توليد الصور', code:'💻 مساعد الكود', docs:'📄 تحليل المستندات', translate:'🌐 الترجمة', data:'📊 تحليل البيانات', audio:'🎵 الصوت والنطق', write:'✍️ الكتابة الإبداعية' };
    showToast('✅ ' + (msgs[mode] || 'تم التبديل!'));
  }
  document.addEventListener('click', function(e) {
    const m = document.getElementById('featMenu');
    const btn = document.getElementById('plusBtn');
    if (m && !m.contains(e.target) && btn && !btn.contains(e.target)) {
      m.style.display = 'none';
    }
  });

  function toggleFeat(el) {
    el.classList.toggle('active');
  }

  function copyMsg(btn) {
    const bubble = btn.closest('.msg-group').querySelector('.msg-bubble-ai');
    const text = bubble ? bubble.innerText : '';
    navigator.clipboard.writeText(text).then(() => showToast('📋 اتنسخ!'));
  }

  function toggleChip(el) { el.classList.toggle('active'); }
  let _dict=null;
  function startVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { showToast('⚠️ المتصفح ده مش بيدعم التسجيل الصوتي، جرّب Chrome أو Edge'); return; }
    if (_dict) { try { _dict.stop(); } catch(e) {} return; }
    const f = document.getElementById('inputField'), rec = _dict = new SR();
    const base = f.value ? f.value.replace(/\s*$/, ' ') : '';
    rec.lang = 'ar-SA'; rec.interimResults = true; rec.continuous = false;
    rec.onstart = () => showToast('🎙️ بسمعك... (دوس تاني عشان توقف)');
    rec.onresult = e => {
      let t = ''; for (const r of e.results) t += r[0].transcript;
      f.value = base + t; autoResize(f); updateCharCount(f);
    };
    rec.onerror = e => {
      const m = {'not-allowed':'❌ الميكروفون ممنوع — اسمح به من أيقونة القفل','service-not-allowed':'❌ الخدمة غير متاحة (افتح الملف في Chrome مباشرة)','audio-capture':'❌ مفيش ميكروفون','network':'❌ التعرف على الصوت يحتاج إنترنت','no-speech':'ما سمعتش حاجة، حاول تاني'};
      if (e.error !== 'aborted') showToast(m[e.error] || '❌ خطأ في التسجيل');
    };
    rec.onend = () => { _dict = null; };
    try { rec.start(); } catch(e) { _dict = null; }
  }

  function showModal() {
    document.getElementById('modal').classList.add('open');
  }
  function hideModal(e) {
    if (!e || e.target === document.getElementById('modal')) {
      document.getElementById('modal').classList.remove('open');
    }
  }

  function showUserMenu() {
    const menu = document.getElementById('userMenu');
    if (!menu) return;
    const isOpen = menu.style.display !== 'none';
    menu.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) {
      try {
        const s = JSON.parse(localStorage.getItem('modrek_session') || '{}');
        const emailEl = document.getElementById('userMenuEmail');
        if (emailEl && s.email) emailEl.textContent = s.email;
      } catch(e) {}
      setTimeout(() => {
        document.addEventListener('click', function closeMenu(ev) {
          if (!document.getElementById('userMenu').contains(ev.target)) {
            document.getElementById('userMenu').style.display = 'none';
            document.removeEventListener('click', closeMenu);
          }
        });
      }, 10);
    }
  }

  let toastTimer;
  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
  }
