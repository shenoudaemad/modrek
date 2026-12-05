
// The header shows the model that actually answered, taken from the response header, never a guess.
window.mzTierName=function(name){
  var n=String(name||'').trim();
  if(/^Modrek/i.test(n)) return n;
  if(/code/i.test(n)) return 'Modrek Code';
  if(/haiku|lite|small|flash-lite|mini/i.test(n)) return 'Modrek Lite';
  if(/opus|max|large|120b|70b/i.test(n)) return 'Modrek Max';
  return 'Modrek Pro';
};
// The header pill follows the account tier, never the model that answered: a free account must not wear a paid badge.
window.mzSetTier=function(t){
  try{
    window.__mzTier=t||'free';
    var pill=document.getElementById('mzTierPill'); if(!pill) return;
    if(window.__mzTier==='free'){pill.style.display='none';return}
    pill.style.display='';
    pill.textContent=window.__mzTier==='max'?'MAX':'PRO';
    pill.className='mz-tier-pill'+(window.__mzTier==='max'?'':' t-pro');
  }catch(e){}
};
window.mzSetModel=function(name){
  try{var el=document.getElementById('mzModelName'); if(!el) return;
    var n=String(name||'').trim(); if(!n) return;
    el.textContent=window.mzTierName(n);
    var pill=document.getElementById('mzTierPill');
    if(pill&&window.__mzTier){window.mzSetTier(window.__mzTier);}
    else if(pill){var t=el.textContent.replace(/^Modrek\s*/i,'').trim()||'Pro';
      pill.textContent=t.toUpperCase();
      pill.className='mz-tier-pill'+(/max/i.test(t)?'':/lite/i.test(t)?' t-lite':/code/i.test(t)?' t-code':' t-pro');}
    window.__mzModelName=el.textContent;
    el.title='موديل مُدرِك اللي رد: '+el.textContent;
  }catch(e){}
};
(function(){
  function now(){ try{
    fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/now',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){ if(j&&j.model&&!localStorage.getItem('modrek_model_v9')) window.mzSetModel(j.model) }).catch(function(){});
  }catch(e){} }
  if(document.readyState==='complete') now(); else addEventListener('load', now);
})();
