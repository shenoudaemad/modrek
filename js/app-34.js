
(function(){
var RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
function max(){return document.documentElement.hasAttribute('data-max')}
var ca=document.getElementById('chatArea');
document.addEventListener('click',function(e){
if(!max()||RM||!ca)return;
if(e.target.closest('.hist-item')||e.target.closest('.nav-item')||e.target.closest('[onclick*="newChat"]')){ca.classList.remove('mz-swap');void ca.offsetWidth;ca.classList.add('mz-swap');setTimeout(function(){ca.classList.remove('mz-swap')},600)}
},true);
var f=document.getElementById('inputField'),tm;
if(f)f.addEventListener('input',function(){if(!max())return;var b=f.closest('.input-box');if(!b)return;b.classList.add('mz-typing');clearTimeout(tm);tm=setTimeout(function(){b.classList.remove('mz-typing')},1200)});
setInterval(function(){
if(!max())return;
document.querySelectorAll('.mz-status').forEach(function(st){if(!st.nextElementSibling||!st.nextElementSibling.classList.contains('mz-skel')){var k=document.createElement('div');k.className='mz-skel';k.innerHTML='<i></i><i></i><i></i>';st.parentNode.insertBefore(k,st.nextSibling)}});
document.querySelectorAll('.mz-skel').forEach(function(k){var p=k.previousElementSibling;if(!p||!p.classList.contains('mz-status'))k.remove()});
var gl=document.querySelectorAll('.msg-group');gl.forEach(function(g,ix){if(ix<gl.length-1){g.dataset.sw=1;return}var b=g.querySelector('.msg-bubble-ai');if(!b||g.dataset.sw||b.querySelector('.gpt-cursor')||b.textContent.replace(/\s+/g,'').length<12||!g.querySelector('.msg-actions'))return;g.dataset.sw=1;if(!RM){b.classList.add('mz-sw');setTimeout(function(){b.classList.remove('mz-sw')},1100)}if(navigator.vibrate)try{navigator.vibrate(10)}catch(e){}});
},700);
})();
