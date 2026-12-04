// CSP batch 2: handlers that the app writes into innerHTML at runtime (onclick="..." inside strings).
// With 'unsafe-inline' gone the browser ignores those attributes, so one delegated listener per event
// type reads the attribute and runs it. Same code, same `this` and `event`. 'unsafe-eval' is still in
// script-src (the app evaluates code on purpose), so this adds no new permission.
(function () {
  // Registry of the exact handler strings the app writes at runtime. No eval, no new Function.
  var $ = function (id) { return document.getElementById(id) };
  var R = {
    'copyMsg(this)': function () { copyMsg(this) },
    'regenLast()': function () { regenLast() },
    'fb(this,1)': function () { fb(this, 1) },
    'fb(this,-1)': function () { fb(this, -1) },
    'speakMsg(this)': function () { speakMsg(this) },
    "showToast('\uD83D\uDC4D \u062A\u0633\u0644\u0645 \u0639\u0644\u0649 \u062A\u0642\u064A\u064A\u0645\u0643!')": function () { showToast('\uD83D\uDC4D \u062A\u0633\u0644\u0645 \u0639\u0644\u0649 \u062A\u0642\u064A\u064A\u0645\u0643!') },
    'this.parentNode.remove()': function () { this.parentNode.remove() },
    'mzEnh(this)': function () { $('inputField').value = (this.getAttribute('data-t') || '').replace(/\n/g, ' ') },
    "copyToClipboard(document.getElementById('scResult').innerText)": function () { copyToClipboard($('scResult').innerText) },
    "document.getElementById('inputField').value=document.getElementById('scResult').innerText.split('\u0646\u0633\u062E')[0].trim()": function () { $('inputField').value = $('scResult').innerText.split('\u0646\u0633\u062E')[0].trim() }
  };
  var EVS = ['click', 'change', 'input', 'keydown', 'keyup', 'mouseover', 'mouseout', 'submit', 'focus', 'blur', 'dblclick'];
  EVS.forEach(function (ev) {
    var capture = (ev === 'focus' || ev === 'blur');
    document.addEventListener(ev, function (e) {
      var el = e.target;
      while (el && el.nodeType === 1) {
        var code = el.getAttribute && el.getAttribute('data-on' + ev);
        if (code) {
          var fn = R[code], tm;
          if (!fn && (tm = /^showToast\('([^']*)'\)$/.exec(code))) { var msg = tm[1]; fn = function () { showToast(msg) } }
          if (fn) { try { fn.call(el, e) } catch (x) { try { console.error('handler:', x && x.message) } catch (y) {} } }
          else { try { console.error('no handler registered for:', code.slice(0, 60)) } catch (y) {} }
        }
        if (e.cancelBubble) break;
        el = el.parentNode;
      }
    }, capture);
  });
})();

// Load HTML into a sandboxed iframe through /sandbox.html (own CSP). Empty html clears the frame.
window.mzSrcdoc = function (f, html) {
  if (!window.__mzst) {
    window.__mzst = {};
    try { window.__mzst = JSON.parse(localStorage.getItem('modrek_preview_store') || '{}') || {} } catch (e) { window.__mzst = {} }
    addEventListener('message', function (e) {
      var d = e.data;
      if (!d || d.mzsb !== 'st') return;
      try {
        if (d.op === 'set') window.__mzst[String(d.k)] = String(d.v).slice(0, 4000);
        else if (d.op === 'del') delete window.__mzst[String(d.k)];
        else if (d.op === 'clear') window.__mzst = {};
        localStorage.setItem('modrek_preview_store', JSON.stringify(window.__mzst).slice(0, 50000));
      } catch (x) {}
    });
  }
  if (f.__mzl) { f.removeEventListener('load', f.__mzl); f.__mzl = null }
  if (!html) { f.src = 'about:blank'; return }
  f.__mzl = function () {
    f.removeEventListener('load', f.__mzl); f.__mzl = null;
    try { f.contentWindow.postMessage({ mzsb: 'doc', html: html, store: window.__mzst }, '*') } catch (x) {}
  };
  f.addEventListener('load', f.__mzl);
  f.src = '/sandbox?' + Date.now();
};
