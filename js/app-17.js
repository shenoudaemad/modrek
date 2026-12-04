
(function(){
var API='https://modrek-ai.shenoudaemadofficialpage.workers.dev';
function tok(){try{return authToken()}catch(e){return ''}}
function call(path,method,body){var t=tok();if(!t)return Promise.reject(new Error('login'));return fetch(API+path,{method:method||'GET',headers:Object.assign({'Authorization':'Bearer '+t},body?{'Content-Type':'application/json'}:{}),body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||'error');return j})})}
var NAMES={google:'Google',github:'GitHub'};
function fill(o){var box=o.querySelector('#mzConn');if(!box)return;box.textContent='جاري التحميل…';
call('/connections').then(function(j){box.innerHTML='';Object.keys(Object.assign({google:1,github:1},j.available||{})).forEach(function(p){var c=(j.connections||[]).filter(function(x){return x.provider===p})[0],row=document.createElement('div');row.className='mz-acc';
var l=document.createElement('div');l.textContent=NAMES[p]||(j.names||{})[p]||p;if(p==='google'){var gd=document.createElement('small');gd.textContent='بريد وتقويم ودرايف';l.appendChild(gd)}if(c){var s=document.createElement('small');s.textContent=c.account_label||'';l.appendChild(s)}
if(c&&c.needs_reauth){var rw=document.createElement('small');rw.style.color='#e0a63a';rw.textContent='انتهت صلاحية الربط — أعد الربط';l.appendChild(rw)}
var b=document.createElement('button');b.className='mz-btn'+(c&&!c.needs_reauth?' bad':'');
var conn=function(){var w=window.open('about:blank','_blank');call('/connect/'+p+'/start','POST',{}).then(function(r){if(w)w.location.href=r.url;else location.href=r.url}).catch(function(){if(w)w.close();showToast('معرفناش نبدأ الربط')})};
if(c&&c.needs_reauth){b.textContent='إعادة ربط';b.onclick=conn}
else if(c){b.textContent='فصل';b.onclick=function(){b.disabled=true;call('/connections/disconnect','POST',{provider:p}).then(function(){fill(o)}).catch(function(){b.disabled=false;showToast('معرفناش نفصل الحساب')})}}
else if(!(j.available||{})[p]){b.textContent='غير مفعّل بعد';b.disabled=true}
else{b.textContent='ربط';b.onclick=conn}
row.appendChild(l);row.appendChild(b);box.appendChild(row)})}).catch(function(){box.textContent='سجّل الدخول أولاً لربط الحسابات'})}
var _os=window.openSettings;
window.__mzW=function(){window.__mzOS.apply(this,arguments);var o=document.getElementById('mzSet');if(!o)return;
if(!o.querySelector('#mzConn')){var sec=document.createElement('div');sec.className='mz-sec';sec.innerHTML='<h4>الحسابات المتصلة</h4><p>اربط حساباتك ليتمكن Modrek من التنفيذ عنك. أي إرسال أو تعديل يظهر لك للتأكيد أولاً، وتقدر تفصل الحساب في أي وقت.</p><div id="mzConn"></div>';var acct=[].filter.call(o.querySelectorAll('.mz-sec'),function(s){var h=s.querySelector('h4');return h&&h.textContent==='الحساب'})[0];acct?acct.parentNode.insertBefore(sec,acct):o.querySelector('.mz-panel').appendChild(sec)}
fill(o)};
window.addEventListener('message',function(e){if(e.data&&e.data.type==='modrek-connected'){var o=document.getElementById('mzSet');if(o&&o.classList.contains('open'))fill(o);showToast(e.data.ok?'تم ربط الحساب':'تعذّر ربط الحساب')}});
/* confirmation cards */
var RE=/\[\[modrek-confirm:([\w-]+)\|([\s\S]*?)\]\]/;
function card(id,sum){var d=document.createElement('div');d.className='mz-cf';d.dataset.id=id;var h=document.createElement('b');h.textContent='إجراء ينتظر تأكيدك';var p=document.createElement('pre');p.textContent=sum;var y=document.createElement('button'),n=document.createElement('button'),st=document.createElement('span');y.className='y';y.textContent='تأكيد';n.className='n';n.textContent='إلغاء';st.className='st';
function done(t){y.remove();n.remove();st.textContent=t}
y.onclick=function(){y.disabled=n.disabled=true;st.textContent='جاري التنفيذ…';call('/agent/actions/'+id+'/confirm','POST',{}).then(function(j){done(j.status==='done'?'تم التنفيذ ✓':'فشل التنفيذ')}).catch(function(){done('انتهت صلاحية هذا الإجراء أو نُفّذ بالفعل')})};
n.onclick=function(){y.disabled=n.disabled=true;call('/agent/actions/'+id+'/cancel','POST',{}).then(function(){done('أُلغي')}).catch(function(){done('انتهت صلاحية هذا الإجراء')})};
d.appendChild(h);d.appendChild(p);d.appendChild(y);d.appendChild(n);d.appendChild(st);return d}
function scan(root){var ps=root.querySelectorAll?root.querySelectorAll('p,li'):[];[].forEach.call(ps,function(p){if(p.dataset.mzcf)return;var t=p.textContent;var m=t.match(RE);if(!m)return;p.dataset.mzcf=1;var c=card(m[1],m[2].trim());p.textContent=t.replace(RE,'').trim();p.parentNode.insertBefore(c,p.nextSibling);if(!p.textContent)p.remove()})}
var ca=document.getElementById('chatArea');if(ca){var busy=false;new MutationObserver(function(){if(busy)return;busy=true;setTimeout(function(){busy=false;scan(ca)},60)}).observe(ca,{childList:true,subtree:true,characterData:true})}
})();
