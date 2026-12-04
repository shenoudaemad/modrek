
(function(){var o=window.mzPw;if(typeof o!=='function')return;
var busy=false;
window.mzPw=async function(m){if(busy)return;busy=true;var box=document.getElementById('mzPwBox'),bs=box?[].slice.call(box.querySelectorAll('button')):[];var main=bs.filter(function(b){return(b.getAttribute('onclick')||'').indexOf("'"+m+"'")>-1})[0],old=main&&main.textContent;bs.forEach(function(b){b.disabled=true;b.style.opacity='.7'});if(main)main.textContent=m==='login'?'جاري الدخول…':'جاري إنشاء الحساب…';
try{await o(m)}finally{busy=false;setTimeout(function(){bs.forEach(function(b){b.disabled=false;b.style.opacity=''});if(main)main.textContent=old},0)}};
['mzPwEmail','mzPwPass'].forEach(function(id){var e=document.getElementById(id);if(e)e.addEventListener('keydown',function(ev){if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();window.mzPw('login')}})});
})();
