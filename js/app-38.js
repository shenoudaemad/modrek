
(function(){var chat=document.getElementById('chatArea');if(!chat)return;
/* always bring a freshly sent message into view, even if the reader had scrolled up */
var t=0;new MutationObserver(function(ms){var hit=false;ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1&&((n.matches&&n.matches('.msg-bubble-user'))||(n.querySelector&&n.querySelector('.msg-bubble-user'))))hit=true})});if(hit){clearTimeout(t);t=setTimeout(function(){chat.scrollTo({top:chat.scrollHeight,behavior:'smooth'})},80)}}).observe(chat,{childList:true,subtree:true});
/* failed image: readable card instead of a broken-image box with alt text */
function esc(s){return String(s||'').replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})}
function fix(i){if(!i||i.tagName!=='IMG'||!i.classList.contains('bad'))return;var n=i.previousElementSibling;if(n&&n.classList.contains('mz-imgerr')){n.lastChild.lastChild.textContent=i.alt||'';return}var d=document.createElement('div');d.className='mz-imgerr';d.setAttribute('dir','rtl');d.innerHTML='<span aria-hidden="true">\ud83d\uddbc\ufe0f</span><div><b>\u062a\u0639\u0630\u0651\u0631 \u0639\u0631\u0636 \u0627\u0644\u0635\u0648\u0631\u0629</b><span>'+esc(i.alt)+'</span></div>';i.parentNode.insertBefore(d,i)}
new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='attributes')fix(m.target)})}).observe(chat,{attributes:true,attributeFilter:['class','alt'],subtree:true});
chat.addEventListener('error',function(e){setTimeout(function(){fix(e.target)},0)},true);
})();
