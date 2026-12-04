/* محافظات مصر: جولات بحكايات وأصوات، من غير فقرات. */
(function () {
  'use strict';
  var API = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev';
  var D = JSON.parse(document.getElementById('data').textContent);
  var GOV = D.gov, ROUNDS = D.rounds;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- صوت ---------- */
  var cache = {};
  function tts(text) {
    if (cache[text]) return cache[text];
    var p = fetch(API + '/v1/tts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, lang: 'ar', voice: 'Leda' })
    }).then(function (r) { if (!r.ok) throw new Error('tts ' + r.status); return r.blob(); })
      .then(function (b) { if (!b || b.size < 500) throw new Error('empty'); return URL.createObjectURL(b); });
    p.catch(function () { delete cache[text]; });
    cache[text] = p;
    return p;
  }
  var cur = null, spk = 0;
  function stop() { if (cur) { try { cur.pause(); } catch (e) {} if (cur.parentNode) cur.parentNode.removeChild(cur); cur = null; } }
  function speak(text, onend) {
    stop();
    var my = ++spk;
    return tts(text).then(function (url) {
      if (my !== spk) return null;
      stop();
      var a = new Audio(url); a.hidden = true; a.preload = 'auto';
      document.body.appendChild(a); cur = a;
      a.addEventListener('ended', function () { if (cur === a && onend) onend(); });
      return a.play().catch(function () { if (onend) setTimeout(onend, 4200); });
    }).catch(function () { if (onend && my === spk) setTimeout(function () { if (my === spk) onend(); }, 4200); return null; });
  }
  function unlock() { try { var a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA='); a.volume = .01; a.play().catch(function () {}); } catch (e) {} }

  var SCENES_PIC = {"pyramid": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gSky)\"/><circle cx=\"168\" cy=\"24\" r=\"13\" fill=\"#ffd166\"/><path d=\"M0 96h200v24H0z\" fill=\"url(#gSand)\"/><path d=\"M30 96l38-56 38 56z\" fill=\"#f7e6bd\"/><path d=\"M68 40l38 56H30z\" fill=\"#e0c58e\" opacity=\".9\"/><path d=\"M104 96l30-42 30 42z\" fill=\"#f0dcb0\"/><path d=\"M134 54l30 42h-60z\" fill=\"#d9bd85\" opacity=\".85\"/><path d=\"M0 96h200\" stroke=\"#c9a86a\" stroke-width=\"2\"/></svg>", "mosque": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gSky)\"/><path d=\"M0 100h200v20H0z\" fill=\"url(#gSand)\"/><rect x=\"66\" y=\"60\" width=\"68\" height=\"40\" rx=\"4\" fill=\"#fff8ea\"/><path d=\"M100 30c14 6 22 16 22 26H78c0-10 8-20 22-26z\" fill=\"#7fc4f0\"/><path d=\"M100 26v-6\" stroke=\"#c9a86a\" stroke-width=\"3\"/><circle cx=\"100\" cy=\"18\" r=\"3\" fill=\"#ffd166\"/><rect x=\"52\" y=\"46\" width=\"10\" height=\"54\" rx=\"3\" fill=\"#fff8ea\"/><rect x=\"138\" y=\"46\" width=\"10\" height=\"54\" rx=\"3\" fill=\"#fff8ea\"/><path d=\"M52 46l5-10 5 10zM138 46l5-10 5 10z\" fill=\"#7fc4f0\"/><path d=\"M92 100V82a8 8 0 0 1 16 0v18z\" fill=\"#c9a86a\"/></svg>", "temple": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gSky)\"/><path d=\"M0 100h200v20H0z\" fill=\"url(#gSand)\"/><rect x=\"34\" y=\"36\" width=\"132\" height=\"12\" rx=\"3\" fill=\"#e8cfa0\"/><rect x=\"42\" y=\"48\" width=\"14\" height=\"52\" fill=\"#f7e6bd\"/><rect x=\"66\" y=\"48\" width=\"14\" height=\"52\" fill=\"#efdcae\"/><rect x=\"90\" y=\"48\" width=\"14\" height=\"52\" fill=\"#f7e6bd\"/><rect x=\"114\" y=\"48\" width=\"14\" height=\"52\" fill=\"#efdcae\"/><rect x=\"138\" y=\"48\" width=\"14\" height=\"52\" fill=\"#f7e6bd\"/><path d=\"M34 30h132l-8-8H42z\" fill=\"#e0c58e\"/><path d=\"M0 100h200\" stroke=\"#c9a86a\" stroke-width=\"2\"/></svg>", "boat": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gSky)\"/><path d=\"M0 74c40-8 80 8 120 0s60-6 80 0v46H0z\" fill=\"url(#gWater)\"/><path d=\"M0 84c40-6 80 6 120 0s60-6 80 0\" stroke=\"#eaf9ff\" stroke-width=\"3\" fill=\"none\" opacity=\".8\"/><path d=\"M62 84h76l-10 14H72z\" fill=\"#a9743f\"/><path d=\"M100 84V34\" stroke=\"#8a5c37\" stroke-width=\"4\"/><path d=\"M103 36l38 44h-38z\" fill=\"#fffaf0\"/><path d=\"M97 40L66 80h31z\" fill=\"#fdf3dd\"/></svg>", "oasis": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"#ffe9c4\"/><circle cx=\"166\" cy=\"26\" r=\"14\" fill=\"#ffb35c\"/><path d=\"M0 78c40-26 80-26 110 0z\" fill=\"#f7d9a0\"/><path d=\"M60 92c50-30 100-30 140 0z\" fill=\"#efc98c\"/><path d=\"M0 100h200v20H0z\" fill=\"#ffe9c4\"/><ellipse cx=\"128\" cy=\"102\" rx=\"40\" ry=\"10\" fill=\"url(#gWater)\"/><path d=\"M64 100V66\" stroke=\"#8a5c37\" stroke-width=\"5\"/><path d=\"M64 66c-16-16-34-8-38 2 14-6 24-2 38-2zM64 66c16-16 34-8 38 2-14-6-24-2-38-2z\" fill=\"url(#gGreen)\"/><path d=\"M46 100V76\" stroke=\"#8a5c37\" stroke-width=\"4\"/><path d=\"M46 76c-12-12-26-6-28 2 10-5 18-2 28-2zM46 76c12-12 26-6 28 2-10-5-18-2-28-2z\" fill=\"url(#gGreen)\"/></svg>", "coral": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gWater)\"/><path d=\"M0 30c30-6 60 6 90 0s60-6 110 0\" stroke=\"#bfe6ff\" stroke-width=\"3\" fill=\"none\" opacity=\".6\"/><path d=\"M20 100V74c-8-6-8-14 0-18 6 6 6 12 0 18\" stroke=\"#ff8f6b\" stroke-width=\"8\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M52 100V70c10-8 10-18 0-22-8 8-8 16 0 22\" stroke=\"#ffb35c\" stroke-width=\"8\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M150 100V72c-10-8-10-18 0-22 8 8 8 16 0 22\" stroke=\"#c98fe8\" stroke-width=\"8\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M0 104c40-8 80 6 120 0s60-4 80 0v16H0z\" fill=\"#e8d39a\"/><path d=\"M96 56c14-8 28-2 34 6-14 8-28 2-34-6z\" fill=\"#ffd166\"/><circle cx=\"104\" cy=\"60\" r=\"2\" fill=\"#3b2f22\"/><path d=\"M130 62l8-6v12z\" fill=\"#ffd166\"/></svg>", "tower": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gSky)\"/><path d=\"M0 104h200v16H0z\" fill=\"url(#gSand)\"/><path d=\"M92 104V44h16v60z\" fill=\"#e8eef4\"/><path d=\"M88 44h24l-12-14z\" fill=\"#7fc4f0\"/><path d=\"M92 60h16M92 76h16M92 92h16\" stroke=\"#b9d0e0\" stroke-width=\"2\"/><path d=\"M84 104V86h8v18zM108 104V86h8v18z\" fill=\"#cfe0ec\"/><circle cx=\"100\" cy=\"24\" r=\"4\" fill=\"#ffd166\"/></svg>", "museum": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gSky)\"/><path d=\"M0 100h200v20H0z\" fill=\"url(#gSand)\"/><path d=\"M40 46h120l-12-14H52z\" fill=\"#e0c58e\"/><rect x=\"46\" y=\"46\" width=\"108\" height=\"54\" fill=\"#fbf3dd\"/><rect x=\"56\" y=\"56\" width=\"12\" height=\"34\" fill=\"#e8cfa0\"/><rect x=\"76\" y=\"56\" width=\"12\" height=\"34\" fill=\"#e8cfa0\"/><rect x=\"96\" y=\"56\" width=\"12\" height=\"34\" fill=\"#e8cfa0\"/><rect x=\"116\" y=\"56\" width=\"12\" height=\"34\" fill=\"#e8cfa0\"/><rect x=\"136\" y=\"56\" width=\"12\" height=\"34\" fill=\"#e8cfa0\"/><path d=\"M40 46h120\" stroke=\"#c9a86a\" stroke-width=\"3\"/></svg>", "bridge": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"url(#gSky)\"/><path d=\"M0 78c40-6 80 8 120 0s60-6 80 0v42H0z\" fill=\"url(#gWater)\"/><rect x=\"18\" y=\"58\" width=\"164\" height=\"10\" rx=\"3\" fill=\"#e8cfa0\"/><path d=\"M34 68a16 16 0 0 1 32 0M84 68a16 16 0 0 1 32 0M134 68a16 16 0 0 1 32 0\" fill=\"none\" stroke=\"#d9b478\" stroke-width=\"6\"/><rect x=\"30\" y=\"68\" width=\"10\" height=\"16\" fill=\"#c9a86a\"/><rect x=\"80\" y=\"68\" width=\"10\" height=\"16\" fill=\"#c9a86a\"/><rect x=\"130\" y=\"68\" width=\"10\" height=\"16\" fill=\"#c9a86a\"/><rect x=\"180\" y=\"68\" width=\"10\" height=\"16\" fill=\"#c9a86a\"/></svg>", "tent": "<svg viewBox=\"0 0 200 120\"><rect width=\"200\" height=\"120\" fill=\"#ffd9a8\"/><circle cx=\"170\" cy=\"24\" r=\"13\" fill=\"#ffb35c\"/><path d=\"M0 92c50-24 100-24 140 0z\" fill=\"#f7cf94\"/><path d=\"M0 104h200v16H0z\" fill=\"#ffdfae\"/><path d=\"M62 104l26-42 26 42z\" fill=\"#c98f5a\"/><path d=\"M88 62l26 42H62z\" fill=\"#b07b4f\"/><path d=\"M88 76l14 28H74z\" fill=\"#8a5c37\"/><path d=\"M132 104c0-10 4-16 11-18 5-1 8 2 9 5 3-2 7-1 8 2 2 5-2 8-7 8-4 1-9 2-12 3\" fill=\"#e0a866\"/><path d=\"M140 86v18M148 85v19M155 88v16\" stroke=\"#c98f5a\" stroke-width=\"3\"/></svg>"};
  var PIC_OF = {"pyramid": "pyramid", "tomb": "temple", "dome": "mosque", "temple": "temple", "columns": "temple", "obelisk": "temple", "boat": "boat", "anchor": "boat", "water": "bridge", "cap": "museum", "library": "museum", "palm": "oasis", "dune": "oasis", "fish": "coral", "tent": "tent", "tower": "tower", "bridge": "bridge", "sign": "tent", "star": "pyramid"};

  /* ---------- الخريطة والتكبير ---------- */
  var svg = document.querySelector('#stage svg.map');
  var BASE = [0, 0, 1010, 1030];
  var vb = BASE.slice();
  var anim = null;
  function setVB(v) { vb = v; svg.setAttribute('viewBox', v.map(function (n) { return Math.round(n); }).join(' ')); }
  function zoomTo(box) {
    if (anim) cancelAnimationFrame(anim);
    var from = vb.slice(), t0 = performance.now(), dur = 460;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      setVB(from.map(function (v, i) { return v + (box[i] - v) * e; }));
      if (k < 1) anim = requestAnimationFrame(step);
    }
    anim = requestAnimationFrame(step);
  }
  var govEls = {};
  Array.prototype.forEach.call(document.querySelectorAll('.gov'), function (g) { govEls[g.dataset.gov] = g; });
  function govsOf(region) { return Object.keys(GOV).filter(function (k) { return GOV[k].r === region; }); }
  function boxFor(region) {
    var xs = [], ys = [];
    govsOf(region).forEach(function (k) {
      var c = govEls[k].querySelector('.gov-dot');
      xs.push(+c.getAttribute('cx')); ys.push(+c.getAttribute('cy'));
    });
    var minx = Math.min.apply(null, xs), maxx = Math.max.apply(null, xs);
    var miny = Math.min.apply(null, ys), maxy = Math.max.apply(null, ys);
    var cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    var size = Math.max(maxx - minx, maxy - miny) * 1.18 + 110;
    size = Math.max(240, Math.min(1150, size));
    return [cx - size / 2, cy - size / 2, size, size];
  }

  /* ---------- الحالة ---------- */
  var ri = 0, stars = 0, sel = null, inChallenge = false, chTarget = null, locked = false;
  var STAR = '<svg class="st" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';
  function paintStars() {
    var h = '';
    for (var i = 0; i < ROUNDS.length; i++) h += STAR;
    $('stars').innerHTML = h;
    Array.prototype.forEach.call($('stars').children, function (s, i) { if (i < stars) s.classList.add('on'); });
  }

  function select(k, say) {
    if (sel) govEls[sel].classList.remove('is-sel');
    sel = k;
    govEls[k].classList.add('is-sel');
    var g = GOV[k];
    $('lm-use').setAttribute('href', '#i-' + g.ic);
    var pic = $('lm-pic');
    pic.innerHTML = SCENES_PIC[PIC_OF[g.ic] || 'pyramid'] || '';
    $('card-gov').textContent = g.n;
    $('card-lm').textContent = g.lm;
    if (say !== false) speak(g.n + '. ' + g.say);
  }

  function enterRound(i) {
    ri = i; inChallenge = false; locked = false; sel = null;
    var r = ROUNDS[i];
    $('guide-use').setAttribute('href', '#' + r.ch);
    $('pill-use').setAttribute('href', '#i-' + r.ic);
    $('region-name').textContent = r.name;
    $('challenge-line').hidden = true;
    $('lm-use').setAttribute('href', '#i-star');
    $('card-gov').textContent = 'دوس على محافظة';
    $('card-lm').textContent = 'تسمع حكايتها';
    Object.keys(govEls).forEach(function (k) {
      var g = govEls[k];
      g.classList.remove('is-sel', 'q-right', 'q-wrong');
      g.classList.toggle('dimmed', GOV[k].r !== r.id);
    });
    zoomTo(boxFor(r.id));
    speak(r.say);
    var nx = ROUNDS[i + 1]; if (nx) tts(nx.say).catch(function () {});
  }

  function tapGov(k) {
    if (inChallenge) { tryChallenge(k); return; }
    if (GOV[k].r !== ROUNDS[ri].id) { speak('دي مش في الجولة دي. جرّب محافظة تانية.'); return; }
    select(k);
  }

  function startChallenge() {
    var r = ROUNDS[ri];
    inChallenge = true; locked = false;
    chTarget = r.target;
    var g = GOV[chTarget];
    $('challenge-line').hidden = false;
    $('challenge-line').textContent = 'فين ' + g.n + '؟';
    Object.keys(govEls).forEach(function (k) { govEls[k].classList.remove('q-right', 'q-wrong', 'is-sel'); });
    speak('فين ' + g.n + '؟ دوس عليها.');
  }

  function tryChallenge(k) {
    if (locked) return;
    var el = govEls[k];
    if (k === chTarget) {
      locked = true;
      el.classList.add('q-right');
      select(k, false);
      stars = Math.max(stars, ri + 1); paintStars();
      speak('برافو! ' + GOV[k].n + ' فيها ' + GOV[k].lm + '.', function () {
        if (ri < ROUNDS.length - 1) enterRound(ri + 1);
        else toQuiz();
      });
    } else {
      el.classList.remove('q-wrong'); void el.offsetWidth; el.classList.add('q-wrong');
      setTimeout(function () { el.classList.remove('q-wrong'); }, 700);
      speak('لأ، جرّب تاني.');
    }
  }

  /* ---------- الكويز النهائي ---------- */
  var QS = [
    { k: 'aswan', say: 'فين أسوان؟' },
    { k: 'alex', say: 'فين الإسكندرية؟' },
    { k: 'newvalley', say: 'فين الوادي الجديد؟' },
    { k: 'ssinai', say: 'فين جنوب سيناء؟' },
    { k: 'luxor', say: 'فين الأقصر؟' }
  ];
  var qi = 0, got = 0, qLocked = false;
  function toQuiz() {
    stop();
    $('quiz').hidden = false;
    $('round').hidden = true;
    qi = 0; got = 0;
    zoomTo(BASE);
    Object.keys(govEls).forEach(function (k) { govEls[k].classList.remove('dimmed', 'is-sel', 'q-right', 'q-wrong'); });
    paintQStars();
    askQ();
    $('quiz').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function paintQStars() {
    var h = '';
    for (var i = 0; i < QS.length; i++) h += '<svg class="q-star' + (i < got ? ' on' : '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';
    $('q-stars').innerHTML = h;
  }
  function askQ() {
    qLocked = false;
    $('q-end').hidden = true;
    $('q-tiles').hidden = true;
    Object.keys(govEls).forEach(function (k) { govEls[k].classList.remove('q-right', 'q-wrong'); });
    speak(QS[qi].say);
  }
  function answerQ(k) {
    if (qLocked) return;
    var el = govEls[k];
    if (k === QS[qi].k) {
      qLocked = true; el.classList.add('q-right'); got++; paintQStars();
      speak('برافو!', function () {
        if (qi < QS.length - 1) { qi++; askQ(); }
        else {
          $('q-end').hidden = false;
          speak('خلصنا! أنت شاطر جداً.');
        }
      });
    } else {
      el.classList.remove('q-wrong'); void el.offsetWidth; el.classList.add('q-wrong');
      setTimeout(function () { el.classList.remove('q-wrong'); }, 700);
      speak('لأ، جرّب تاني.');
    }
  }

  /* ---------- ربط الأحداث ---------- */
  Object.keys(govEls).forEach(function (k) {
    var g = govEls[k];
    g.addEventListener('click', function () { tapGov(k); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapGov(k); } });
  });
  $('challenge').addEventListener('click', startChallenge);
  $('next-round').addEventListener('click', function () { enterRound(Math.min(ROUNDS.length - 1, ri + 1)); });
  $('prev-round').addEventListener('click', function () { enterRound(Math.max(0, ri - 1)); });
  $('say-round').addEventListener('click', function () { speak(ROUNDS[ri].say); });
  $('say-card').addEventListener('click', function () { if (sel) speak(GOV[sel].n + '. ' + GOV[sel].say); });
  $('q-say').addEventListener('click', function () { speak(QS[qi].say); });
  $('q-again').addEventListener('click', function () {
    $('quiz').hidden = true; $('round').hidden = false;
    stars = 0; paintStars(); enterRound(0);
  });

  paintStars();
  var started = false;
  $('start').addEventListener('click', function () {
    unlock();
    var intro = $('intro');
    intro.classList.add('is-gone');
    window.setTimeout(function () { intro.hidden = true; }, 340);
    started = true;
    enterRound(0);
    tts(ROUNDS[1].say).catch(function () {});
  });
  if (!started) {
    // الاستعداد و احنا لسه في شاشة البداية
    tts(ROUNDS[0].say).catch(function () {});
    Object.keys(GOV).forEach(function (k) { /* noop */ });
  }
  setVB(BASE);
})();
