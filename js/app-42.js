
(function(){var chat=document.getElementById('chatArea');if(!chat)return;var q=0;
function mark(){q=0;chat.querySelectorAll('.msg-bubble-ai').forEach(function(b){var a=b.querySelector('.mz-th-ask');if(a&&!a.classList.contains('mz-first'))a.classList.add('mz-first')})}
new MutationObserver(function(){if(!q)q=setTimeout(mark,150)}).observe(chat,{childList:true,subtree:true});
chat.addEventListener('click',function(e){var h=e.target.closest&&e.target.closest('h1,h2,h3,h4');if(!h||e.target.closest('.mz-th-ask'))return;h.classList.toggle('mz-tap')});
})();
