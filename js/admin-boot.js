// Opens the admin page from a plain link: the app stores the session on this origin, so the shell asks for a
// short page key here and replaces itself with the worker page. Kept in a file because the site's CSP blocks
// inline scripts.
(function () {
  var EP = 'https://modrek-ai.shenoudaemadofficialpage.workers.dev';
  var m = document.getElementById('m');
  var t = '';
  try { t = (JSON.parse(localStorage.getItem('modrek_session') || '{}').token) || ''; } catch (e) {}
  if (!t) { m.innerHTML = 'محتاج تسجل دخول من التطبيق الأول.<br><a href="/app">افتح التطبيق</a>'; return; }
  fetch(EP + '/admin/page-key', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t }, body: '{}', cache: 'no-store' })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status)); return j; }); })
    .then(function (j) { location.replace(j.url); })
    .catch(function (e) { m.innerHTML = 'مش مصرح لك بالصفحة دي.<br><a href="/app">رجوع للتطبيق</a><br><span style="font-size:12px;color:#6f6a80">' + String(e.message).slice(0, 80) + '</span>'; });
})();
