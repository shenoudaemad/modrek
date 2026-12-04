
(function(){var chat=document.getElementById('chatArea');if(!chat)return;
/* tap an AI reply to show or hide the reaction pill */
chat.addEventListener('click',function(e){if(e.target.closest('button,a,pre,.code-block,.mz-react'))return;var g=e.target.closest('.msg-group');if(!g||!g.querySelector('.mz-react'))return;var on=g.classList.contains('mz-tap');chat.querySelectorAll('.mz-tap').forEach(function(x){x.classList.remove('mz-tap')});if(!on)g.classList.add('mz-tap')});
/* Settings: memory shortcut */
function inject(){var o=document.getElementById('mzSet');if(!o||o.querySelector('.mz-mem'))return;var out=o.querySelector('[data-a=out]');if(!out)return;var row=out.closest('.mz-sec');if(!row)return;var b=document.createElement('button');b.className='mz-btn mz-mem';b.textContent='\ud83e\udde0 \u0630\u0627\u0643\u0631\u062a\u064a';b.style.marginInlineEnd='8px';b.onclick=function(){o.classList.remove('on','open','show');o.style.display='none';if(typeof modrekOpenMemory==='function')modrekOpenMemory()};out.parentNode.insertBefore(b,out)}
var _os=window.openSettings;if(typeof _os==='function')window.openSettings=function(){var r=_os.apply(this,arguments);try{var o=document.getElementById('mzSet');if(o)o.style.display='';inject()}catch(e){}return r};
})();
