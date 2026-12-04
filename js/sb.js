// Sandbox host: the app sends the HTML to run here. This page has its own CSP header (see _headers),
// so previews and the JS runner work while the main app keeps a strict script-src.
// The preview frame is sandboxed without allow-same-origin, so its origin is opaque and
// localStorage throws SecurityError. Shim it: an in-frame map, mirrored to the parent over
// postMessage so the real origin persists it and replays it on the next preview load.
var STORE = {}, SHIM = null;
function postStore(msg) { try { parent.postMessage(msg, '*') } catch (e) {} }
function installStore(init) {
  STORE = {};
  try { if (init) Object.keys(init).forEach(function (k) { STORE[k] = String(init[k]) }) } catch (e) {}
  if (SHIM) return;
  var shim = {
    getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(STORE, k) ? STORE[k] : null },
    setItem: function (k, v) { k = String(k); STORE[k] = String(v); postStore({ mzsb: 'st', op: 'set', k: k, v: String(v) }) },
    removeItem: function (k) { k = String(k); delete STORE[k]; postStore({ mzsb: 'st', op: 'del', k: k }) },
    clear: function () { STORE = {}; postStore({ mzsb: 'st', op: 'clear' }) },
    key: function (i) { var ks = Object.keys(STORE); return ks[i] == null ? null : ks[i] },
    get length() { return Object.keys(STORE).length }
  };
  SHIM = shim;
  try { Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { return shim } }) } catch (e) {}
  try { Object.defineProperty(window, 'sessionStorage', { configurable: true, get: function () { return shim } }) } catch (e) {}
}
var OPAQUE = false;
try { window.localStorage.getItem('__mzt'); OPAQUE = false } catch (e) { OPAQUE = true }

addEventListener('message', function (e) {
  if (e.source !== parent || !e.data) return;
  if (e.data.mzsb === 'syn') {
    var errs = [];
    (e.data.items || []).forEach(function (it) { try { new Function(it[1]) } catch (x) { errs.push(it[0] + ': ' + ((x && x.message) || x)) } });
    parent.postMessage({ mzsb: 'syn-res', errs: errs }, '*');
    return;
  }
  if (e.data.mzsb !== 'doc') return;
  if (OPAQUE) installStore(e.data.store);
  document.open(); document.write(String(e.data.html)); document.close();
  if (OPAQUE) installStore(e.data.store);
});
