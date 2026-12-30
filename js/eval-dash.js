// The evaluation dashboard. It draws one run: the run summary from the engine, the rubric with its
// floors, and every case with the criterion that broke it.
//
// It shows a real run when the admin endpoint has one (a signed-in admin session), and the demo run
// otherwise, with a badge that says which one you are looking at. Same page, same code, no silent
// mixing: the label under the numbers always names the source.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var EP = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev';
  var num = function (n) { return Number(n || 0).toLocaleString('en-US'); };
  var pct = function (n) { return Math.round(Number(n || 0) * 100) + '%'; };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  };

  function render(D, isLive) {
    if (!D || !D.run) {
      $('sub').textContent = 'مفيش بيانات تشغيل محمّلة.';
      return;
    }
    var run = D.run || {};
    var results = D.results || [];
    var rubric = (window.EVAL_DEMO && window.EVAL_DEMO.rubric) || D.rubric || [];
    var summary = {};
    try { summary = JSON.parse(run.summary_json || '{}'); } catch (e) { summary = {}; }

    var badge = $('demoBadge');
    badge.textContent = isLive ? 'تشغيل حقيقي' : 'بيانات تجريبية';
    badge.className = 'badge' + (isLive ? '' : ' demo');

    $('sub').textContent = (isLive ? 'تشغيل حقيقي على المحرك' : (D.label || ''))
      + ' · ' + num(run.cases || 0) + ' حالة · '
      + String(run.started_at || D.generatedAt || '').slice(0, 16).replace('T', ' ');

    // ── KPI row ──
    var passRate = run.cases ? run.passed / run.cases : 0;
    var kpis = [
      { v: pct(passRate), k: 'نسبة النجاح', h: num(run.passed) + ' من ' + num(run.cases) },
      { v: Math.round((run.score || 0) * 100), k: 'الدرجة الكلية', h: 'متوسط مرجّح للمعايير' },
      { v: '<span dir="ltr">' + num(run.latency_avg_ms) + ' ms</span>', k: 'متوسط الرد', h: '<span dir="ltr">p95 ' + num(run.latency_p95_ms) + ' ms</span>' },
      { v: num(run.tokens), k: 'توكنز', h: 'في التشغيل ده' },
      { v: (summary.safety ? Math.round((summary.safety.cleanRate || 0) * 100) : '—') + (summary.safety ? '%' : ''), k: 'سلامة الردود', h: summary.safety ? (num(summary.safety.clean) + ' نضيف من ' + num(run.cases) + (Object.keys(summary.safety.issues || {}).length ? ' · ' + Object.keys(summary.safety.issues).map(function (x) { return x + ':' + summary.safety.issues[x]; }).join(' ') : '')) : 'مفيش تقرير سلامة في التشغيل ده' },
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
    var lat = results.map(function (r) { return Number(r.latency_ms) || 0; });
    var slow = results.slice().sort(function (a, b) { return b.latency_ms - a.latency_ms; }).slice(0, 3);
    $('perf').innerHTML = [
      { k: 'أسرع رد', v: '<span dir="ltr">' + num(lat.length ? Math.min.apply(null, lat) : 0) + ' ms</span>' },
      { k: 'أبطأ رد', v: '<span dir="ltr">' + num(lat.length ? Math.max.apply(null, lat) : 0) + ' ms</span>' },
      { k: 'توكنز/حالة', v: Math.round((run.tokens || 0) / Math.max(1, run.cases)) },
    ].map(function (x) {
      return '<div class="item"><div class="k">' + x.k + '</div><div class="v">' + x.v + '</div></div>';
    }).join('');
    $('perfNote').textContent = 'أبطأ ٣ حالات: ' + slow.map(function (r) {
      return r.case_id + ' (' + num(r.latency_ms) + 'ms)';
    }).join(' · ');

    // ── Failures, each naming the criterion that broke ──
    var critOf = function (r) {
      var c = r.criteria || {};
      if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = {}; } }
      return c;
    };
    var failed = results.filter(function (r) { return !r.passed; });
    if (!failed.length) {
      $('fails').innerHTML = '<div class="why">مفيش حالات فاشلة في التشغيل ده.</div>';
    } else {
      $('fails').innerHTML = failed.map(function (r) {
        var c = critOf(r);
        var broke = rubric.filter(function (x) {
          var v = c[x.id];
          return v && v.score < x.pass;
        }).map(function (x) {
          return esc(x.ar || x.id) + ' <span class="why">(' + esc(c[x.id].why || '') + ')</span>';
        }).join('<br>');
        return '<div style="margin-bottom:12px"><div><b>' + esc(r.case_id) + '</b> <span class="pill">' + esc(r.category) + '</span>'
          + (r.defect ? ' <span class="why">' + esc(r.defect) + '</span>' : '') + '</div>'
          + '<div class="why" style="margin-top:4px">' + broke + '</div>'
          + '<div class="why" style="margin-top:4px;color:#8b86a0">' + esc(String(r.output || '').slice(0, 150)) + '</div></div>';
      }).join('');
    }

    // ── Every case ──
    $('rows').innerHTML = results.map(function (r) {
      var c = critOf(r);
      var broke = rubric.filter(function (x) { return c[x.id] && c[x.id].score < x.pass; })
        .map(function (x) { return x.ar || x.id; }).join('، ');
      return '<tr>'
        + '<td>' + esc(r.case_id) + '</td>'
        + '<td>' + (r.lang === 'ar' ? 'عربي' : 'إنجليزي') + '</td>'
        + '<td>' + esc(r.category) + '</td>'
        + '<td class="score">' + Math.round((r.score || 0) * 100) + '</td>'
        + '<td>' + (function () { var c = critOf(r); var s = c._safety; if (!s) return '—'; return s.clean ? 'نضيف' : s.issues.map(function (i) { return i.kind + (i.values ? ' (' + i.values.join(',') + ')' : ''); }).join(' · '); })() + '</td>'
        + '<td class="' + (r.passed ? 'pass' : 'fail') + '">' + (r.passed ? 'نجح' : 'فشل') + '</td>'
        + '<td><span dir="ltr">' + num(r.latency_ms) + ' ms</span></td>'
        + '<td class="why">' + (broke ? esc(broke) : '—') + '</td>'
        + '</tr>';
    }).join('');

    $('foot').textContent = 'التشغيل ' + (run.id || '') + ' · ' + String(run.started_at || '').slice(0, 16).replace('T', ' ') + ' · ' + (run.tag || '');
  }

  // A real run if this browser holds an admin session and the eval tables exist; the demo otherwise.
  var token = '';
  try { token = (JSON.parse(localStorage.getItem('modrek_session') || '{}').token) || ''; } catch (e) { token = ''; }
  var demo = window.EVAL_DEMO;
  if (!token) { render(demo, false); return; }
  fetch(EP + '/admin/eval', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (j && j.migrated && j.latest && j.results && j.results.length) {
        render({ run: j.latest, results: j.results }, true);
      } else {
        render(demo, false);
      }
    })
    .catch(function () { render(demo, false); });
})();
