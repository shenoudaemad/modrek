
var DOCS = [
  { id: 'readme',   title: 'نظرة عامة',        src: '/README.md' },
  { id: 'api',      title: 'واجهة المحرك',     src: '/docs/API.md' },
  { id: 'deploy',   title: 'النشر والرجوع',    src: '/docs/DEPLOY.md' },
  { id: 'changelog',title: 'سجل التغييرات',    src: '/CHANGELOG.md' }
];
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function inline(s){
  s = esc(s);
  s = s.replace(/`([^`]+)`/g, function(m,a){ return '<code>'+a+'</code>' });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function(m,a,u){ return '<img alt="'+a+'" src="'+u+'" loading="lazy">' });
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return s;
}
function md(src){
  var lines = String(src).replace(/\r/g,'').split('\n');
  var out = [], i = 0, inCode = false, code = [], list = null;
  function closeList(){ if(list){ out.push('</'+list+'>'); list = null } }
  for (; i < lines.length; i++) {
    var L = lines[i];
    if (/^```/.test(L)) {
      if (inCode) { out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>'); code = []; inCode = false; }
      else { closeList(); inCode = true; }
      continue;
    }
    if (inCode) { code.push(L); continue }
    if (/^\s*$/.test(L)) { closeList(); continue }
    var h = L.match(/^(#{1,4})\s+(.*)$/);
    if (h) { closeList(); out.push('<h'+h[1].length+' dir="auto">'+inline(h[2])+'</h'+h[1].length+'>'); continue }
    if (/^\s*---+\s*$/.test(L)) { closeList(); out.push('<hr>'); continue }
    if (/^\s*\|/.test(L)) {
      closeList();
      var rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++ }
      i--;
      var cells = rows.map(function(r){ return r.replace(/^\s*\|/,'').replace(/\|\s*$/,'').split('|').map(function(c){ return c.trim() }) });
      var head = cells.shift() || [];
      if (cells.length && /^:?-{2,}/.test(cells[0][0] || '')) cells.shift();
      out.push('<table dir="auto"><thead><tr>' + head.map(function(c){ return '<th dir="auto">'+inline(c)+'</th>' }).join('') + '</tr></thead><tbody>');
      cells.forEach(function(r){ out.push('<tr>' + r.map(function(c){ return '<td dir="auto">'+inline(c)+'</td>' }).join('') + '</tr>') });
      out.push('</tbody></table>');
      continue;
    }
    var li = L.match(/^\s*[-*]\s+(.*)$/);
    if (li) {
      if (list !== 'ul') { closeList(); out.push('<ul dir="auto">'); list = 'ul' }
      out.push('<li dir="auto">'+inline(li[1])+'</li>'); continue;
    }
    var ol = L.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ol) {
      if (list !== 'ol') { closeList(); out.push('<ol dir="auto">'); list = 'ol' }
      out.push('<li dir="auto">'+inline(ol[1])+'</li>'); continue;
    }
    if (/^>\s?/.test(L)) { closeList(); out.push('<blockquote dir="auto">'+inline(L.replace(/^>\s?/,''))+'</blockquote>'); continue }
    closeList();
    out.push('<p dir="auto">'+inline(L)+'</p>');
  }
  if (inCode && code.length) out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
  closeList();
  return out.join('\n');
}
var cache = {};
function render(id){
  var d = DOCS.filter(function(x){ return x.id === id })[0] || DOCS[0];
  document.getElementById('tabs').innerHTML = DOCS.map(function(x){ return '<a href="#'+x.id+'" class="'+(x.id===d.id?'on':'')+'">'+x.title+'</a>' }).join('');
  document.getElementById('side').innerHTML = DOCS.map(function(x){ return '<a href="#'+x.id+'" class="'+(x.id===d.id?'on':'')+'">'+x.title+'</a>' }).join('');
  var box = document.getElementById('doc');
  document.title = 'توثيق مُدرِك — ' + d.title;
  if (cache[d.id]) { box.innerHTML = cache[d.id]; return }
  box.innerHTML = '<p class="note">بيتحمّل…</p>';
  fetch(d.src, { cache: 'no-store' })
    .then(function(r){ if (!r.ok) throw new Error(r.status); return r.text() })
    .then(function(t){ cache[d.id] = md(t); if ((location.hash || '').replace('#','') === d.id || !location.hash) box.innerHTML = cache[d.id] })
    .catch(function(e){ box.innerHTML = '<p class="note">مقدرناش نحمّل الملف (' + esc(e.message) + '). جرّب تحديث الصفحة.</p>' });
}
function route(){ render((location.hash || '').replace('#','') || 'readme') }
window.addEventListener('hashchange', route);
route();
