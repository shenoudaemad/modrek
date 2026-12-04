/* Modrek PWA: service worker registration + install prompt (Android) + iOS add-to-home hint */
(function(){
  if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){})});}
  var standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  if(standalone)return;
  var K='modrek_pwa_dismiss',now=Date.now();
  try{if(now-(+localStorage.getItem(K)||0)<14*864e5)return;}catch(e){}
  var ua=navigator.userAgent,ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  var safari=ios&&/safari/i.test(ua)&&!/crios|fxios|edgios/i.test(ua);
  var deferred=null,shown=false,engaged=false;
  function bar(html,onGo,goLabel){
    if(shown)return;shown=true;
    var d=document.createElement('div');d.id='mzInstall';d.dir='rtl';
    d.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(108px + env(safe-area-inset-bottom,0px));max-width:560px;margin:0 auto;z-index:600;background:#15130f;color:#f5f5fa;border:1px solid rgba(255,192,120,.35);border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:12px;font:14px/1.6 system-ui,-apple-system,Tahoma,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.6);max-width:480px;margin:0 auto';
    d.innerHTML='<img src="/icons/icon-96.png" width="44" height="44" style="border-radius:11px" alt=""><div style="flex:1">'+html+'</div>'+(onGo?'<button id="mzIg" style="background:#ffc078;color:#1a1208;border:0;border-radius:10px;padding:8px 14px;font-weight:700;font-family:inherit;font-size:14px">'+goLabel+'</button>':'')+'<button id="mzIx" aria-label="إغلاق" style="background:none;border:0;color:#a9a4bd;font-size:20px;padding:4px 6px">×</button>';
    document.body.appendChild(d);
    function close(rem){d.remove();if(rem)try{localStorage.setItem(K,String(Date.now()))}catch(e){}}
    d.querySelector('#mzIx').onclick=function(){close(true)};
    if(onGo)d.querySelector('#mzIg').onclick=function(){onGo(close)};
  }
  function maybe(){
    if(!engaged||shown)return;
    if(deferred){bar('<b>ثبّت تطبيق مدرك</b><br><span style="color:#a9a4bd">يفتح بسرعة من شاشتك الرئيسية</span>',function(close){deferred.prompt();deferred.userChoice.then(function(){deferred=null;close(true)})},'تثبيت');}
    else if(safari){bar('<b>ثبّت مدرك على الآيفون</b><br><span style="color:#a9a4bd">دوس على زر المشاركة <span style="font-size:17px">&#x2B06;&#xFE0E;</span> ثم «إضافة إلى الشاشة الرئيسية»</span>');}
  }
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;maybe()});
  addEventListener('appinstalled',function(){var b=document.getElementById('mzInstall');if(b)b.remove()});
  /* right moment: after the user has used the app (sent a message) or stayed 45s */
  setTimeout(function(){engaged=true;maybe()},45000);
  document.addEventListener('submit',function(){setTimeout(function(){engaged=true;maybe()},4000)},true);
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('#sendBtn,.send-btn,[id*=send]');if(t)setTimeout(function(){engaged=true;maybe()},4000)},true);
})();
