// The evaluation dashboard. It draws one run: the run summary from the engine, the rubric with its
// floors, and every case with the criterion that broke it. It reads window.EVAL_DEMO when no live run
// is loaded, and window.EVAL_LIVE when the admin endpoint has real rows, so the same page serves the
// demo today and production once the tables exist.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var D = window.EVAL_LIVE || window.EVAL_DEMO;
  if (!D) {
    document.getElementById('sub').textContent = 'مفيش بيانات تشغيل محمّلة.';
    return;
  }
  var run = D.run || {};
  var results = D.results || [];
  var rubric = D.rubric || [];
  var summary = {};
  try { summary = JSON.parse(run.summary_json || '{}'); } catch (e) { summary = {}; }

  var num = function (n) { return Number(n || 0).toLocaleString('en-US'); };
  var pct = function (n) { return Math.round(Number(n || 0) * 100) + '%'; };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  };

  $('sub').textContent = (D.label || '') + ' · ' + (run.cases || 0) + ' حالة · اتولد ' + String(D.generatedAt || '').slice(0, 16).replace('T', ' ');
  if (window.EVAL_LIVE) {
    var b = $('demoBadge');
    b.textContent = 'تشغيل حقيقي';
    b.className = 'badge';
  }

  // ── KPI row ──
  var passRate = run.cases ? run.passed / run.cases : 0;
  var kpis = [
    { v: pct(passRate), k: 'نسبة النجاح', h: num(run.passed) + ' من ' + num(run.cases) },
    { v: Math.round((run.score || 0) * 100), k: 'الدرجة الكلية', h: 'متوسط مرجّح للمعايير' },
    { v: '<span dir="ltr">' + num(run.latency_avg_ms) + ' ms</span>', k: 'متوسط الرد', h: '<span dir="ltr">p95 ' + num(run.latency_p95_ms) + ' ms</span>' },
    { v: num(run.tokens), k: 'توكنز', h: 'في التشغيل ده' },
  ];
  $('kpis').innerHTML = kpis.map(function (x) {
    return '<div class="kpi"><div class="v">' + x.v + '</div><div class="k">' + x.k + '</div><div class="h">' + x.h + '</div></div>';
  }).join('');

  // ── Criteria with their floors ──
  var byCrit = summary.byCriterion || {};
  $('crits').innerHTML = rubric.map(function (r) {
    var c = byCrit[r.id] || { avg: 0, pass: r.pass };
    var v = Math.round((c.avg || 0) * 100);
    return '<div class="crit">'
      + '<div class="n">' + esc(r.ar || r.id) + '</div>'
      + '<div class="track"><div class="fill" style="width:' + v + '%"></div><div class="floor" style="inset-inline-start:' + Math.round(r.pass * 100) + '%"></div></div>'
      + '<div class="pct">' + v + '%</div>'
      + '<div class="w">وزن ' + Math.round(r.weight * 100) + '%</div>'
      + '</div>';
  }).join('');

  // ── Language and category split ──
  var split = [];
  var byLang = summary.byLang || {};
  Object.keys(byLang).forEach(function (k) {
    split.push({ k: k === 'ar' ? 'عربي' : 'إنجليزي', v: pct(byLang[k].passRate), h: byLang[k].cases + ' حالة' });
  });
  var byCat = summary.byCategory || {};
  Object.keys(byCat).forEach(function (k) {
    split.push({ k: k, v: pct(byCat[k].passRate), h: byCat[k].cases + ' حالة' });
  });
  $('split').innerHTML = split.map(function (x) {
    return '<div class="item"><div class="k">' + esc(x.k) + '</div><div class="v">' + x.v + '</div><div class="k">' + esc(x.h) + '</div></div>';
  }).join('');

  // ── Latency and cost ──
  var slow = results.slice().sort(function (a, b) { return b.latency_ms - a.latency_ms; }).slice(0, 3);
  var lat = results.map(function (r) { return Number(r.latency_ms) || 0; });
  $('perf').innerHTML = [
    { k: 'أسرع رد', v: '<span dir="ltr">' + num(lat.length ? Math.min.apply(null, lat) : 0) + ' ms</span>' },
    { k: 'أبطأ رد', v: '<span dir="ltr">' + num(lat.length ? Math.max.apply(null, lat) : 0) + ' ms</span>' },
    { k: 'توكنز/حالة', v: Math.round((run.tokens || 0) / Math.max(1, run.cases)) },
  ].map(function (x) {
    return '<div class="item"><div class="k">' + x.k + '</div><div class="v">' + x.v + '</div></div>';
  }).join('');
  $('perfNote').textContent = 'أبطأ ٣ حالات: ' + slow.map(function (r) { return r.case_id + ' (' + num(r.latency_ms) + 'ms)'; }).join(' · ');

  // ── Failures, each naming the criterion that broke ──
  var failed = results.filter(function (r) { return !r.passed; });
  if (!failed.length) {
    $('fails').innerHTML = '<div class="why">مفيش حالات فاشلة في التشغيل ده.</div>';
  } else {
    $('fails').innerHTML = failed.map(function (r) {
      var broke = rubric.filter(function (x) {
        var c = (r.criteria || {})[x.id];
        return c && c.score < x.pass;
      }).map(function (x) {
        var c = r.criteria[x.id];
        return esc(x.ar || x.id) + ' <span class="why">(' + esc(c.why || '') + ')</span>';
      }).join('<br>');
      return '<div style="margin-bottom:12px"><div><b>' + esc(r.case_id) + '</b> <span class="pill">' + esc(r.category) + '</span>'
        + (r.defect ? ' <span class="why">' + esc(r.defect) + '</span>' : '') + '</div>'
        + '<div class="why" style="margin-top:4px">' + broke + '</div>'
        + '<div class="why" style="margin-top:4px;color:#8b86a0">' + esc(String(r.output || '').slice(0, 150)) + '</div></div>';
    }).join('');
  }

  // ── Every case ──
  $('rows').innerHTML = results.map(function (r) {
    var broke = rubric.filter(function (x) {
      var c = (r.criteria || {})[x.id];
      return c && c.score < x.pass;
    }).map(function (x) { return x.ar || x.id; }).join('، ');
    return '<tr>'
      + '<td>' + esc(r.case_id) + '</td>'
      + '<td>' + (r.lang === 'ar' ? 'عربي' : 'إنجليزي') + '</td>'
      + '<td>' + esc(r.category) + '</td>'
      + '<td class="score">' + Math.round((r.score || 0) * 100) + '</td>'
      + '<td class="' + (r.passed ? 'pass' : 'fail') + '">' + (r.passed ? 'نجح' : 'فشل') + '</td>'
      + '<td><span dir="ltr">' + num(r.latency_ms) + ' ms</span></td>'
      + '<td class="why">' + (broke ? esc(broke) : '—') + '</td>'
      + '</tr>';
  }).join('');

  $('foot').textContent = 'التشغيل ' + (run.id || '') + ' · ' + String(run.started_at || '').slice(0, 16).replace('T', ' ') + ' · ' + (run.tag || '');
})();
