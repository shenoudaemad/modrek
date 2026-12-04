
(function(){
var chat=document.getElementById('chatArea');
if(!chat)return;
function busy(){return typeof isTyping!=='undefined'&&isTyping}
/* jump between your questions: Alt+Up / Alt+Down */
document.addEventListener('keydown',function(e){if(!e.altKey||e.ctrlKey||e.metaKey||(e.key!=='ArrowUp'&&e.key!=='ArrowDown'))return;
var us=[].slice.call(chat.querySelectorAll('.msg-bubble-user')),top=chat.getBoundingClientRect().top,t=null;
if(e.key==='ArrowDown'){for(var i=0;i<us.length;i++)if(us[i].getBoundingClientRect().top>top+80){t=us[i];break}}
else{for(var j=us.length-1;j>=0;j--)if(us[j].getBoundingClientRect().top<top-10){t=us[j];break}}
if(t){e.preventDefault();t.scrollIntoView({block:'start',behavior:'smooth'})}});
/* collapse long messages and long code */
function more(target,cls,box){var b=document.createElement('button');b.type='button';b.className='mz-more';b.textContent='عرض المزيد';
b.onclick=function(){var c=box.classList.toggle(cls);b.textContent=c?'عرض المزيد':'عرض أقل'};target.insertAdjacentElement('afterend',b)}
function fold(){
[].forEach.call(chat.querySelectorAll('.msg-bubble-user:not([data-mz17])'),function(m){m.dataset.mz17=1;var t=m.innerText||'';if(t.length>900||t.split('\n').length>14){m.classList.add('mz-clamp');more(m,'mz-clamp',m)}});
if(busy())return;
[].forEach.call(chat.querySelectorAll('.msg-bubble-ai .code-block:not([data-mz17])'),function(b){b.dataset.mz17=1;if((b.innerText||'').split('\n').length<=28)return;
var h=b.querySelector('.code-lang');if(!h)return;var host=h.querySelector('.mz-cbar')||h,x=document.createElement('button');x.type='button';x.textContent='توسيع';b.classList.add('mz-cc');
x.onclick=function(){x.textContent=b.classList.toggle('mz-cc')?'توسيع':'طيّ'};host.appendChild(x)})}
var tm=0;new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(fold,400)}).observe(chat,{childList:true,subtree:true});setTimeout(fold,600);
var was=false;setInterval(function(){var b=busy();if(was&&!b)setTimeout(fold,500);was=b},700);
/* reading progress */
var pg=document.createElement('div');pg.className='mz-prog';document.body.appendChild(pg);
chat.addEventListener('scroll',function(){var m=chat.scrollHeight-chat.clientHeight;pg.style.width=m>40?Math.min(100,chat.scrollTop/m*100)+'%':'0'},{passive:true});
/* warn before leaving mid-answer */
addEventListener('beforeunload',function(e){if(busy()){e.preventDefault();e.returnValue=''}});
var _os=window.openSettings;if(typeof _os==='function')window.openSettings=function(){var r=_os.apply(this,arguments);try{var k=document.querySelector('#mzSet .mz-kb');if(k&&!k.querySelector('.mz-v17'))k.insertAdjacentHTML('beforeend',' &nbsp; <span class="mz-v17">Alt+↑/↓</span> التنقل بين أسئلتك')}catch(e){}return r};
})();
