
(function(){var chat=document.getElementById('chatArea'),f=document.getElementById('inputField');if(!chat||!f)return;
/* error bubbles get a one-tap retry (the failed text is already back in the composer) */
function add(){[].forEach.call(chat.querySelectorAll('.msg-bubble-ai > p'),function(p){if(p.dataset.mzr||p.textContent.indexOf('\u26a0\ufe0f')!==0)return;p.dataset.mzr=1;var b=document.createElement('button');b.type='button';b.textContent='\ud83d\udd04 \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a';b.style.cssText='display:block;margin-top:10px;font:inherit;font-size:13.5px;padding:7px 14px;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--text);cursor:pointer';b.onclick=function(){if(!f.value.trim()){f.focus();return}var g=b.closest('.msg-group');if(g)g.remove();if(typeof sendMessage==='function')sendMessage()};p.parentNode.appendChild(b)})}
new MutationObserver(function(){add()}).observe(chat,{childList:true,subtree:true,characterData:true});
})();
