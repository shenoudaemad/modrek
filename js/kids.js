(function () {
  'use strict';
  var API = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev';
  var D = JSON.parse(document.getElementById('data').textContent);
  var GOV = D.gov, PICS = D.pics;
  var $ = function (id) { return document.getElementById(id); };
  var cache = {}, cur = null, spk = 0;
  function tts(text) {
    if (cache[text]) return cache[text];
    var p = fetch(API + '/v1/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, lang: 'ar', voice: 'Leda' }) })
      .then(function (r) { if (!r.ok) throw new Error('tts ' + r.status); return r.blob(); })
      .then(function (b) { if (!b || b.size < 500) throw new Error('empty'); return URL.createObjectURL(b); });
    p.catch(function () { delete cache[text]; });
    cache[text] = p; return p;
  }
  function stop() { if (cur) { try { cur.pause(); } catch (e) {} if (cur.parentNode) cur.parentNode.removeChild(cur); cur = null; } }
  function speak(text, onend) {
    stop(); var my = ++spk;
    return tts(text).then(function (url) {
      if (my !== spk) return null;
      stop();
      var a = new Audio(url); a.hidden = true; a.preload = 'auto'; document.body.appendChild(a); cur = a;
      a.addEventListener('ended', function () { if (cur === a && onend) onend(); });
      return a.play().catch(function () { if (onend) setTimeout(onend, 4200); });
    }).catch(function () { if (onend && my === spk) setTimeout(function () { if (my === spk) onend(); }, 4200); return null; });
  }
  function unlock() { try { var a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA='); a.volume = .01; a.play().catch(function () {}); } catch (e) {} }

  var svg = document.getElementById('egymap');
  var BASE = [0, 0, 1000, 900], vb = BASE.slice(), anim = null;
  function setVB(v) { vb = v; svg.setAttribute('viewBox', v.map(Math.round).join(' ')); }
  function zoomTo(box) {
    if (anim) cancelAnimationFrame(anim);
    var from = vb.slice(), t0 = performance.now(), dur = 520;
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      setVB(from.map(function (v, i) { return v + (box[i] - v) * e; }));
      if (k < 1) anim = requestAnimationFrame(step);
    })(performance.now());
  }
  var els = {};
  Array.prototype.forEach.call(document.querySelectorAll('.gov-g'), function (g) { els[g.dataset.gov] = g; });
  var WORLD_OF = {};
  Object.keys(GOV).forEach(function (k) { WORLD_OF[k] = els[k] ? els[k].dataset.world : 'lower'; });
  function boxFor(world) {
    var keys = Object.keys(GOV).filter(function (k) { return WORLD_OF[k] === world; });
    var xs = keys.map(function (k) { return GOV[k].c[0]; }), ys = keys.map(function (k) { return GOV[k].c[1]; });
    var minx = Math.min.apply(null, xs), maxx = Math.max.apply(null, xs);
    var miny = Math.min.apply(null, ys), maxy = Math.max.apply(null, ys);
    var size = Math.max(maxx - minx, maxy - miny) * 1.5 + 170;
    size = Math.max(280, Math.min(1000, size));
    return [(minx + maxx) / 2 - size / 2, (miny + maxy) / 2 - size / 2, size, size];
  }

  var world = null, sel = null, score = 0, seen = {};
  function show(id) {
    ['screen-worlds', 'screen-map'].forEach(function (s) { $(s).hidden = s !== id; });
    $('hud').hidden = false;
  }
  function pick(k) {
    if (world && WORLD_OF[k] !== world) return;
    if (sel) els[sel].classList.remove('is-on');
    sel = k; els[k].classList.add('is-on');
    var g = GOV[k];
    $('sheet-pic').innerHTML = PICS[g.pic] || PICS.pyramid || '';
    $('sheet-gov').textContent = g.n;
    $('sheet-lm').textContent = g.lm;
    $('sheet').hidden = false;
    if (!seen[k]) { seen[k] = 1; score++; $('score').textContent = score; }
    speak(g.n + '. ' + g.say);
  }
  Object.keys(els).forEach(function (k) {
    els[k].addEventListener('click', function () { pick(k); });
    els[k].addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(k); } });
  });
  document.querySelectorAll('.world').forEach(function (b) {
    b.addEventListener('click', function () {
      world = b.dataset.world;
      show('screen-map');
      $('hud-title').textContent = b.querySelector('.world-name').textContent;
      Object.keys(els).forEach(function (k) {
        els[k].classList.toggle('is-dim', WORLD_OF[k] !== world);
        els[k].classList.remove('is-on');
      });
      $('sheet').hidden = true; sel = null;
      zoomTo(boxFor(world));
      var first = Object.keys(GOV).filter(function (k) { return WORLD_OF[k] === world; })[0];
      if (first) speak('عالم ' + b.querySelector('.world-name').textContent + '. دوس على أي محافظة.');
    });
  });
  $('home').addEventListener('click', function () {
    world = null; stop();
    Object.keys(els).forEach(function (k) { els[k].classList.remove('is-dim', 'is-on'); });
    $('sheet').hidden = true; $('hud-title').textContent = 'مغامرة في قلب مصر';
    zoomTo(BASE); show('screen-worlds');
  });
  $('say').addEventListener('click', function () { if (sel) speak(GOV[sel].n + '. ' + GOV[sel].say); });
  $('start').addEventListener('click', function () {
    unlock(); stop();
    var i = $('intro'); i.classList.add('is-gone');
    setTimeout(function () { i.hidden = true; }, 400);
    $('hud').hidden = false; show('screen-worlds');
    speak('أهلاً بيك! أنا نور، ومعايا آدم. هنلفّ مصر كلها. اختار عالم.');
  });
  setVB(BASE);
})();
