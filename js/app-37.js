
(function(){
var API='https://modrek-ai.shenoudaemadofficialpage.workers.dev';
function tok(){try{return authToken()}catch(e){return ''}}
function call(path,method,body){var t=tok();if(!t)return Promise.reject(new Error('login'));return fetch(API+path,{method:method||'GET',headers:Object.assign({'Authorization':'Bearer '+t},body?{'Content-Type':'application/json'}:{}),body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||'error');return j})})}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function loadLog(box){call('/agent/log?limit=20').then(function(j){var a=j.actions||[];box.innerHTML=a.length?a.map(function(x){return '<div class="mz-acc"><div>'+esc(x.tool)+(x.effect?' <small>تعديل</small>':'')+'<small>'+esc(x.args_summary||'')+'</small></div><div style="text-align:left;font-size:12px;opacity:.75">'+esc(x.status)+'<br>'+esc(x.created_at)+'</div></div>'}).join(''):'<div class="note">مفيش إجراءات مسجّلة بعد.</div>'}).catch(function(){box.textContent='سجّل الدخول لعرض السجل'})}
var prev=window.__mzW;
window.__mzW=function(){
 if(prev)try{prev.apply(this,arguments)}catch(e){}
 var o=document.getElementById('mzSet');if(!o||o.querySelector('#mzBotBox'))return;
 var panel=o.querySelector('.mz-panel')||o;
 var sec=document.createElement('div');sec.className='mz-sec';
 sec.innerHTML='<h4>بوت تلجرام</h4><p>اربط محادثتك مع البوت بحسابك مرة واحدة، وبعدها يقدر ينفّذ على حساباتك المتصلة من جوّه تلجرام، وكل إجراء خطير هيطلب تأكيدك هناك.</p><div id="mzBotBox"><button class="mz-btn" id="mzBotCode">إنشاء كود ربط</button><div id="mzBotOut" class="note" style="margin-top:8px"></div></div><h4 style="margin-top:16px">سجل الإجراءات</h4><div id="mzLog"></div>';
 panel.appendChild(sec);
 var out=sec.querySelector('#mzBotOut');
 sec.querySelector('#mzBotCode').onclick=function(){var b=this;b.disabled=true;out.textContent='…';call('/bot/link/code','POST',{}).then(function(j){out.innerHTML='الكود: <b style="font-size:20px;letter-spacing:3px;direction:ltr;display:inline-block">'+esc(j.code)+'</b><br>ابعته للبوت في تلجرام خلال 10 دقايق.';b.disabled=false}).catch(function(){out.textContent='سجّل الدخول الأول';b.disabled=false})};
 loadLog(sec.querySelector('#mzLog'));
};
})();
