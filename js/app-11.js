
(function(){
var chat=document.getElementById('chatArea'),field=document.getElementById('inputField');
if(!chat)return;
function busy(){return typeof isTyping!=='undefined'&&isTyping}
/* smart auto-scroll: stop following the stream once the reader scrolls up */
var lock=false,act=0,P=Object.getOwnPropertyDescriptor(Element.prototype,'scrollTop');
function dist(){return chat.scrollHeight-P.get.call(chat)-chat.clientHeight}
try{Object.defineProperty(chat,'scrollTop',{configurable:true,get:function(){return P.get.call(this)},set:function(v){if(lock&&v>=this.scrollHeight-this.clientHeight-2)return;P.set.call(this,v)}})}catch(e){}
['wheel','touchmove','pointerdown'].forEach(function(n){chat.addEventListener(n,function(){act=Date.now()},{passive:true})});
document.addEventListener('keydown',function(e){if(/^(PageUp|ArrowUp|Home)$/.test(e.key))act=Date.now()});
chat.addEventListener('scroll',function(){var d=dist();if(d<=80)lock=false;else if(Date.now()-act<500)lock=true},{passive:true});
['sendMessage','newChat','regenLast'].forEach(function(n){var o=window[n];if(typeof o==='function')window[n]=function(){lock=false;return o.apply(this,arguments)}});
/* auto text direction per paragraph/message */
var tm=0;function dirs(){[].forEach.call(chat.querySelectorAll('.msg-bubble-user:not([dir]),.msg-bubble-ai p:not([dir]),.msg-bubble-ai li:not([dir]),.msg-bubble-ai h1:not([dir]),.msg-bubble-ai h2:not([dir]),.msg-bubble-ai h3:not([dir]),.msg-bubble-ai h4:not([dir])'),function(x){if(!x.closest('.code-block'))x.setAttribute('dir','auto')})}
new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(dirs,200)}).observe(chat,{childList:true,subtree:true});dirs();
/* ArrowUp in an empty composer edits the last message */
if(field)field.addEventListener('keydown',function(e){if(e.key!=='ArrowUp'||field.value||e.isComposing||busy())return;var b=chat.querySelectorAll('.gpt-edit');if(b.length){e.preventDefault();b[b.length-1].click()}});
/* tab title shows status */
var base=document.title,was=false;
setInterval(function(){var b=busy();if(b&&!was){was=true;document.title='… جاري الرد'}else if(!b&&was){was=false;document.title=document.hidden?'✓ تم الرد — '+base:base}},500);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&!busy())document.title=base});
/* print / save as PDF */
var _os=window.openSettings;if(typeof _os==='function')window.openSettings=function(){var r=_os.apply(this,arguments);try{var o=document.getElementById('mzSet');if(o&&!o.querySelector('.mz-pdf')){var row=[].filter.call(o.querySelectorAll('.mz-sec'),function(s){var h=s.querySelector('h4');return h&&h.textContent.trim()==='البيانات'})[0];row=row&&row.querySelector('.mz-row');
if(row){var b=document.createElement('button');b.type='button';b.className='mz-btn mz-pdf';b.textContent='طباعة / حفظ PDF';b.onclick=function(){o.classList.remove('open');setTimeout(function(){window.print()},150)};row.appendChild(b)}}}catch(e){}return r};
})();
