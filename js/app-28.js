
(function(){
var chat=document.getElementById('chatArea');if(!chat)return;
function rich(el,s){s.split(/\*\*(.+?)\*\*/g).forEach(function(p,i){if(!p)return;if(i%2){var b=document.createElement('strong');b.textContent=p;el.appendChild(b)}else el.appendChild(document.createTextNode(p))})}
function div(c,p){var d=document.createElement('div');d.className=c;if(p)p.appendChild(d);return d}
function cards(){
 [].forEach.call(chat.querySelectorAll('.msg-bubble-ai .code-block'),function(b){
  if(b.getAttribute('data-mzcard'))return;
  var l=b.querySelector('.code-lang');if(!l)return;
  var langTxt=(l.firstChild&&l.firstChild.nodeType===3?l.firstChild.nodeValue:l.textContent).trim().toLowerCase();
  if(langTxt!=='card')return;
  b.setAttribute('data-mzcard','1');
  var codeEl=b.querySelector('pre')||b.querySelector('code');
  var raw;
  if(codeEl){raw=codeEl.textContent}
  else{var cl=b.cloneNode(true);var hd=cl.querySelector('.code-lang');if(hd)hd.parentNode.removeChild(hd);raw=cl.textContent||''}
  raw=raw.replace(/^\s+|\s+$/g,'');
  var card=div('mz-card');
  function cells(ln){return ln.replace(/^\|/,'').replace(/\|$/,'').split(/\s*[|｜]\s*/).map(function(x){return x.trim()})}
  raw.split('\n').forEach(function(ln){
   var m;ln=ln.trim();if(!ln)return;
   if((m=ln.match(/^#{1,6}\s*(.+)$/))){rich(div('mz-card-t',card),m[1]);return}
   if((m=ln.match(/^>\s*(.+)$/))){rich(div('mz-note',card),m[1]);return}
   if(/^\|?[\s:|-]{3,}\|?$/.test(ln)&&ln.indexOf('-')>-1)return;
   if(ln.charAt(0)==='|'||ln.indexOf('|')>-1){
    var cs=cells(ln);
    if(cs.length>=2&&cs.join('')!==''){
     var it=div('mz-it',card),num=null;
     if(/^\d+$/.test(cs[0])){num=cs.shift()}
     if(num)div('mz-n',it).textContent=num;
     var bd=div('mz-b',it);rich(div('mz-h',bd),cs[0]);if(cs.length>1)rich(div('mz-d',bd),cs.slice(1).join(' · '));
     return}
   }
   if((m=ln.match(/^([-*•])\s+(.+)$/))){rich(div('mz-d',card),'• '+m[2]);return}
   rich(div('mz-d',card),ln)});
  b.parentNode.replaceChild(card,b)})}
function marks(){
 [].forEach.call(chat.querySelectorAll('.msg-bubble-ai'),function(bub){
  var t=bub.textContent;if(t.indexOf('==')<0&&t.indexOf('[[')<0)return;
  var w=document.createTreeWalker(bub,NodeFilter.SHOW_TEXT,{acceptNode:function(n){return n.parentNode.closest('code,pre,.code-block,.mz-card')?NodeFilter.FILTER_REJECT:(/==[^=\n]+==|\[\[[^\]\n]+\]\]/.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP)}}),ns=[],n;
  while((n=w.nextNode()))ns.push(n);
  ns.forEach(function(n){var f=document.createDocumentFragment(),s=n.nodeValue,re=/==([^=\n]+)==|\[\[([^\]\n]+)\]\]/g,i=0,m;
   while((m=re.exec(s))){if(m.index>i)f.appendChild(document.createTextNode(s.slice(i,m.index)));
    var e=document.createElement('span');e.className=m[1]?'mz-ent':'mz-chip';e.textContent=m[1]||m[2];f.appendChild(e);i=re.lastIndex}
   if(i<s.length)f.appendChild(document.createTextNode(s.slice(i)));n.parentNode.replaceChild(f,n)})})}
function link(){
 [].forEach.call(chat.querySelectorAll('.msg-ai'),function(ai){var src=ai.querySelectorAll('.gpt-src a');if(!src.length)return;
  [].forEach.call(ai.querySelectorAll('span.mz-chip'),function(c){var nm=c.textContent.replace(/\s*\+\d+\s*$/,'').trim().toLowerCase();if(!nm)return;
   for(var i=0;i<src.length;i++){var h=(src[i].textContent||'').toLowerCase(),t=(src[i].title||'').toLowerCase();
    if(h.indexOf(nm)>-1||nm.indexOf(h.split('.')[0])>-1&&h.length>3||t.indexOf(nm)>-1){var a=document.createElement('a');a.className='mz-chip';a.href=src[i].href;a.target='_blank';a.rel='noopener';a.textContent=c.textContent;c.parentNode.replaceChild(a,c);break}}})})}
var raf=0;function pass(){raf=0;try{cards();marks();link()}catch(e){}}
new MutationObserver(function(){if(!raf)raf=requestAnimationFrame(pass)}).observe(chat,{childList:true,subtree:true});
pass();
})();
