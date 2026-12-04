// Sandbox host: the app sends the HTML to run here. This page has its own CSP header (see _headers),
// so previews and the JS runner work while the main app keeps a strict script-src.
addEventListener('message', function (e) {
  if (e.source !== parent || !e.data) return;
  if (e.data.mzsb === 'syn') {
    var errs = [];
    (e.data.items || []).forEach(function (it) { try { new Function(it[1]) } catch (x) { errs.push(it[0] + ': ' + ((x && x.message) || x)) } });
    parent.postMessage({ mzsb: 'syn-res', errs: errs }, '*');
    return;
  }
  if (e.data.mzsb !== 'doc') return;
  document.open(); document.write(String(e.data.html)); document.close();
});
