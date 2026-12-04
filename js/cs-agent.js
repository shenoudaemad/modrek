// Modrek Code Studio — agentic coding loop.
// Plans first, then works in steps with a small tool set, shows every tool call
// as one compact transcript line, keeps a live todo list, and keeps going until
// the preview runs clean or the round budget is spent.
(function () {
  var MSG = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages';
  var MAX_ROUNDS = 14;

  function token() { try { return JSON.parse(localStorage.getItem('modrek_session') || '{}').token || '' } catch (e) { return '' } }
  function files() { try { return window.mzProjFiles ? window.mzProjFiles() : [] } catch (e) { return [] } }
  function memory() { try { return localStorage.getItem('modrek_project_memory') || '' } catch (e) { return '' } }

  // ── model calls ────────────────────────────────────────────────
  async function ask(messages, maxTokens) {
    var r = await fetch(MSG, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: JSON.stringify({ model: 'modrek-code', max_tokens: maxTokens || 2500, stream: false, system: '', messages: messages })
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var j = await r.json().catch(function () { return {} });
    return (j.content || []).filter(function (c) { return c && c.type === 'text' }).map(function (c) { return c.text }).join('').trim();
  }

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
      hit.t = before.replace(a.old, a.new);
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
      window.mzProjPreview && window.mzProjPreview();
      await new Promise(function (r) { setTimeout(r, 2200) });
      var errs = (window.mzAgentErrors || []).slice(0, 6);
      return errs.length ? 'أخطاء في المعاينة:\n' + errs.join('\n') : 'المعاينة اشتغلت بدون أخطاء';
    },
    done: function () { return 'خلصنا' }
  };

  // ── UI ─────────────────────────────────────────────────────────
  var box, planEl, logEl, statusEl, runBtn;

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
    head.appendChild(title); head.appendChild(close);
    statusEl = document.createElement('div');
    statusEl.style.cssText = 'font-size:12px;color:#9b9b9b;direction:rtl;text-align:right';
    planEl = document.createElement('div');
    planEl.style.cssText = 'font-size:13px;direction:rtl;text-align:right;display:flex;flex-direction:column;gap:4px;max-height:26vh;overflow:auto';
    logEl = document.createElement('div');
    logEl.style.cssText = 'flex:1;overflow:auto;font-family:ui-monospace,Menlo,monospace;font-size:12px;direction:ltr;text-align:left;border:1px solid #23232a;border-radius:10px;padding:10px;white-space:pre-wrap;line-height:1.55';
    box.appendChild(head); box.appendChild(statusEl); box.appendChild(planEl); box.appendChild(logEl);
    document.body.appendChild(box);
    return box;
  }

  var AR = /[\u0600-\u06FF]/;
  function dirOf(t) { return AR.test(String(t)) ? 'rtl' : 'ltr' }
  function line(html, color) {
    ui();
    var d = document.createElement('div');
    d.innerHTML = html;
    var plain = d.textContent || '';
    var dir = dirOf(plain);
    d.setAttribute('dir', dir);
    d.style.textAlign = dir === 'rtl' ? 'right' : 'left';
    if (color) d.style.color = color;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
    return d;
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
    '{"plan":["خطوة","خطوة"],"tool":"list|read|write|edit|search|del|run|done","args":{...},"say":"سطر عربي قصير للمستخدم"}',
    'الأدوات: list (بدون args) — read {path} — write {path,content} — edit {path,old,new} — search {query} — del {path} — run (بدون args) — done {summary}.',
    'قواعد: اكتب ملفات كاملة وصحيحة، RTL عربي، تصميم متجاوب، بدون placeholders. متستخدمش edit قبل ما تقرا الملف. استخدم run بعد أي تعديل كبير. لو المعاينة فيها أخطاء صلحها. متقولش done غير لما المشروع يشتغل.'
  ].join('\n');

  var running = false;

  async function start(userPrompt) {
    if (running) return;
    running = true;
    ui();
    box.style.display = 'flex';
    logEl.innerHTML = '';
    planEl.innerHTML = '';
    statusEl.textContent = 'بخطط…';
    window.mzAgentErrors = [];

    var mem = memory();
    var ctx = 'طلب المستخدم: ' + userPrompt + '\n';
    if (mem) ctx += '\n[ذاكرة المشروع]\n' + mem + '\n';
    var fs = files();
    ctx += '\nالملفات الحالية: ' + (fs.length ? fs.map(function (f) { return f.n }).join(', ') : '(فاضي)');

    var msgs = [{ role: 'user', content: SYS + '\n\n' + ctx }];
    var plan = [], doneIdx = 0, summary = '', rounds = 0, lastRun = '';

    try {
      while (rounds < MAX_ROUNDS) {
        rounds++;
        statusEl.textContent = 'دورة ' + rounds + ' من ' + MAX_ROUNDS + '…';
        var reply = await ask(msgs, 2600);
        var obj = pickJson(reply);
        if (!obj) { line('⚠️ رد غير مفهوم من الموديل، بنكمل', '#e0b36a'); msgs.push({ role: 'assistant', content: reply.slice(0, 2000) }); msgs.push({ role: 'user', content: 'رد بـ JSON واحد بس بالشكل المطلوب.' }); continue }

        if (Array.isArray(obj.plan) && obj.plan.length) { plan = obj.plan.slice(0, 8); drawPlan(plan, doneIdx) }
        var tool = String(obj.tool || '').toLowerCase();
        var args = obj.args || {};
        if (obj.say) line('› ' + String(obj.say).slice(0, 200), '#c9c9cc');

        if (tool === 'done') {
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
        var ln = line('● ' + label, '#7fb3d5');

        if (tool === 'del' && !confirm('الوكيل عايز يحذف ' + (args.path || '') + '. موافق؟')) {
          msgs.push({ role: 'assistant', content: JSON.stringify(obj) });
          msgs.push({ role: 'user', content: 'المستخدم رفض الحذف. كمّل من غيره.' });
          line('  ✕ اتلغى الحذف', '#e0b36a');
          continue;
        }

        var out = await TOOLS[tool](args);
        if (out && out.diff) { diffBlock(out.diff); out = out.text }
        var obs = typeof out === 'string' ? out : JSON.stringify(out);
        if (tool === 'run') lastRun = obs;
        obs.split('\n').slice(0, 6).forEach(function (o) { line('  ' + o, obs.indexOf('أخطاء') === 0 ? '#e06c6c' : '#8f8f95') });
        doneIdx = Math.min(plan.length, doneIdx + (tool === 'run' ? 0 : 1));
        drawPlan(plan, doneIdx);

        msgs.push({ role: 'assistant', content: JSON.stringify(obj) });
        msgs.push({ role: 'user', content: '[نتيجة ' + tool + ']\n' + obs.slice(0, 4000) + '\n\nالخطوة الجاية؟ JSON واحد.' });
        if (msgs.length > 12) msgs = [msgs[0]].concat(msgs.slice(-10));
      }
      if (!summary) summary = lastRun || 'خلصت الدورات المتاحة.';
      statusEl.textContent = 'خلص';
      line('— ' + summary, '#f0d9a0');
      try { window.mzProjOpen && window.mzProjOpen(); window.mzProjPreview && window.mzProjPreview() } catch (e) {}
      if (window.showToast) try { showToast('الوكيل خلص') } catch (e) {}
    } catch (e) {
      statusEl.textContent = 'وقفت';
      line('⚠️ ' + (e && e.message || e), '#e06c6c');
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
    b.textContent = 'الوكيل';
    b.style.cssText = 'background:#f0d9a0;color:#151517;border:0;border-radius:8px;padding:6px 12px;font-family:inherit;font-weight:600;cursor:pointer';
    b.onclick = function () {
      var p = prompt('عايز تبني إيه؟');
      if (p) start(p);
    };
    h.insertBefore(b, h.firstChild);
  }
  setInterval(mount, 1500);
})();
