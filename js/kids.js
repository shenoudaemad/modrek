/* خريطة مصر: حكاية بالصوت والصور بس، من غير كتابة على الشاشة. */
(function () {
  'use strict';
  var API = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev';
  var COL = { lower: '#5fb85a', upper: '#ff9f43', desert: '#e8a13c', border: '#8f7ce8', none: '#3d9be0' };
  var BADGE = { intro: 'star', lower: 'wheat', upper: 'boat', desert: 'palm', border: 'sign', recap: 'star' };

  var SCENES = [
    { id: 'intro', region: null, mood: 'happy', pos: 'intro', icons: [],
      nar: 'أهلاً بيك يا بطل. أنا نور. هنلفّ مصر كلها مع بعض. يلا نبدأ.' },
    { id: 'lower', region: 'lower', mood: 'happy', pos: 'lower', icons: ['tower', 'anchor', 'boat', 'dome', 'wheat'],
      nar: 'دي الدلتا، في شمال مصر. الأرض خضرا، والزرع كتير. النيل بيقسّمها لفرعين. وبعدين بيوصل البحر.' },
    { id: 'upper', region: 'upper', mood: 'happy', pos: 'upper', icons: ['pyramid', 'tomb', 'obelisk', 'water', 'columns'],
      nar: 'وده الصعيد، في جنوب مصر. النيل بيمشي هنا من الجنوب للشمال. وعلى ضفتيه مدن كتير، زي الأقصر وأسوان.' },
    { id: 'desert', region: 'desert', mood: 'think', pos: 'desert', icons: ['palm', 'dune', 'fossil', 'temple'],
      nar: 'وده الصحرا الغربية. فيها واحات كتير. والواحة زي جزيرة خضرا وسط الرمل. فيها مية، وفيها نخل.' },
    { id: 'border', region: 'border', mood: 'happy', pos: 'border', icons: ['sign', 'peak', 'fish', 'gate', 'temple'],
      nar: 'دي مدن على أطراف مصر. سيناء مثلث كبير بين خليجين. وفيها جبال وبحر حلو. وفي الجنوب أبو سمبل.' },
    { id: 'recap', region: null, mood: 'cheer', pos: 'recap', icons: [],
      nar: 'برافو عليك! عرفت شمال مصر وجنوبها. وعرفت الصحرا والمدن اللي على الأطراف. يلا نلعب.' }
  ];

  var QUIZ = [
    { type: 'map', key: 'lower', say: 'اضغط على الدلتا الخضرا، في شمال مصر.' },
    { type: 'map', key: 'upper', say: 'فين الصعيد؟ اضغط عليه.' },
    { type: 'map', key: 'desert', say: 'اضغط على الصحرا الغربية. فيها الواحات.' },
    { type: 'tiles', say: 'أنهي صورة فيها النيل؟', a: 0, pics: ['water', 'dune', 'peak'] },
    { type: 'tiles', say: 'أنهي صورة فيها الأهرامات؟', a: 1, pics: ['palm', 'pyramid', 'anchor'] }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var el = { intro: $('intro'), start: $('start'), guide: $('stage-guide'), guideUse: $('guide-use'), badge: $('stage-badge'), badgeUse: $('badge-use'), chips: $('stage-chips'), bar: $('bar-fill'), prev: $('prev'), play: $('play'), playUse: $('play-use'), next: $('next'), skip: $('skip') };

  /* ---------- الصوت (يتولّد مرة واحدة ويتخزّن) ---------- */
  var cache = {};
  function tts(text) {
    if (cache[text]) return cache[text];
    var p = fetch(API + '/v1/tts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, lang: 'ar', voice: 'Leda' })
    }).then(function (r) {
      if (!r.ok) throw new Error('tts ' + r.status);
      return r.blob();
    }).then(function (b) {
      if (!b || b.size < 500) throw new Error('empty');
      return URL.createObjectURL(b);
    });
    p.catch(function () { delete cache[text]; });
    cache[text] = p;
    return p;
  }

  var cur = null;
  function stopCur() { if (cur) { try { cur.pause(); } catch (e) {} if (cur.parentNode) cur.parentNode.removeChild(cur); cur = null; } }
  function speak(text, onend) {
    stopCur();
    var mine = null;
    return tts(text).then(function (url) {
      stopCur();
      var a = new Audio(url); a.hidden = true; a.preload = 'auto';
      document.body.appendChild(a); cur = a; mine = a;
      a.addEventListener('ended', function () { if (cur === a && onend) onend(); });
      return a.play().then(function () { return a; });
    }).catch(function () { if (onend) window.setTimeout(onend, 4500); return null; });
  }

  function unlock() {
    try { var a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA='); a.volume = 0.01; a.play().catch(function () {}); } catch (e) {}
  }

  /* ---------- الحكاية ---------- */
  var idx = 0, playing = false, raf = null, mode = 'story';
  var regions = Array.prototype.slice.call(document.querySelectorAll('#stage path.region[data-region]'));
  var dots = {};
  document.querySelectorAll('#stage circle.dot[data-city]').forEach(function (d) { dots[d.dataset.city] = d; });
  var CITY_BY = {
    lower: ['cairo', 'alex', 'mansoura', 'tanta', 'damietta', 'portsaid', 'zagazig', 'banha'],
    upper: ['benisuef', 'minya', 'asyut', 'sohag', 'qena', 'luxor', 'aswan'],
    desert: ['siwa', 'bahariya', 'farafra', 'kharga', 'dakhla'],
    border: ['sallum', 'abusimbel', 'halaib', 'shalateen', 'rafah', 'taba', 'sharm']
  };

  function setBar(p) { el.bar.style.width = Math.max(0, Math.min(1, p)) * 100 + '%'; }
  function setPlayIcon(on) { el.playUse.setAttribute('href', on ? '#i-pause' : '#i-play'); el.play.setAttribute('aria-label', on ? 'وقّف' : 'شغّل'); }

  function paint(i) {
    var s = SCENES[i];
    var col = COL[s.region || 'none'];
    el.badge.style.setProperty('--rc', col);
    el.badgeUse.setAttribute('href', '#i-' + BADGE[s.id]);
    el.guideUse.setAttribute('href', '#g-' + s.mood);
    el.guide.setAttribute('data-pos', s.pos);
    el.chips.innerHTML = '';
    s.icons.forEach(function (n, k) {
      var c = document.createElement('span');
      c.className = 'chip-city';
      c.style.animationDelay = (250 + k * 160) + 'ms';
      c.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
      el.chips.appendChild(c);
    });
    regions.forEach(function (g) {
      var on = s.region && g.dataset.region === s.region;
      g.classList.toggle('is-active', !!on);
      g.classList.toggle('dim', !!s.region && !on);
    });
    Object.keys(dots).forEach(function (k) { dots[k].classList.remove('is-lit'); });
    if (s.region) CITY_BY[s.region].forEach(function (k, j) {
      window.setTimeout(function () { if (SCENES[idx] === s && dots[k]) dots[k].classList.add('is-lit'); }, 300 + j * 220);
    });
    el.guide.classList.remove('pop'); void el.guide.offsetWidth; el.guide.classList.add('pop');
  }

  function tick() {
    if (!playing || !cur || !cur.duration) { if (playing) raf = requestAnimationFrame(tick); return; }
    setBar((idx + Math.min(cur.currentTime / cur.duration, 1)) / SCENES.length);
    raf = requestAnimationFrame(tick);
  }

  function playScene() {
    stopCur();
    if (raf) cancelAnimationFrame(raf);
    if (!playing) return;
    speak(SCENES[idx].nar, function () { if (playing) advance(); });
    raf = requestAnimationFrame(tick);
    var n = SCENES[idx + 1]; if (n) tts(n.nar).catch(function () {});
  }

  function go(i) { idx = Math.max(0, Math.min(SCENES.length - 1, i)); paint(idx); setBar(idx / SCENES.length); playScene(); }
  function advance() { if (idx >= SCENES.length - 1) { toQuiz(); return; } go(idx + 1); }
  function toQuiz() {
    playing = false; setPlayIcon(false); stopCur(); if (raf) cancelAnimationFrame(raf); setBar(1);
    startQuiz();
    $('quiz').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  el.play.addEventListener('click', function () {
    playing = !playing; setPlayIcon(playing);
    if (!playing) { if (cur) cur.pause(); if (raf) cancelAnimationFrame(raf); }
    else if (cur && !cur.ended) { cur.play().catch(function () {}); raf = requestAnimationFrame(tick); }
    else playScene();
  });
  el.next.addEventListener('click', function () { playing = true; setPlayIcon(true); advance(); });
  el.prev.addEventListener('click', function () { playing = true; setPlayIcon(true); go(idx - 1); });
  el.skip.addEventListener('click', toQuiz);

  if (el.intro && el.start) {
    document.body.classList.add('intro-open');
    window.scrollTo(0, 0);
    paint(0);
    el.start.addEventListener('click', function () {
      unlock();
      el.intro.classList.add('is-gone');
      document.body.classList.remove('intro-open');
      window.setTimeout(function () { el.intro.hidden = true; }, 340);
      playing = true; setPlayIcon(true);
      go(0);
    });
    el.start.focus({ preventScroll: true });
    // الصوت الأول يتجهّز وإحنا في شاشة البداية
    tts(SCENES[0].nar).catch(function () {});
  }

  /* ---------- اللعبة: صور بس ---------- */
  var qi = 0, got = 0, locked = false;
  var qmap = $('q-map'), qtiles = $('q-tiles'), qend = $('q-end'), qstars = $('q-stars');
  var STAR = '<svg class="q-star" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';

  function renderStars() {
    var h = ''; for (var i = 0; i < QUIZ.length; i++) h += STAR;
    qstars.innerHTML = h;
    Array.prototype.forEach.call(qstars.children, function (s, i) { if (i < got) s.classList.add('on'); });
  }

  function startQuiz() { qi = 0; got = 0; renderStars(); showQ(false); }

  function showQ(silent) {
    var q = QUIZ[qi];
    locked = false;
    qend.hidden = true;
    qmap.hidden = q.type !== 'map';
    qtiles.hidden = q.type !== 'tiles';
    $('q-say').hidden = false;
    if (q.type === 'map') {
      var svg = document.querySelector('#stage svg.map').cloneNode(true);
      svg.removeAttribute('id');
      svg.querySelectorAll('.region').forEach(function (g) {
        g.classList.remove('is-active', 'dim');
        function pick() { answerMap(q, g, svg); }
        g.addEventListener('click', pick);
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
      svg.querySelectorAll('.dot').forEach(function (d) { d.classList.remove('is-lit'); });
      qmap.innerHTML = ''; qmap.appendChild(svg);
    } else {
      qtiles.innerHTML = '';
      q.pics.forEach(function (p, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'q-tile'; b.setAttribute('aria-label', 'اختار');
        b.innerHTML = '<svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + p + '"/></svg><span class="mk"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-check"/></svg></span>';
        b.addEventListener('click', function () { answerTile(q, i, b); });
        qtiles.appendChild(b);
      });
    }
    if (!silent) { speak(q.say); var nx = QUIZ[qi + 1]; if (nx) tts(nx.say).catch(function () {}); }
  }

  function mark(tile, ok) {
    var mk = tile.querySelector('.mk');
    if (mk) mk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + (ok ? 'check' : 'x') + '"/></svg>';
  }

  function correct() {
    got += 1; renderStars();
    locked = true;
    speak('برافو!', null);
    window.setTimeout(next, 1800);
  }
  function wrong() { speak('جرّب تاني.', null); }

  function answerMap(q, g, svg) {
    if (locked) return;
    if (g.dataset.region === q.key) { g.classList.add('q-right'); correct(); }
    else {
      g.classList.add('q-wrong');
      svg.parentNode.classList.remove('shake'); void svg.parentNode.offsetWidth; svg.parentNode.classList.add('shake');
      window.setTimeout(function () { g.classList.remove('q-wrong'); }, 700);
      wrong();
    }
  }
  function answerTile(q, i, tile) {
    if (locked) return;
    if (i === q.a) { tile.classList.add('right'); mark(tile, true); correct(); }
    else { tile.classList.remove('wrong'); void tile.offsetWidth; tile.classList.add('wrong'); mark(tile, false); wrong(); }
  }

  function next() {
    if (qi < QUIZ.length - 1) { qi += 1; showQ(); return; }
    qmap.hidden = true; qtiles.hidden = true; $('q-say').hidden = true; qend.hidden = false;
    speak('خلّصنا! أنت شاطر جداً.', null);
  }

  $('q-say').addEventListener('click', function () { speak(QUIZ[qi].say); });
  $('q-again').addEventListener('click', function () { startQuiz(); });

  renderStars();
  showQ(true);
})();
