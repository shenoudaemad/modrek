// Modrek Code Studio — agentic coding loop.
// Plans first, then works in steps with a small tool set, shows every tool call
// as one compact transcript line, keeps a live todo list, and keeps going until
// the preview runs clean or the round budget is spent.
(function () {
  var MSG = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages';
  var TOTAL_ROUNDS = 40, CHUNK = 14;

  function token() { try { return JSON.parse(localStorage.getItem('modrek_session') || '{}').token || '' } catch (e) { return '' } }
  function files() { try { return window.mzProjFiles ? window.mzProjFiles() : [] } catch (e) { return [] } }
  function memory() { try { return localStorage.getItem('modrek_project_memory') || '' } catch (e) { return '' } }
  function memFile() {
    try {
      var f = files().filter(function (x) { return /^(CLAUDE|MODREK|AGENTS)\.md$/i.test(x.n) })[0];
      return f ? f.t : '';
    } catch (e) { return '' }
  }
  function memGet() { var f = memFile(); return (f || memory() || '').slice(0, 4000) }
  function memSet(t) { try { localStorage.setItem('modrek_project_memory', String(t || '').slice(0, 4000)) } catch (e) {} }
  // checkpoints: one snapshot before every mutating tool call
  var cps = [];
  function snap(label) {
    try {
      cps.push({ label: label, files: files().map(function (f) { return { n: f.n, t: f.t } }) });
      if (cps.length > 40) cps.shift();
      paintUndo();
    } catch (e) {}
  }
  function undo() {
    var c = cps.pop();
    if (!c) { line('مفيش نقطة حفظ أقدم', '#e0b36a'); return }
    window.mzProjLoad(c.files, { open: true, preview: false });
    line('⤺ رجعت لِـ ' + c.label, '#f0d9a0');
    paintUndo();
  }
  function paintUndo() { if (undoBtn) undoBtn.textContent = 'تراجع' + (cps.length ? ' (' + cps.length + ')' : '') }

  // Syntax check runs inside /sandbox (its own CSP allows eval); the app itself no longer allows eval.
  function synCheck(items) {
    return new Promise(function (res) {
      if (!items.length) return res([]);
      var f = document.createElement('iframe'), done = false;
      f.setAttribute('sandbox', 'allow-scripts'); f.style.display = 'none';
      function fin(v) { if (done) return; done = true; removeEventListener('message', h); setTimeout(function () { f.remove() }, 0); res(v) }
      function h(e) { if (e.source === f.contentWindow && e.data && e.data.mzsb === 'syn-res') fin(e.data.errs || []) }
      addEventListener('message', h);
      f.addEventListener('load', function () { try { f.contentWindow.postMessage({ mzsb: 'syn', items: items }, '*') } catch (x) { fin([]) } });
      setTimeout(function () { fin([]) }, 4000);
      f.src = '/sandbox?' + Date.now(); document.body.appendChild(f);
    });
  }

  // ── model calls ────────────────────────────────────────────────
  // A single call that runs past CALL_CAP ms is dropped and retried once on the
  // next model up (strong) instead of waiting out a 20-30s stall.
  var CALL_CAP = 30000;
  async function askOnce(messages, maxTokens, strong, capMs) {
    var ctl = new AbortController(), to = setTimeout(function () { ctl.abort() }, capMs || 0);
    try {
      var r = await fetch(MSG, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
        body: JSON.stringify({ model: 'modrek-code', max_tokens: maxTokens || 2500, stream: false, system: '', strong: !!strong, csagent: true, messages: messages }),
        signal: ctl.signal
      });
      if (r.status === 429) { var re = new Error('HTTP 429'); re.rate = true; throw re }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var j = await r.json().catch(function () { return {} });
      return (j.content || []).filter(function (c) { return c && c.type === 'text' }).map(function (c) { return c.text }).join('').trim();
    } finally { clearTimeout(to) }
  }
  var BUSY = 'الموديلات المجانية مشغولة دلوقتي، جرب بعد دقيقة';
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
  async function ask(messages, maxTokens, strong) {
    var tries = 0;
    while (true) {
      try {
        return await askOnce(messages, maxTokens, strong, CALL_CAP);
      } catch (e) {
        var rate = !!e && e.rate;
        var aborted = !!e && (e.name === 'AbortError' || /abort/i.test(String(e.message || '')));
        if (rate) {
          if (tries < 2) { tries++; await wait(tries === 1 ? 1500 : 4000); continue }
          if (!strong) { strong = true; tries = 0; line('⬆️ المزود رد بحد للاستخدام — بجرب الموديل اللي بعده', '#e0b36a'); continue }
          var be = new Error(BUSY); be.busy = true; throw be
        }
        if (!aborted) throw e;
        if (strong) throw new Error('الموديل خد أكتر من ' + Math.round(CALL_CAP / 1000) + ' ثانية ووقفناه');
        return await askOnce(messages, maxTokens, true, CALL_CAP);
      }
    }
  }

  // A rate-limited run keeps its work: the conversation is parked and the launcher
  // resumes from it instead of starting over.
  var RESUME_KEY = 'modrek_agent_resume';
  function saveResume(prompt, msgs, rounds) {
    try { localStorage.setItem(RESUME_KEY, JSON.stringify({ prompt: prompt, msgs: (msgs || []).slice(-12), rounds: rounds || 0, ts: Date.now() })) } catch (e) {}
  }
  function loadResume() {
    try { var r = JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); return (r && r.msgs && r.msgs.length) ? r : null } catch (e) { return null }
  }
  function clearResume() { try { localStorage.removeItem(RESUME_KEY) } catch (e) {} }

  // Pull the first JSON object out of a model reply, tolerating prose around it.
  function pickJson(text) {
    var s = String(text || '');
    var i = s.indexOf('{');
    while (i !== -1) {
      var depth = 0, inStr = false, esc = false;
      for (var k = i; k < s.length; k++) {
        var ch = s[k];
        if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') { inStr = true; continue; }
        if (ch === '{') depth++;
        else if (ch === '}') { depth--; if (depth === 0) { try { return JSON.parse(s.slice(i, k + 1)) } catch (e) { break } } }
      }
      i = s.indexOf('{', i + 1);
    }
    return null;
  }

  // ── diff ───────────────────────────────────────────────────────
  function lineDiff(a, b) {
    var A = String(a || '').split('\n'), B = String(b || '').split('\n');
    var out = [], add = 0, del = 0;
    var n = A.length, m = B.length;
    // cheap LCS on line hashes; project files are small enough
    var dp = [];
    for (var i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)) }
    for (i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    i = 0; j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { out.push({ t: ' ', s: A[i] }); i++; j++ }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ t: '-', s: A[i] }); del++; i++ }
      else { out.push({ t: '+', s: B[j] }); add++; j++ }
    }
    while (i < n) { out.push({ t: '-', s: A[i] }); del++; i++ }
    while (j < m) { out.push({ t: '+', s: B[j] }); add++; j++ }
    return { rows: out, add: add, del: del };
  }

  // ── tools ──────────────────────────────────────────────────────
  var TOOLS = {
    list: function () { return files().map(function (f) { return f.n + ' (' + f.t.split('\n').length + ' lines)' }).join('\n') || '(المشروع فاضي)' },
    read: function (a) {
      var f = files().filter(function (x) { return x.n === a.path })[0];
      if (!f) return 'مفيش ملف اسمه ' + a.path;
      return f.t.slice(0, 12000);
    },
    search: function (a) {
      var q = String(a.query || ''), hits = [];
      files().forEach(function (f) {
        f.t.split('\n').forEach(function (line, i) { if (line.indexOf(q) !== -1 && hits.length < 20) hits.push(f.n + ':' + (i + 1) + ': ' + line.trim().slice(0, 120)) });
      });
      return hits.length ? hits.join('\n') : 'مفيش نتائج لـ ' + q;
    },
    write: function (a) {
      var fs = files().slice(), found = false;
      fs.forEach(function (f) { if (f.n === a.path) { f.t = a.content || ''; found = true } });
      if (!found) fs.push({ n: a.path, t: a.content || '' });
      window.mzProjLoad(fs, { open: true, preview: false });
      return 'اتكتب ' + a.path + ' (' + (a.content || '').split('\n').length + ' سطر)';
    },
    edit: function (a) {
      var fs = files().slice(), hit = null;
      fs.forEach(function (f) { if (f.n === a.path) hit = f });
      if (!hit) return 'مفيش ملف اسمه ' + a.path;
      var before = hit.t;
      if (before.indexOf(a.old) === -1) return 'النص القديم مش موجود في ' + a.path + '، اقرا الملف الأول';
      var after = before.replace(a.old, a.new);
      if (after === before) {
        var why = String(a.old) === String(a.new)
          ? 'الـ old والـ new اللي بعتهم متطابقين حرفيًا، فمفيش أي تغيير. لازم new يكون النص الجديد المختلف.'
          : 'التعديل ده موجود في الملف بالفعل، فمفيش تغيير.';
        return { text: 'مفيش أي تغيير في ' + a.path + ' (0 سطر). ' + why + '\nمحتوى الملف دلوقتي:\n' + before.slice(0, 3000), noop: true };
      }
      hit.t = after;
      window.mzProjLoad(fs, { open: true, preview: false });
      var d = lineDiff(before, hit.t);
      return { text: 'اتعدل ' + a.path + ' +' + d.add + ' -' + d.del, diff: d };
    },
    del: function (a) {
      var fs = files().filter(function (f) { return f.n !== a.path });
      window.mzProjLoad(fs, { open: true, preview: false });
      return 'اتحذف ' + a.path;
    },
    run: async function () {
      try { (window.mzAgentErrors || []).length = 0 } catch (e) {}
      // syntax check first: the preview can swallow a parse error and look clean
      var syn = [], items = [];
      function check(name, code) {
        if (/\b(import|export)\s/.test(code)) return; // modules can't be checked this way
        items.push([name, code])
      }
      files().forEach(function (f) {
        if (/\.js$/i.test(f.n)) check(f.n, f.t);
        else if (/\.html?$/i.test(f.n)) {
          var re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, m, i = 0;
          while ((m = re.exec(f.t))) { i++; check(f.n + ' (script ' + i + ')', m[1]) }
        }
      });
      syn = await synCheck(items);
      window.mzProjPreview && window.mzProjPreview();
      await new Promise(function (r) { setTimeout(r, 1200) });
      var errs = syn.concat((window.mzAgentErrors || []).slice(0, 6));
      return errs.length ? 'أخطاء في المعاينة:\n' + errs.slice(0, 6).join('\n') : 'المعاينة اشتغلت بدون أخطاء';
    },
    memo: function (a) { memSet(String(a.content || '')); return 'اتحدثت ذاكرة المشروع' },
    done: function () { return 'خلصنا' }
  };

  // ── UI ─────────────────────────────────────────────────────────
  var box, planEl, logEl, statusEl, runBtn, undoBtn, memBtn, reqEl;

  function ui() {
    if (box) return box;
    box = document.createElement('div');
    box.id = 'mzAgent';
    box.style.cssText = 'position:fixed;inset:0;z-index:950;background:#0d0d10;color:#e8e8ea;display:none;flex-direction:column;padding:14px;gap:10px;font-family:inherit';
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px';
    var title = document.createElement('div');
    title.textContent = 'الوكيل — Code Studio';
    title.style.cssText = 'color:#f0d9a0;font-weight:600';
    var close = document.createElement('button');
    close.textContent = '✕';
    close.style.cssText = 'background:none;border:0;color:#f0d9a0;font-size:20px;cursor:pointer';
    close.onclick = function () { box.style.display = 'none' };
    var tools = document.createElement('div');
    tools.style.cssText = 'display:flex;gap:8px;align-items:center';
    undoBtn = document.createElement('button');
    undoBtn.textContent = 'تراجع';
    undoBtn.style.cssText = 'background:#191920;border:1px solid #3a3a44;color:#f0d9a0;border-radius:8px;padding:5px 10px;font-family:inherit;font-size:12px;cursor:pointer';
    undoBtn.onclick = undo;
    memBtn = document.createElement('button');
    memBtn.textContent = 'الذاكرة';
    memBtn.style.cssText = undoBtn.style.cssText;
    memBtn.onclick = function () {
      var cur = memGet();
      var v = prompt('ذاكرة المشروع (بتتقرا في أول كل تشغيل)', cur);
      if (v == null) return;
      memSet(v);
      line('🧠 اتحدثت ذاكرة المشروع (' + String(v).split('\n').length + ' سطر)', '#f0d9a0');
    };
    tools.appendChild(undoBtn); tools.appendChild(memBtn);
    head.appendChild(title); head.appendChild(tools); head.appendChild(close);
    statusEl = document.createElement('div');
    statusEl.style.cssText = 'font-size:12px;color:#9b9b9b;direction:rtl;text-align:right';
    reqEl = document.createElement('div');
    reqEl.style.cssText = 'font-size:13px;direction:rtl;text-align:right;display:none;flex-direction:column;gap:3px;border:1px solid #23232a;border-radius:10px;padding:8px;background:#101014';
    planEl = document.createElement('div');
    planEl.style.cssText = 'font-size:13px;direction:rtl;text-align:right;display:flex;flex-direction:column;gap:4px;max-height:26vh;overflow:auto';
    logEl = document.createElement('div');
    logEl.style.cssText = 'flex:1;overflow:auto;font-family:ui-monospace,Menlo,monospace;font-size:12px;direction:ltr;text-align:left;border:1px solid #23232a;border-radius:10px;padding:10px;white-space:pre-wrap;line-height:1.55';
    box.appendChild(head); box.appendChild(statusEl); box.appendChild(reqEl); box.appendChild(planEl); box.appendChild(logEl);
    document.body.appendChild(box);
    return box;
  }

  var AR = /[\u0600-\u06FF]/;
  function dirOf(t) { return AR.test(String(t)) ? 'rtl' : 'ltr' }
  function line(text, color, forceDir) {
    ui();
    var d = document.createElement('div');
    d.textContent = String(text == null ? '' : text);
    var plain = d.textContent || '';
    var dir = forceDir || dirOf(plain);
    d.setAttribute('dir', dir);
    d.style.textAlign = dir === 'rtl' ? 'right' : 'left';
    d.style.whiteSpace = 'pre-wrap';
    d.style.wordBreak = 'normal';
    d.style.overflowWrap = 'anywhere';
    d.style.unicodeBidi = 'isolate';
    if (color) d.style.color = color;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
    return d;
  }

  var REQS = [], SAT = {};

  function drawReqs() {
    ui();
    if (!REQS.length) { reqEl.style.display = 'none'; return }
    reqEl.style.display = 'flex';
    reqEl.innerHTML = '';
    var t = document.createElement('div');
    t.textContent = 'المتطلبات (' + Object.keys(SAT).filter(function (k) { return SAT[k] }).length + '/' + REQS.length + ')';
    t.style.cssText = 'color:#f0d9a0;font-size:12px;margin-bottom:2px';
    reqEl.appendChild(t);
    REQS.forEach(function (r, i) {
      var ok = !!SAT[i];
      var row = document.createElement('div');
      row.textContent = (ok ? '✓ ' : '○ ') + (r && r.t ? r.t : String(r));
      row.style.color = ok ? '#7fbf7f' : '#d8d8da';
      if (r && r.re) {
        var pat = document.createElement('span');
        pat.textContent = '  /' + r.re + '/';
        pat.setAttribute('dir', 'ltr');
        pat.style.cssText = 'color:#6f6f77;font:11px ui-monospace,monospace;unicode-bidi:isolate';
        row.appendChild(pat);
      }
      reqEl.appendChild(row);
    });
  }

  async function extractReqs(userPrompt) {
    try {
      var r = await ask([{ role: 'user', content: 'استخرج المتطلبات القابلة للتحقق من الطلب ده (٦ بنود كتير). لكل متطلب عنوان قصير بالمصري. لو عندك تعبير regex بسيط يساعد كفلتر سريع اكتبه في re، ومش شرط. رد بـ JSON واحد بس: {"reqs":[{"t":"...","re":"..."}]}\n\nالطلب: ' + userPrompt }], 600);
      var o = pickJson(r);
      if (o && Array.isArray(o.reqs)) {
        return o.reqs.map(function (x) {
          if (typeof x === 'string') return { t: x, re: '' };
          return { t: String((x && x.t) || ''), re: String((x && x.re) || '') };
        }).filter(function (x) { return x.t }).slice(0, 6);
      }
    } catch (e) {}
    return [];
  }

  // Deterministic: a requirement counts only when the code itself matches its pattern.
  function checkReqs() {
    var all = '';
    try { all = files().map(function (f) { return f.n + '\n' + f.t }).join('\n') } catch (e) {}
    SAT = {};
    var STORE_REQ = /(localStorage|sessionStorage|تخزين|يحفظ|محفوظ|بقاء|يفضل|ريفريش|refresh|reload|تحديث الصفحة)/i;
    var writesStore = /\.setItem\s*\(/.test(all), readsStore = /\.getItem\s*\(/.test(all);
    REQS.forEach(function (r, i) {
      try { if (r.re && new RegExp(r.re, 'i').test(all)) SAT[i] = true } catch (e) {}
      if (!SAT[i] && STORE_REQ.test(String(r.t || '')) && writesStore && readsStore) SAT[i] = true;
    });
    drawReqs();
  }

  // A requirement whose regex misses the code is not proof the code is missing it:
  // the regex is model-written and often names an API the model then implemented
  // differently. Ask once, on the real file content, before spending a whole round.
  async function verifyReqs(titles) {
    var code = '';
    try { code = files().map(function (f) { return '// ' + f.n + '\n' + f.t }).join('\n\n') } catch (e) {}
    var ok = [];
    try {
      var r = await ask([{ role: 'user', content: 'دي متطلبات ودي ملفات المشروع. احكم على كل متطلب من اللي الكود بيعمله وقت التشغيل، مش من كلمات إنجليزية أو أسماء متغيرات. الكود عربي أو مكتوب بأي لغة، والمهم السلوك: لو التطبيق بيحفظ القيمة في التخزين ويقراها لما يفتح الصفحة يبقى "بقاء الرقم بعد الريفريش" بيتحقق، حتى لو مفيش كلمة refresh ولا كلمة ريفريش في الكود. نفس الحكاية للإضافة والحذف والتبديل. متأكدش حاجة مش موجودة. رد بـ JSON واحد: {"ok":["نص المتطلب", ...]} وبس اللي بيتحقق فعلاً.\n\nالمتطلبات:\n' + titles.map(function (t) { return '- ' + t }).join('\n') + '\n\nالملفات:\n' + code.slice(0, 7000) }], 500);
      var o = pickJson(r);
      if (o && Array.isArray(o.ok)) ok = o.ok.map(function (x) { return String(x || '') });
    } catch (e) {}
    return ok;
  }

  function drawPlan(items, doneIdx) {
    ui();
    planEl.innerHTML = '';
    (items || []).forEach(function (t, i) {
      var row = document.createElement('div');
      var done = i < doneIdx;
      row.textContent = (done ? '✓ ' : '○ ') + t;
      row.style.color = done ? '#7fbf7f' : '#d8d8da';
      planEl.appendChild(row);
    });
  }

  function diffBlock(d) {
    ui();
    var wrap = document.createElement('div');
    wrap.style.cssText = 'margin:4px 0 8px;border:1px solid #23232a;border-radius:8px;overflow:hidden';
    var head = document.createElement('div');
    head.textContent = '  +' + d.add + '  -' + d.del + '   (اضغط للعرض)';
    head.style.cssText = 'cursor:pointer;background:#16161b;padding:4px 8px;color:#bbb';
    var body = document.createElement('div');
    body.style.cssText = 'display:none;max-height:220px;overflow:auto;background:#0f0f13';
    d.rows.slice(0, 200).forEach(function (r) {
      var l = document.createElement('div');
      l.textContent = r.t + ' ' + r.s;
      l.setAttribute('dir', 'ltr');
      l.style.cssText = 'padding:0 8px;white-space:pre-wrap;color:' + (r.t === '+' ? '#6cc76c' : r.t === '-' ? '#e06c6c' : '#9a9a9e') + ';background:' + (r.t === '+' ? 'rgba(60,160,60,.12)' : r.t === '-' ? 'rgba(180,60,60,.12)' : 'transparent');
      body.appendChild(l);
    });
    head.onclick = function () { body.style.display = body.style.display === 'none' ? 'block' : 'none' };
    wrap.appendChild(head); wrap.appendChild(body);
    logEl.appendChild(wrap);
    logEl.scrollTop = logEl.scrollHeight;
  }

  var SYS = [
    'أنت وكيل برمجة داخل مُدرِك. بتشتغل في خطوات: بتخطط الأول، وبعدين بتنفذ أداة واحدة في كل رد.',
    'ردّ دايماً بـ JSON واحد بس، بدون أي كلام براه:',
    '{"plan":["خطوة","خطوة"],"tool":"list|read|write|edit|search|del|run|memo|done","args":{...},"say":"سطر عربي قصير للمستخدم","reqs":[0,1]}',
    '"reqs" = أرقام المتطلبات اللي الكود الحالي بيحققها فعلاً (من قايمة المتطلبات اللي هتوصلك). متحطش رقم إلا لو الكود فيه الحاجة دي بالفعل.',
    'الأدوات: list (بدون args) — read {path} — write {path,content} — edit {path,old,new} — search {query} — del {path} — run (بدون args) — memo {content} — done {summary}.',
    'ممنوع أي HTML أو ماركداون في "say"؛ نص عادي قصير بس.',
    'قواعد: اكتب ملفات كاملة وصحيحة، RTL عربي، تصميم متجاوب، بدون placeholders. متستخدمش edit قبل ما تقرا الملف. استخدم run بعد أي تعديل كبير. لو المعاينة فيها أخطاء صلحها. متقولش done غير لما المشروع يشتغل.'
  ].join('\n');

  var running = false;

  // Requirements check: the syntax check proves the code runs, not that it does what was asked.
  // Before accepting done, read the files back against the request and list what is missing.
  async function missingParts(userPrompt) {
    try {
      var listing = files().map(function (f) { return '--- ' + f.n + ' ---\n' + f.t.slice(0, 3500) }).join('\n');
      var r = await ask([{ role: 'user', content: 'راجع الكود ده مقابل طلب المستخدم. اذكر المتطلبات اللي ناقصة فعلاً في الكود بس (مش تحسينات). رد بـ JSON واحد بس: {"missing":["بند"]} وخليها [] لو كله موجود.\n\nالطلب: ' + userPrompt + '\n\n' + listing }], 500, true);
      var o = pickJson(r);
      return (o && Array.isArray(o.missing)) ? o.missing.filter(Boolean).slice(0, 5) : [];
    } catch (e) { return [] }
  }

  // keep a short project memory file so the next run starts with context
  async function saveMemory(userPrompt, summary) {
    try {
      var cur = memory();
      var listing = files().map(function (f) { return f.n + ' (' + f.t.split('\n').length + ' سطر)' }).join(', ');
      var r = await ask([{ role: 'user', content: 'اكتب ذاكرة المشروع في 12 سطر بالكتير، بالمصري، بدون أي مقدمات أو ماركداون: المشروع بيعمل إيه، الملفات، التقنيات، قواعد الشغل.\n\nالطلب: ' + userPrompt + '\n\nالملفات: ' + listing + '\n\nملخص آخر تشغيل: ' + summary + '\n\nالذاكرة القديمة:\n' + (cur || '(فاضية)') }], 700);
      if (r && r.length > 20) { memSet(r); line('🧠 اتحدثت ذاكرة المشروع', '#8f8f95') }
    } catch (e) {}
  }

  async function start(userPrompt) {
    if (running) return;
    var parked = null;
    if (!userPrompt) { parked = loadResume(); if (parked) userPrompt = parked.prompt }
    running = true;
    ui();
    box.style.display = 'flex';
    logEl.innerHTML = '';
    planEl.innerHTML = '';
    statusEl.textContent = 'بخطط…';
    window.mzAgentErrors = [];
    REQS = []; SAT = {}; drawReqs();

    var mem = memGet();
    var ctx = 'طلب المستخدم: ' + userPrompt + '\n';
    if (mem) ctx += '\n[ذاكرة المشروع]\n' + mem + '\n';
    var fs = files();
    ctx += '\nالملفات الحالية: ' + (fs.length ? fs.map(function (f) { return f.n }).join(', ') : '(فاضي)');

    REQS = await extractReqs(userPrompt);
    SAT = {}; drawReqs();
    if (REQS.length) ctx += '\n\nالمتطلبات:\n' + REQS.map(function (r, i) { return i + ') ' + r.t }).join('\n');
    var plan = [], doneIdx = 0, summary = '', rounds = 0, lastRun = '', bad = 0, doneTried = false, lastErr = '', errRepeat = 0, strongMode = false, strongFails = 0, verifyCount = 0, gaps = [], lastNoop = '', noopCount = 0, lastChangeRound = 0, doneNudge = false, noopStreak = 0, t0 = Date.now(), BUDGET_MS = 140000;
    var msgs = parked ? parked.msgs.slice() : [{ role: 'user', content: SYS + '\n\n' + ctx }];
    if (parked) { rounds = parked.rounds || 0; line('↩️ بكمل من المكان اللي وقفنا فيه', '#e0b36a') }

    try {
      while (rounds < TOTAL_ROUNDS) {
        rounds++;
        if (rounds > 1 && (rounds - 1) % CHUNK === 0) line('↻ بكمل تلقائيًا (دورة ' + rounds + ' من ' + TOTAL_ROUNDS + ')', '#e0b36a');
        if (Date.now() - t0 > BUDGET_MS) {
          checkReqs();
          var leftB = REQS.map(function (r, i) { return SAT[i] ? null : r.t }).filter(Boolean);
          if (!doneNudge && lastRun && lastRun.indexOf('أخطاء') !== 0 && !leftB.length) {
            doneNudge = true;
            line('⏱️ قربنا على آخر الوقت والمعاينة نضيفة — بطلب done', '#e0b36a');
            msgs.push({ role: 'user', content: 'المعاينة شغالة بدون أخطاء وكل المتطلبات موجودة. رد بـ JSON واحد فيه {"tool":"done","args":{"summary":"ملخص قصير بالمصري"}} وخلاص.' });
          } else {
            summary = 'وقفت على الوقت: ' + rounds + ' دورة في ' + Math.round((Date.now() - t0) / 1000) + ' ثانية' + (lastRun ? ' — آخر معاينة: ' + String(lastRun).split('\n')[0] : '');
            line('⏱️ خلص الوقت المسموح للدورة الواحدة — وقفت وحفظت اللي اتعمل', '#e0b36a');
            break
          }
        }
        if (lastChangeRound && rounds - lastChangeRound >= 2 && (!lastRun || lastRun.indexOf('أخطاء') !== 0)) {
          checkReqs();
          var leftNow = REQS.map(function (r, i) { return SAT[i] ? null : r.t }).filter(Boolean);
          if (!doneNudge && lastRun && lastRun.indexOf('أخطاء') !== 0 && !leftNow.length) {
            doneNudge = true;
            line('↺ المعاينة نضيفة وكل المتطلبات متحققة — بطلب done', '#e0b36a');
            msgs.push({ role: 'user', content: 'المعاينة شغالة بدون أخطاء وكل المتطلبات موجودة. رد بـ JSON واحد فيه {"tool":"done","args":{"summary":"ملخص قصير بالمصري"}} وخلاص.' });
            continue
          }
          summary = 'وقفت: آخر دورتين مفيش أي تعديل في الملفات' + (lastRun ? ' — آخر معاينة: ' + String(lastRun).split('\n')[0] : '');
          line('⚠️ دورتين من غير أي تعديل — وقفت', '#e0b36a');
          break
        }
        statusEl.textContent = 'دورة ' + rounds + ' من ' + TOTAL_ROUNDS + '…';
        var reply = await ask(msgs, 2600, strongMode);
        var obj = pickJson(reply);
        if (!obj) {
          bad++;
          line('⚠️ رد غير مفهوم من الموديل، بنكمل', '#e0b36a');
          msgs.push({ role: 'assistant', content: String(reply || '').slice(0, 2000) });
          msgs.push({ role: 'user', content: 'رد بـ JSON واحد بس بالشكل المطلوب، وكمل من المكان اللي وقفت فيه.' });
          if (bad >= 3) { summary = 'وقفت لأن الردود بقت مش مفهومة. آخر حالة: ' + (lastRun || 'مفيش تشغيل'); break }
          continue
        }
        bad = 0;

        if (Array.isArray(obj.plan) && obj.plan.length) { plan = obj.plan.slice(0, 8); drawPlan(plan, doneIdx) }

        var tool = String(obj.tool || '').toLowerCase();
        var args = obj.args || {};
        var say = obj.say ? String(obj.say).slice(0, 200) : '';

        if (tool === 'done') {
          checkReqs();
          var unmarked = REQS.map(function (r, i) { return SAT[i] ? null : r.t }).filter(Boolean);
          if (unmarked.length && verifyCount < 1) {
            verifyCount++;
            statusEl.textContent = 'براجع المتطلبات…';
            var okList = await verifyReqs(unmarked);
            REQS.forEach(function (r, i) {
              if (!SAT[i] && okList.indexOf(r.t) > -1) { SAT[i] = true; line('✔ الكود بيحقق: ' + r.t, '#7fbf7f') }
            });
            drawReqs();
            unmarked = REQS.map(function (r, i) { return SAT[i] ? null : r.t }).filter(Boolean);
          }
          // The verifier read the real files and is the authority. A requirement it
          // cannot confirm is recorded by name and the run ends clean; no round can
          // settle a disagreement that is about how the code is written.
          if (unmarked.length) {
            line('🔍 متطلبات مش قادر أتأكد منها من الكود: ' + unmarked.join(' / '), '#e0b36a');
            gaps = unmarked.slice();
          } else {
            line('🔍 كل المتطلبات متأكد منها من الكود', '#7fbf7f');
            gaps = [];
          }
          if (lastRun && lastRun.indexOf('أخطاء') === 0 && !doneTried) {
            doneTried = true;
            msgs.push({ role: 'assistant', content: JSON.stringify(obj) });
            msgs.push({ role: 'user', content: 'المعاينة فيها أخطاء لسه، متقولش done قبل ما تصلحها وتشغّل run تاني.' });
            line('↺ المعاينة فيها أخطاء، هكمل إصلاح', '#e0b36a');
            continue
          }
          summary = String((args && args.summary) || obj.say || 'خلصنا').slice(0, 800);
          doneIdx = plan.length;
          drawPlan(plan, doneIdx);
          break;
        }
        if (!TOOLS[tool]) { msgs.push({ role: 'assistant', content: JSON.stringify(obj) }); msgs.push({ role: 'user', content: 'الأداة "' + tool + '" مش موجودة. اختار من list, read, write, edit, search, del, run, done.' }); continue }

        var label = tool;
        if (tool === 'read') label = 'Read ' + (args.path || '');
        else if (tool === 'write') label = 'Write ' + (args.path || '') + ' (' + String(args.content || '').split('\n').length + ' lines)';
        else if (tool === 'edit') label = 'Edit ' + (args.path || '');
        else if (tool === 'search') label = 'Search "' + (args.query || '') + '"';
        else if (tool === 'del') label = 'Delete ' + (args.path || '');
        else if (tool === 'run') label = 'Run preview';
        else if (tool === 'list') label = 'List files';
        else if (tool === 'memo') label = 'Update memory';
        var ln = line('● ' + label, '#7fb3d5', 'ltr');

        if (tool === 'del' && !confirm('الوكيل عايز يحذف ' + (args.path || '') + '. موافق؟')) {
          msgs.push({ role: 'assistant', content: JSON.stringify(obj) });
          msgs.push({ role: 'user', content: 'المستخدم رفض الحذف. كمّل من غيره.' });
          line('  ✕ اتلغى الحذف', '#e0b36a');
          continue;
        }

        if (tool === 'write' || tool === 'edit' || tool === 'del') snap(label);
        var mutates = (tool === 'write' || tool === 'edit' || tool === 'del');
        var out = await TOOLS[tool](args);
        var noopHit = !!(out && out.noop);
        if (out && out.diff) { diffBlock(out.diff); out = out.text }
        var obs = typeof out === 'string' ? out : (out && out.text ? out.text : JSON.stringify(out));
        if (tool === 'run') {
          lastRun = obs;
          if (obs.indexOf('أخطاء') === 0) {
            if (obs === lastErr) errRepeat++; else { lastErr = obs; errRepeat = 1 }
            if (errRepeat >= 2 && !strongMode) {
              strongMode = true;
              line('⬆️ نفس الخطأ اتكرر — ببدّل لأقوى موديل مجاني متاح', '#e0b36a');
            } else if (strongMode && obs === lastErr) {
              strongFails++;
              if (strongFails >= 3) {
                summary = 'وقفت: جربت أقوى موديلات مجانية 3 مرات ومقدرتش أصلح الخطأ. آخر خطأ: ' + obs.split('\n').slice(0, 3).join(' / ');
                line('⚠️ الموديلات المجانية فشلت 3 مرات — وقفت وهاقول الحقيقة', '#e0b36a');
                break;
              }
            }
          } else { lastErr = ''; errRepeat = 0; strongFails = 0; strongMode = false }
        }
        obs.split('\n').slice(0, 6).forEach(function (o) { line('  ' + o, obs.indexOf('أخطاء') === 0 ? '#e06c6c' : '#8f8f95', 'ltr') });
        if (say) line('› ' + say, '#c9c9cc', 'rtl');
        if (mutates && !noopHit) { lastChangeRound = rounds; noopStreak = 0 }
        if (noopHit) noopStreak++;
        if (mutates || tool === 'run') checkReqs();
        doneIdx = Math.min(plan.length, doneIdx + (tool === 'run' ? 0 : 1));
        drawPlan(plan, doneIdx);

        msgs.push({ role: 'assistant', content: JSON.stringify(obj) });
        if (noopHit) {
          var nk = tool + ':' + (args.path || '') + ':' + String(args.old || '').slice(0, 160) + '>' + String(args.new || '').slice(0, 160);
          if (nk === lastNoop) noopCount++; else { lastNoop = nk; noopCount = 1 }
          if (!strongMode) { strongMode = true; line('⬆️ التعديل مسجلش أي تغيير — ببدّل لأقوى موديل مجاني', '#e0b36a') }
          var previewBroken = !!(lastRun && lastRun.indexOf('أخطاء') === 0);
          if (noopCount >= 2 && !previewBroken) {
            summary = 'وقفت: ' + (args.path || 'الملف') + ' اتعدل مرتين ومفيش أي سطر اتغير، فالملف زي ما هو. محتاج تعديل واضح أو إعادة كتابة الملف كامل.';
            line('⚠️ نفس التعديل من غير أي تغيير مرتين — وقفت', '#e0b36a');
            break
          }
          if (noopCount >= 2 && previewBroken) {
            strongMode = true;
            line('⚠️ تعديل من غير تغيير والمعاينة لسه فيها أخطاء — بطلب إعادة كتابة الملف', '#e0b36a');
            msgs.push({ role: 'assistant', content: JSON.stringify(obj) });
            msgs.push({ role: 'user', content: 'التعديل مسجلش أي تغيير، والمعاينة لسه فيها أخطاء:\n' + String(lastRun).split('\n').slice(0, 4).join('\n') + '\n\nاقرا الملف الحالي واكتبه كامل بـ write بعد ما تصلح الخطأ ده. متستخدمش edit تاني. JSON واحد.' });
            continue
          }
          if (noopStreak >= 3) {
            summary = 'وقفت: 3 تعديلات ورا بعض من غير أي تغيير في الملفات. الملف زي ما هو — محتاج إعادة كتابة كاملة بـ write.';
            line('⚠️ 3 تعديلات من غير أي تغيير — وقفت', '#e0b36a');
            break
          }
          msgs.push({ role: 'user', content: '[نتيجة edit] ' + obs.slice(0, 3000) + '\n\nمفيش أي سطر اتغير. متعيدش نفس التعديل ده. عدّل نص موجود فعلاً في الملف اللي فوق، أو اكتب الملف كامل بـ write. JSON واحد.' });
          continue
        }
        if (strongMode && tool === 'run' && obs.indexOf('أخطاء') === 0) {
          var badFile = (obs.split('\n')[1] || '').split(':')[0].replace(/\s*\(script.*/, '').trim();
          var badSrc = '';
          try { badSrc = (files().filter(function (f) { return f.n === badFile })[0] || {}).t || '' } catch (e) {}
          msgs.push({ role: 'user', content: '[تصحيح مركّز] الملف ' + badFile + ' فيه الخطأ ده بالظبط:\n' + obs.split('\n').slice(1, 4).join('\n') + '\n\nمحتوى الملف دلوقتي:\n' + badSrc.slice(0, 3000) + '\n\nصلّح السطر الغلط بس وارجع الملف كامل بـ write، ومتغيّرش أي حاجة تانية. JSON واحد.' });
        } else {
          msgs.push({ role: 'user', content: '[نتيجة ' + tool + ']\n' + obs.slice(0, 4000) + '\n\nالخطوة الجاية؟ JSON واحد.' });
        }
        if (msgs.length > 12) msgs = [msgs[0]].concat(msgs.slice(-10));
      }
      if (!summary) summary = lastRun || 'خلصت الدورات المتاحة.';
      statusEl.textContent = 'خلص';
      var stillMissing = REQS.map(function (r, i) { return SAT[i] ? null : r.t }).filter(Boolean);
      stillMissing.forEach(function (m) { if (gaps.indexOf(m) < 0) gaps.push(m) });
      if (gaps && gaps.length) summary += ' | لسه ناقص: ' + gaps.join(' / ');
      line('— ' + summary, '#f0d9a0', 'rtl');
      try { window.mzProjOpen && window.mzProjOpen(); window.mzProjPreview && window.mzProjPreview() } catch (e) {}
      try { await saveMemory(userPrompt, summary) } catch (e) {}
      clearResume();
      if (window.showToast) try { showToast('الوكيل خلص') } catch (e) {}
    } catch (e) {
      statusEl.textContent = 'وقفت';
      if (e && e.busy) {
        line('⚠️ ' + e.message, '#e0b36a');
        saveResume(userPrompt, msgs, rounds);
        line('الشغل محفوظ — اضغط «الوكيل» تاني وهنكمل من مكانه', '#e0b36a');
      } else line('⚠️ ' + (e && e.message || e), '#e06c6c');
    } finally {
      running = false;
    }
  }

  window.mzAgent = { start: start, get running() { return running } };

  // launcher inside the project panel header
  function mount() {
    var h = document.querySelector('.mz-proj-h');
    if (!h || h.querySelector('#mzAgentBtn')) return;
    var b = document.createElement('button');
    b.id = 'mzAgentBtn';
    b.textContent = 'الوكيل · MAX';
    b.style.cssText = 'background:#f0d9a0;color:#151517;border:0;border-radius:8px;padding:6px 12px;font-family:inherit;font-weight:600;cursor:pointer';
    b.onclick = function () {
      if (window.mzGate && !mzGate('max')) return;
      if (loadResume()) { start(''); return }
      var p = prompt('عايز تبني إيه؟');
      if (p) start(p);
    };
    h.insertBefore(b, h.firstChild);
  }
  setInterval(mount, 1500);
})();
