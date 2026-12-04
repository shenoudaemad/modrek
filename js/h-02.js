// CSP batch 2: handlers that the app writes into innerHTML at runtime (onclick="..." inside strings).
// With 'unsafe-inline' gone the browser ignores those attributes, so one delegated listener per event
// type reads the attribute and runs it. Same code, same `this` and `event`. 'unsafe-eval' is still in
// script-src (the app evaluates code on purpose), so this adds no new permission.
(function () {
  var cache = {};
  var EVS = ['click', 'change', 'input', 'keydown', 'keyup', 'mouseover', 'mouseout', 'submit', 'focus', 'blur', 'dblclick'];
  function run(el, ev, code, e) {
    var fn = cache[code];
    if (!fn) { try { fn = cache[code] = new Function('event', code) } catch (x) { cache[code] = function () {}; return } }
    try { var r = fn.call(el, e); if (r === false) { e.preventDefault(); e.stopPropagation() } } catch (x) { try { console.error('handler:', x && x.message) } catch (y) {} }
  }
  EVS.forEach(function (ev) {
    var capture = (ev === 'focus' || ev === 'blur');
    document.addEventListener(ev, function (e) {
      var el = e.target;
      while (el && el.nodeType === 1) {
        var code = el.getAttribute && el.getAttribute('data-on' + ev);
        if (code) run(el, ev, code, e);
        if (e.cancelBubble) break;
        el = el.parentNode;
      }
    }, capture);
  });
})();
