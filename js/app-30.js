
(function(){
var chat=document.getElementById('chatArea'),field=document.getElementById('inputField');if(!chat)return;
var IC={};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function langs(s){return /[\u0600-\u06FF]/.test(s)?['ar','en']:['en','ar']}
async function find(name){var L=langs(name),low=name.toLowerCase(),toks=low.split(/[\s,_\-]+/).filter(function(x){return x.length>2});
 for(var i=0;i<L.length;i++){try{
  var u='https://'+L[i]+'.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=0&gsrlimit=4&gsrsearch='+encodeURIComponent(name)+'&prop=pageimages|info&piprop=thumbnail&pithumbsize=640&inprop=url';
  var r=await fetch(u);if(!r.ok)continue;var j=await r.json(),pg=(j.query&&j.query.pages)||{},ps=Object.keys(pg).map(function(k){return pg[k]});
  ps.sort(function(a,b){return a.index-b.index});
  for(var k=0;k<ps.length;k++){var p=ps[k];if(!p.thumbnail)continue;var tt=(p.title||'').toLowerCase();
   if(toks.some(function(x){return tt.indexOf(x)>-1})||(tt.length>2&&low.indexOf(tt)>-1))return{src:p.thumbnail.source,url:p.fullurl,title:p.title}}
 }catch(e){}}
 return null}
var raf=0;function sched(){if(!raf)raf=requestAnimationFrame(pass)}
function want(name){var c=IC[name];if(c)return c;c=IC[name]={s:'p'};find(name).then(function(d){c.s=d?'ok':'no';c.d=d;sched()},function(){c.s='no';sched()});return c}
function send(t){if(!field)return;field.value=t;try{window.sendMessage()}catch(e){}}
function parts(x){return x.split('|').map(function(v){return v.trim()}).filter(Boolean)}
function askCard(a){var c=el('div','mz-ask');c.appendChild(el('div','mz-ask-q',a[0]));var o=el('div','mz-ask-o');
 a.slice(1,5).forEach(function(t){var b=el('button',null,t);b.type='button';b.onclick=function(){[].forEach.call(o.children,function(x){x.disabled=true});b.classList.add('pick');send(t)};o.appendChild(b)});
 var ot=el('button',null,'حاجة تانية…');ot.type='button';ot.onclick=function(){if(field){field.focus()}};o.appendChild(ot);c.appendChild(o);return c}
function quizCard(a){var c=el('div','mz-ask'),exp='',last=a[a.length-1];
 var m=last.split(/\s*::\s*/);if(m.length>1){a[a.length-1]=m[0];exp=m.slice(1).join(' :: ')}
 c.appendChild(el('div','mz-ask-q','🧠 '+a[0]));var o=el('div','mz-ask-o'),done=false;
 a.slice(1,6).forEach(function(t){var ok=/✓\s*$/.test(t),b=el('button',null,t.replace(/\s*✓\s*$/,''));b.type='button';b.dataset.ok=ok?'1':'';
  b.onclick=function(){if(done)return;done=true;[].forEach.call(o.children,function(x){x.disabled=true;if(x.dataset.ok)x.classList.add('ok')});if(!ok)b.classList.add('no');
   var r=el('div','mz-ask-x',(ok?'✅ إجابة صحيحة. ':'❌ مش دي. ')+exp);c.appendChild(r)};o.appendChild(b)});
 c.appendChild(o);return c}
function blocks(){
 [].forEach.call(chat.querySelectorAll('.msg-bubble-ai'),function(bub){
  var streaming=!!bub.querySelector('.gpt-cursor');
  [].forEach.call(bub.querySelectorAll(':scope > p'),function(p){var t=p.textContent.trim();if(t.indexOf('{{')!==0)return;
   var m=t.match(/^\{\{\s*(img|ask|quiz)\s*:\s*([\s\S]*?)\s*\}\}$/);
   if(!m){if(streaming)p.style.display='none';return}
   var a=parts(m[2]);if(!a.length){p.remove();return}
   if(m[1]==='img'){var ph=el('span','mz-figph');ph.hidden=true;ph.dataset.n=a[0];ph.dataset.c=a[1]||'';p.parentNode.replaceChild(ph,p);want(a[0])}
   else if(m[1]==='ask'&&a.length>2){p.parentNode.replaceChild(askCard(a),p)}
   else if(m[1]==='quiz'&&a.length>2){p.parentNode.replaceChild(quizCard(a),p)}
   else p.remove()});
  [].forEach.call(bub.querySelectorAll('.mz-figph'),function(ph){var c=IC[ph.dataset.n];if(!c||c.s==='p')return;
   if(c.s==='no'||!c.d){ph.remove();return}
   var f=el('figure','mz-fig'),a=el('a');a.href=c.d.url;a.target='_blank';a.rel='noopener';
   var im=document.createElement('img');im.src=c.d.src;im.alt=ph.dataset.c||c.d.title;im.loading='lazy';im.referrerPolicy='no-referrer';a.appendChild(im);f.appendChild(a);
   var cap=el('figcaption');cap.appendChild(document.createTextNode((ph.dataset.c||c.d.title)+' · '));var w=el('a',null,'ويكيبيديا');w.href=c.d.url;w.target='_blank';w.rel='noopener';cap.appendChild(w);f.appendChild(cap);
   ph.parentNode.replaceChild(f,ph)})})}
function thread(){
 [].forEach.call(chat.querySelectorAll('.msg-bubble-ai'),function(bub){
  var hs=bub.querySelectorAll('h2');bub.classList.toggle('mz-thread',hs.length>=3);
  if(bub.querySelector('.gpt-cursor'))return;
  [].forEach.call(hs,function(h){if(h.querySelector('.mz-th-ask'))return;var b=el('button','mz-th-ask','↩ اسأل عن النقطة دي');b.type='button';b.title='ابدأ سؤال عن هذا القسم';
   b.onclick=function(e){e.stopPropagation();var cl=h.cloneNode(true),x=cl.querySelector('.mz-th-ask');if(x)x.remove();
    if(field){field.value='بخصوص «'+cl.textContent.replace(/\s+/g,' ').trim()+'»: ';field.focus();try{field.dispatchEvent(new Event('input',{bubbles:true}))}catch(_){}field.setSelectionRange(field.value.length,field.value.length)}};
   h.appendChild(b)})})}
function pass(){raf=0;try{blocks();thread()}catch(e){}}
new MutationObserver(sched).observe(chat,{childList:true,subtree:true});pass();
})();
