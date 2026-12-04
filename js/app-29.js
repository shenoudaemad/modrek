
(function(){
var KEY='modrek_mcp_v1',OV=null;
function load(){try{var a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function save(a){try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}badge()}
function slug(s){return(s||'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'server'}
function uniq(a,n){var b=n,i=2;while(a.some(function(x){return x.name===b}))b=n+'-'+i++;return b}
function okUrl(u){try{return new URL(u).protocol==='https:'}catch(e){return false}}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function active(){return load().filter(function(s){return s.on&&okUrl(s.url)})}
window.__mzMcp={
 build:function(){var a=active(),seen={};a=a.filter(function(s){if(seen[s.name])return false;seen[s.name]=1;return true}).slice(0,20);if(!a.length)return null;
  return{servers:a.map(function(s){var o={type:'url',url:s.url,name:s.name};if(s.token)o.authorization_token=s.token;return o}),
   tools:a.map(function(s){var t={type:'mcp_toolset',mcp_server_name:s.name};if(s.off&&s.off.length){t.configs={};s.off.forEach(function(n){t.configs[n]={enabled:false}})}return t})}},
 show:function(g,u){if(!u||!u.length)return;var ai=g.querySelector('.msg-ai');if(!ai)return;
  var d=el('details','mz-tools'),sm=el('summary',null,'🔌 استخدم '+u.length+(u.length>2?' أدوات':u.length===2?' أداتين':' أداة'));d.appendChild(sm);
  u.forEach(function(x){var r=el('div','mz-tl'+(x.err?' err':'')),b=el('b',null,(x.s||'mcp')+' › '+x.n);r.appendChild(b);if(x.err)r.appendChild(el('span',null,'  (فشلت)'));if(x.out)r.appendChild(el('pre',null,x.out));d.appendChild(r)});
  ai.appendChild(d)}
};
/* ── direct discovery from the browser (works only if the server allows CORS) ── */
async function rpc(url,token,body,sid){var h={'Content-Type':'application/json','Accept':'application/json, text/event-stream'};if(token)h['Authorization']='Bearer '+token;if(sid)h['Mcp-Session-Id']=sid;
 var r=await fetch(url,{method:'POST',headers:h,body:JSON.stringify(body)});if(!r.ok)throw new Error('HTTP '+r.status);
 var sid2=r.headers.get('Mcp-Session-Id')||sid,ct=r.headers.get('content-type')||'',tx=await r.text(),j=null;
 if(!tx.trim())return{sid:sid2,j:null};
 if(ct.indexOf('text/event-stream')>-1){tx.split('\n').forEach(function(l){if(l.indexOf('data:')===0){try{var o=JSON.parse(l.slice(5));if(o&&(o.result||o.error)&&o.id===body.id)j=o}catch(e){}}})}
 else{try{j=JSON.parse(tx)}catch(e){}}
 return{sid:sid2,j:j}}
async function discover(s){
 var i1=await rpc(s.url,s.token,{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'modrek',version:'22'}}});
 if(i1.j&&i1.j.error)throw new Error(i1.j.error.message||'initialize failed');
 try{await rpc(s.url,s.token,{jsonrpc:'2.0',method:'notifications/initialized'},i1.sid)}catch(e){}
 var out=[],cur=null,n=0;
 do{var p=cur?{cursor:cur}:{},t=await rpc(s.url,s.token,{jsonrpc:'2.0',id:10+n,method:'tools/list',params:p},i1.sid);
  if(!t.j||!t.j.result)throw new Error(t.j&&t.j.error?t.j.error.message:'no tools in response');
  (t.j.result.tools||[]).forEach(function(x){out.push({n:x.name,d:(x.description||'').slice(0,160)})});cur=t.j.result.nextCursor||null;n++}while(cur&&n<6);
 return out}
/* ── manager UI ── */
function badge(){var n=active().length;[].forEach.call(document.querySelectorAll('.mzm-cnt'),function(b){b.textContent=n;b.style.display=n?'':'none'})}
function card(a,i,list){var s=a[i],c=el('div','mzm-card'),r=el('div','mzm-r');
 var sw=el('input','mzm-sw');sw.type='checkbox';sw.checked=!!s.on;sw.title='تفعيل';sw.onchange=function(){s.on=sw.checked;if(s.on&&!okUrl(s.url)){s.on=false;sw.checked=false;st.textContent='الرابط لازم يكون https';st.className='mzm-st err'}save(a)};
 r.appendChild(sw);r.appendChild(el('div','mzm-nm',s.name));
 var chk=el('button','mzm-b','فحص وجلب الأدوات'),del=el('button','mzm-b del','حذف');r.appendChild(chk);r.appendChild(del);c.appendChild(r);
 c.appendChild(el('div','mzm-u',s.url));
 var tk=el('input','mzm-in l');tk.type='password';tk.placeholder='Authorization token (اختياري)';tk.value=s.token||'';tk.autocomplete='off';tk.onchange=function(){s.token=tk.value.trim();save(a)};c.appendChild(tk);
 var st=el('div','mzm-st');c.appendChild(st);var tl=el('div');c.appendChild(tl);
 function tools(){tl.innerHTML='';(s.tools||[]).forEach(function(t){var row=el('label','mzm-t'),cb=el('input','mzm-sw');cb.type='checkbox';cb.checked=(s.off||[]).indexOf(t.n)<0;
  cb.onchange=function(){s.off=(s.off||[]).filter(function(x){return x!==t.n});if(!cb.checked)s.off.push(t.n);save(a)};
  var tx=el('div');tx.appendChild(el('code',null,t.n));if(t.d){tx.appendChild(document.createElement('br'));tx.appendChild(el('span',null,t.d))}row.appendChild(cb);row.appendChild(tx);tl.appendChild(row)});
  if((s.tools||[]).length)st.textContent='الأدوات المعلّمة بس هي اللي هتتاح لـ مُدرِك ('+(s.tools.length-(s.off||[]).length)+' من '+s.tools.length+')'}
 tools();
 del.onclick=function(){if(confirm('حذف الخادم "'+s.name+'"؟')){a.splice(i,1);save(a);render()}};
 chk.onclick=async function(){chk.disabled=true;st.className='mzm-st';st.textContent='جاري الفحص…';
  try{var t=await discover(s);s.tools=t;s.off=(s.off||[]).filter(function(n){return t.some(function(x){return x.n===n})});save(a);tools();st.className='mzm-st ok';st.textContent='تم: '+t.length+' أداة. اشيل العلامة من أي أداة مش عايزها.'}
  catch(e){st.className='mzm-st err';st.textContent='تعذّر الفحص من المتصفح ('+(e.message||e)+'). ده غالباً بسبب CORS أو توكن غلط؛ جرّب تسأل مُدرِك.'}
  chk.disabled=false};
 return c}
function render(){if(!OV)return;var box=OV.firstChild;box.innerHTML='';var a=load();
 var h=el('div','mzm-h');h.appendChild(el('b',null,'🔌 أدوات MCP'));var x=el('button','mzm-x','×');x.onclick=close;h.appendChild(x);box.appendChild(h);
 box.appendChild(el('div','mzm-p','اربط مُدرِك بخوادم MCP عن بعد (رابط https). اللي بيتصل بالخادم ويشغّل الأدوات وقت الرد هو سيرفر مُدرِك AI، فلازم الخادم يكون متاح من الإنترنت (مش localhost). الإعدادات والتوكن بيتحفظوا في متصفحك بس.'));
 box.appendChild(el('div','mzm-warn','فعّل بس الخوادم اللي بتثق فيها. الأدوات اللي بتكتب أو بتحذف أو بتبعت بتتنفّذ فعلاً، ونتايج أي أداة ممكن تحتوي تعليمات خبيثة. الأفضل تقفل الأدوات اللي مش محتاجها من القائمة.'));
 if(!a.length)box.appendChild(el('div','mzm-p','مفيش خوادم متضافة لسه.'));
 a.forEach(function(_,i){box.appendChild(card(a,i))});
 var f=el('div','mzm-card');f.appendChild(el('b',null,'إضافة خادم'));
 var n=el('input','mzm-in');n.placeholder='الاسم (حروف إنجليزي وأرقام) مثال: github';n.dir='ltr';
 var u=el('input','mzm-in l');u.placeholder='https://example.com/mcp';u.type='url';
 var t=el('input','mzm-in l');t.type='password';t.placeholder='Authorization token (اختياري)';t.autocomplete='off';
 var go=el('button','mzm-b pri','إضافة'),msg=el('div','mzm-st');
 go.onclick=function(){var url=u.value.trim();if(!okUrl(url)){msg.textContent='لازم رابط https صالح';msg.className='mzm-st err';return}
  var b=load(),nm=uniq(b,slug(n.value||new URL(url).hostname.split('.').slice(-2,-1)[0]));b.push({id:'m'+Date.now().toString(36),name:nm,url:url,token:t.value.trim(),on:true,tools:[],off:[]});save(b);render()};
 [n,u,t,go,msg].forEach(function(e){f.appendChild(e)});box.appendChild(f)}
function open(){if(!OV){OV=el('div','mz-ov');OV.id='mzMcp';OV.appendChild(el('div','mzm-box'));OV.addEventListener('mousedown',function(e){if(e.target===OV)close()});document.body.appendChild(OV)}render();OV.classList.add('open')}
function close(){if(OV)OV.classList.remove('open');badge()}
window.openMcpManager=open;
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&OV&&OV.classList.contains('open'))close()});
/* entry points: "+" menu and sidebar */
function inject(){
 var m=document.getElementById('featMenu');
 if(m&&!m.querySelector('.mzm-item')){var b=el('button','feat-popup-btn mzm-item');b.type='button';b.appendChild(document.createTextNode('🔌 أدوات MCP'));b.appendChild(el('span','mzm-cnt','0'));b.onclick=function(e){e.stopPropagation();m.style.display='none';open()};
  var first=m.querySelector('.feat-popup-btn');if(first)m.insertBefore(b,first);else m.appendChild(b)}
 var mem=document.querySelector('.nav-item[onclick*="openMemoryPanel"]');
 if(mem&&!document.querySelector('.nav-item.mzm-nav')){var n=mem.cloneNode(true);n.classList.add('mzm-nav');n.removeAttribute('onclick');n.onclick=open;
  var sp=n.querySelectorAll('.sidebar-text');if(sp[0])sp[0].textContent='أدوات MCP';if(sp[1]){sp[1].removeAttribute('id');sp[1].className='nav-badge sidebar-text mzm-cnt';sp[1].textContent='0'}
  var sv=n.querySelector('svg');if(sv)sv.innerHTML='<path d="M9 2v6M15 2v6M7 8h10v4a5 5 0 01-10 0V8zM12 17v5"/>';
  mem.parentNode.insertBefore(n,mem.nextSibling)}
 badge()}
inject();setTimeout(inject,800);setTimeout(inject,2500);
})();
