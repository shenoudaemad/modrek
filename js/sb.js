// Sandbox host: the app sends the HTML to run here. This page has its own CSP header (see _headers),
// so previews and the JS runner work while the main app keeps a strict script-src.
addEventListener('message', function (e) {
  if (e.source !== parent || !e.data || e.data.mzsb !== 'doc') return;
  document.open(); document.write(String(e.data.html)); document.close();
});
