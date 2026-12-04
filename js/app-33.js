
(function(){
var RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
function max(){return document.documentElement.hasAttribute('data-max')}
document.addEventListener('pointerdown',function(e){
if(!max()||RM)return;var t=e.target.closest('button,.hist-item,.nav-item,.gpt-fu button,.send-btn');if(!t)return;
var r=t.getBoundingClientRect(),s=Math.max(r.width,r.height)*1.6,d=document.createElement('span');d.className='mz-rip';
d.style.cssText='position:fixed;width:'+s+'px;height:'+s+'px;left:'+(e.clientX-s/2)+'px;top:'+(e.clientY-s/2)+'px';
document.body.appendChild(d);setTimeout(function(){d.remove()},650);
if(navigator.vibrate)try{navigator.vibrate(8)}catch(x){}
},true);
var EM=['👍','❤️','😂','🔥','🤔'],TOASTS={'👍':'حلو، هكمل كده','❤️':'وصلني','😂':'😄','🔥':'تمام، هرفع المستوى','🤔':'هوضّح أكتر'};
function burst(b,em){if(RM)return;for(var i=0;i<8;i++){var p=document.createElement('span');p.className='mz-p';p.textContent=em;var a=Math.PI*2*i/8,r=34+Math.random()*22;p.style.setProperty('--dx',Math.cos(a)*r+'px');p.style.setProperty('--dy',(Math.sin(a)*r-14)+'px');b.appendChild(p);setTimeout(function(x){x.remove()},850,p)}}
function say(txt){var t=document.createElement('div');t.textContent=txt;t.style.cssText='position:fixed;bottom:96px;left:50%;transform:translateX(-50%);background:#2a2142;color:#f1d98f;border:1px solid rgba(217,184,102,.4);padding:8px 16px;border-radius:999px;font-size:13px;z-index:99999;opacity:0;transition:opacity .25s,transform .25s';document.body.appendChild(t);requestAnimationFrame(function(){t.style.opacity=1;t.style.transform='translateX(-50%) translateY(-6px)'});setTimeout(function(){t.style.opacity=0},1400);setTimeout(function(){t.remove()},1700)}
setInterval(function(){
if(!max())return;
var gs=document.querySelectorAll('.msg-group');
gs.forEach(function(g){var b=g.querySelector('.msg-bubble-ai');if(!b||g.querySelector('.mz-react'))return;
if(b.querySelector('.gpt-cursor')||b.textContent.replace(/\s+/g,'').length<12||!g.querySelector('.msg-actions'))return;
var bar=document.createElement('div');bar.className='mz-react';
EM.forEach(function(em){var x=document.createElement('button');x.type='button';x.textContent=em;x.setAttribute('aria-label',em);x.onclick=function(){var was=x.classList.contains('on');bar.querySelectorAll('button').forEach(function(y){y.classList.remove('on')});if(!was){x.classList.add('on');burst(x,em);say(TOASTS[em]);if(navigator.vibrate)try{navigator.vibrate([12,30,12])}catch(e){}}};bar.appendChild(x)});
var fu=g.querySelector('.gpt-fu'),act=g.querySelector('.msg-actions');var host=act.parentNode;host.parentNode.insertBefore(bar,host);
});
},900);
})();
