/* Modrek in-app notices: a bell with a badge, a short message per payment event (submitted, approved,
   rejected) and a dismiss on each one. The list comes from the server, which owns it: nothing is kept
   only in the browser, so an approval that lands while the app is open shows up on the next poll. */
(function(){
var B='https://modrek-ai.shenoudaemadofficialpage.workers.dev';
var N=null,tmr=0,open=false;
function tok(){try{return JSON.parse(localStorage.getItem('modrek_session')).token}catch(e){return ''}}
function api(path,body){var o={headers:{Authorization:'Bearer '+tok()}};if(body){o.method='POST';o.headers['Content-Type']='application/json';o.body=JSON.stringify(body)}
  return fetch(B+path,o).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error((j.error&&j.error.message)||'حصلت مشكلة');e.status=r.status;throw e}return j})})}
function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function ar(n){return Number(n||0).toLocaleString('ar-EG')}
function when(ms){try{return new Date(Number(ms)||Date.now()).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}

var css=document.createElement('style');css.textContent='\
#mzBell{position:relative}\
#mzBell .bg{position:absolute;top:-3px;inset-inline-end:-3px;min-width:17px;height:17px;border-radius:999px;background:linear-gradient(135deg,#d9b866,#b79cff);color:#150f06;font-size:11px;font-weight:800;line-height:17px;text-align:center;padding:0 4px;box-sizing:border-box}\
#mzBell .bg[hidden]{display:none}\
#mzNt{position:fixed;inset:0;z-index:99989;background:rgba(5,4,12,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:none;align-items:flex-start;justify-content:center;padding:66px 12px 12px}\
#mzNt.on{display:flex}\
#mzNt .sh{width:min(520px,100%);max-height:76vh;overflow:auto;border-radius:22px;background:linear-gradient(180deg,#1b1530,#0f0b1d);border:1px solid rgba(217,184,102,.3);color:#ece7fb;padding:16px;direction:rtl;font-family:inherit;box-shadow:0 24px 60px rgba(0,0,0,.55)}\
#mzNt .hd{display:flex;align-items:center;gap:10px;margin-bottom:12px}\
#mzNt .hd h2{margin:0;font-size:18px;font-weight:700;flex:1;background:linear-gradient(100deg,#f2dc9c,#d9b866 45%,#b79cff);-webkit-background-clip:text;background-clip:text;color:transparent}\
#mzNt .hd .x{background:none;border:0;color:#a9a3bd;font-size:24px;cursor:pointer;padding:2px 8px}\
#mzNt .clr{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);color:#d6d0e8;border-radius:999px;padding:7px 12px;font-size:12.5px;cursor:pointer;font-family:inherit}\
#mzNt .clr[disabled]{opacity:.45}\
#mzNt .it{display:flex;gap:10px;align-items:flex-start;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:12px 13px;margin-bottom:9px;background:rgba(255,255,255,.03)}\
#mzNt .it.u{border-color:rgba(217,184,102,.42);background:rgba(217,184,102,.07)}\
#mzNt .it .t{flex:1;min-width:0}\
#mzNt .it .m{font-size:14.5px;font-weight:600;line-height:1.65;word-break:break-word}\
#mzNt .it .d{font-size:11.5px;color:#a9a3bd;margin-top:3px}\
#mzNt .it .k{display:inline-block;font-size:10.5px;font-weight:700;border-radius:999px;padding:1px 8px;margin-inline-end:6px;vertical-align:middle}\
#mzNt .it .k.s{background:rgba(183,156,255,.2);color:#cdbaff}\
#mzNt .it .k.a{background:rgba(80,200,140,.18);color:#8fe0b4}\
#mzNt .it .k.r{background:rgba(230,100,100,.18);color:#ffb4b4}\
#mzNt .it .ds{background:none;border:0;color:#a9a3bd;font-size:19px;cursor:pointer;padding:0 4px;line-height:1}\
#mzNt .em{color:#a9a3bd;font-size:13.5px;text-align:center;padding:22px 0}\
#mzNt .ft{margin-top:6px;text-align:center}\
#mzNt .ft button{background:rgba(255,255,255,.06);border:1px solid rgba(217,184,102,.35);color:#f1d98f;border-radius:999px;padding:9px 16px;font-size:13px;cursor:pointer;font-family:inherit}';
document.head.appendChild(css);

// Admin entry point: its own button in the header, shown only when the server says this session is an admin.
// It does not depend on the plans sheet, which an admin never opens (they are always Max, so no upgrade line).
var adminBtn=null;
function ensureAdminBtn(){
  if(adminBtn||!document.querySelector('.topbar-actions'))return;
  var b=document.createElement('button');
  b.id='mzAdminBtn';b.className='icon-btn';b.type='button';b.title='الإدارة';
  b.style.color='#f1d98f';
  b.innerHTML='<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.4-3 8-7 9-4-1-7-4.6-7-9V6l7-3z"/><path d="M9.5 12l1.8 1.8 3.4-3.6"/></svg>';
  b.onclick=function(e){e.stopPropagation();if(window.mzAdminRequests)window.mzAdminRequests()};
  var host=document.querySelector('.topbar-actions');
  var first=host.firstChild;
  host.insertBefore(b,first);
  adminBtn=b;
}
function adminCheck(){
  if(!tok())return Promise.resolve();
  return api('/billing/status').then(function(s){
    if(s&&s.admin){ensureAdminBtn();}else if(adminBtn&&adminBtn.parentNode){adminBtn.parentNode.removeChild(adminBtn);adminBtn=null;}
    return s;
  }).catch(function(){});
}
function bell(){
  var b=document.getElementById('mzBell');
  if(b)return b;
  var host=document.querySelector('.topbar-actions')||document.querySelector('.topbar')||document.body;
  b=document.createElement('button');
  b.id='mzBell';b.className='icon-btn';b.type='button';b.title='الإشعارات';
  b.innerHTML='<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/></svg><span class="bg" hidden></span>';
  b.onclick=function(e){e.stopPropagation();show()};
  host.insertBefore(b,host.firstChild);
  return b;
}
function badge(){
  var b=bell(),s=b.querySelector('.bg'),n=N&&N.unseen?N.unseen:0;
  if(n>0){s.hidden=false;s.textContent=n>9?'٩+':ar(n);b.style.color='#f1d98f'}else{s.hidden=true;b.style.color=''}
}
function sheet(){
  var p=document.getElementById('mzNt');
  if(p)return p;
  p=document.createElement('div');p.id='mzNt';
  p.addEventListener('click',function(e){if(e.target===p)hide()});
  document.body.appendChild(p);
  return p;
}
function rows(){
  var items=(N&&N.items)||[];
  if(!items.length)return '<div class="em">مفيش إشعارات لسه.</div>';
  return items.map(function(i){
    var k=i.kind==='approved'?'a':i.kind==='rejected'?'r':'s';
    var kl=i.kind==='approved'?'اتفعّل':i.kind==='rejected'?'مرفوض':'قيد المراجعة';
    return '<div class="it'+(i.seen?'':' u')+'" data-id="'+i.id+'">'
      +'<div class="t"><div class="m"><span class="k '+k+'">'+kl+'</span>'+esc(i.text)+'</div><div class="d">'+esc(when(i.at))+'</div></div>'
      +(i.seen?'':'<button class="ds" type="button" aria-label="إخفاء" title="إخفاء">×</button>')
      +'</div>';
  }).join('');
}
function render(){
  var p=sheet();
  p.innerHTML='<div class="sh"><div class="hd"><h2>الإشعارات</h2>'
    +'<button class="clr" type="button"'+((N&&N.unseen)?'':' disabled')+'>مسح الكل</button>'
    +'<button class="x" type="button" aria-label="إغلاق">×</button></div>'
    +'<div class="ls">'+rows()+'</div>'
    +'<div class="ft"><button type="button" class="go">اشتراكاتي</button></div></div>';
  p.querySelector('.x').onclick=hide;
  p.querySelector('.clr').onclick=function(){if(!(N&&N.unseen))return;mark({all:true})};
  p.querySelector('.go').onclick=function(){hide();try{if(window.mzPlans)window.mzPlans();else{var f=document.getElementById('mzFree');if(f)f.click()}}catch(e){}};
  Array.prototype.forEach.call(p.querySelectorAll('.it .ds'),function(btn){
    btn.onclick=function(){var it=btn.closest('.it');var id=Number(it&&it.getAttribute('data-id'))||0;if(id)mark({id:id})};
  });
}
function show(){sheet().classList.add('on');open=true;render();refresh()}
function hide(){var p=document.getElementById('mzNt');if(p)p.classList.remove('on');open=false}
function mark(body){
  if(!tok())return;
  api('/billing/notices/seen',body).then(function(j){N=j;badge();render()}).catch(function(){});
}
function refresh(){
  if(!tok())return Promise.resolve();
  return api('/billing/notices').then(function(j){N=j;badge();if(open)render();return j}).catch(function(){});
}
window.mzNoticesRefresh=refresh;
function boot(){
  bell();badge();refresh();adminCheck();
  clearInterval(tmr);tmr=setInterval(refresh,60000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){refresh();adminCheck();}});
  window.addEventListener('focus',function(){refresh();adminCheck()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
