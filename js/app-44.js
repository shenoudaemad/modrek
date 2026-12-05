/* Modrek billing UI: Max paywall, Vodafone Cash manual payment, free-reply counter and wall. */
(function(){
var B='https://modrek-ai.shenoudaemadofficialpage.workers.dev',S=null,plan='pro_yearly',step=1,pw=null,busy=false,tmr=0;
var MAX='claude-opus-5-5';
function tok(){try{return JSON.parse(localStorage.getItem('modrek_session')).token}catch(e){return ''}}
function api(path,body){var o={headers:{Authorization:'Bearer '+tok()}};if(body){o.method='POST';o.headers['Content-Type']='application/json';o.body=JSON.stringify(body)}
  return fetch(B+path,o).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error((j.error&&j.error.message)||'حصلت مشكلة، جرّب تاني');e.status=r.status;throw e}return j})})}
function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function ar(n){return Number(n).toLocaleString('ar-EG')}
function toast(t){try{showToast(t)}catch(e){}}
var css=document.createElement('style');css.textContent='\
#mzFree{display:none;margin:0 auto 6px;max-width:760px;text-align:center;font-size:12px;color:#8f8f95;cursor:pointer}\
#mzFree b{color:#d9b866;font-weight:600}#mzFree u{color:#b79cff;text-underline-offset:3px}\
#mzFree.on{display:block}\
.mzgrp{margin:14px 0 6px;font-size:12px;font-weight:700;letter-spacing:.3px;color:#b79cff;text-align:start}#mzWall{display:none;margin:0 auto;max-width:760px;border:1px solid rgba(217,184,102,.35);border-radius:20px;background:linear-gradient(160deg,rgba(124,92,219,.16),rgba(217,184,102,.08));padding:16px 18px;text-align:center;direction:rtl;color:#ece7fb}\
#mzWall p{margin:0 0 4px;font-size:15px;font-weight:600}#mzWall small{display:block;color:#a9a3bd;margin-bottom:12px;font-size:12.5px}\
.input-area.mz-walled .input-box{display:none}.input-area.mz-walled #mzWall{display:block}\
.mzb{border:0;border-radius:999px;padding:12px 22px;font-size:15px;font-weight:700;cursor:pointer;color:#150f06;background:linear-gradient(135deg,#d9b866,#b79cff);font-family:inherit}\
.mzb[disabled]{opacity:.5}.mzb.g{background:rgba(255,255,255,.08);color:#ece7fb;font-weight:500}\
#mzPw{position:fixed;inset:0;z-index:99990;background:rgba(5,4,12,.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:none;align-items:flex-end;justify-content:center}\
#mzPw.on{display:flex}\
#mzPw .sh{width:min(520px,100%);max-height:92vh;overflow:auto;border-radius:24px 24px 0 0;background:linear-gradient(180deg,#1b1530,#0f0b1d);border:1px solid rgba(217,184,102,.3);border-bottom:0;color:#ece7fb;padding:20px 18px 26px;direction:rtl;font-family:inherit}\
@media(min-width:600px){#mzPw{align-items:center}#mzPw .sh{border-radius:24px;border-bottom:1px solid rgba(217,184,102,.3)}}\
#mzPw h2{margin:0;font-size:21px;font-weight:700;background:linear-gradient(100deg,#f2dc9c,#d9b866 45%,#b79cff);-webkit-background-clip:text;background-clip:text;color:transparent}\
#mzPw .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}\
#mzPw .x{background:none;border:0;color:#a9a3bd;font-size:24px;cursor:pointer;padding:4px 8px}\
#mzPw .sub{color:#a9a3bd;font-size:13.5px;margin:0 0 14px;line-height:1.7}\
#mzPw ul{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:7px;font-size:14px}\
#mzPw li::before{content:"◆";color:#d9b866;font-size:9px;margin-inline-end:9px;vertical-align:middle}\
.mzp{display:grid;gap:10px;margin-bottom:14px}\
.mzp label{display:flex;align-items:center;gap:12px;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:13px 14px;cursor:pointer;position:relative;background:rgba(255,255,255,.03)}\
.mzp label.on{border-color:#d9b866;background:rgba(217,184,102,.10)}\
.mzp input{accent-color:#d9b866;width:18px;height:18px;margin:0}\
.mzp .n{flex:1}.mzp .n b{display:block;font-size:15px}.mzp .n small{color:#a9a3bd;font-size:12.5px}\
.mzp .pr{font-weight:700;font-size:17px;color:#f1d98f;white-space:nowrap}\
.mzp .bd{display:inline-block;margin-inline-start:6px;background:linear-gradient(135deg,#d9b866,#b79cff);color:#150f06;font-size:10.5px;font-weight:700;border-radius:999px;padding:1px 8px;vertical-align:middle;font-style:normal}\
.mzn{border:1px dashed rgba(217,184,102,.5);border-radius:16px;padding:14px;text-align:center;margin:0 0 14px;background:rgba(217,184,102,.06)}\
.mzn .a{font-size:13px;color:#a9a3bd}.mzn .v{font-size:26px;font-weight:700;letter-spacing:1.5px;color:#f1d98f;direction:ltr;margin:4px 0 10px;font-variant-numeric:tabular-nums}\
.mzn .am{font-size:15px;margin-bottom:10px}\
#mzPw ol{margin:0 0 14px;padding-inline-start:20px;font-size:14px;line-height:1.9;color:#d6d0e8}\
#mzPw input[type=text],#mzPw input[type=tel]{width:100%;box-sizing:border-box;margin:0 0 10px;padding:13px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#fff;font-size:16px;font-family:inherit;direction:ltr;text-align:left}\
#mzPw .lb{font-size:13px;color:#a9a3bd;margin:0 0 5px;display:block}\
#mzPw .note{font-size:12.5px;color:#cbb97d;background:rgba(217,184,102,.08);border-radius:12px;padding:10px 12px;line-height:1.7;margin:0 0 14px}\
#mzPw .er{color:#ffb4b4;font-size:13.5px;margin:0 0 10px;min-height:0}\
#mzPw .rw{display:flex;gap:10px}#mzPw .rw .mzb{flex:1}\
#mzPw .st{border-radius:16px;padding:16px;text-align:center;margin-bottom:14px;line-height:1.8;font-size:14.5px}\
#mzPw .st.p{background:rgba(124,92,219,.14);border:1px solid rgba(183,156,255,.4)}\
#mzPw .st.ok{background:rgba(80,200,140,.12);border:1px solid rgba(80,200,140,.45)}\
#mzPw .st.no{background:rgba(230,100,100,.12);border:1px solid rgba(230,100,100,.45)}\
#mzPw .st b{display:block;font-size:16.5px;margin-bottom:3px}';
document.head.appendChild(css);

function canMax(){return !!(S&&S.max)}
function canPro(){return !!(S&&(S.pro||S.max))}
function blocked(){return !!(S&&S.free&&S.free.remaining===0)}
function dateAr(ms){try{return new Date(ms).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'})}catch(e){return ''}}
function area(){return document.querySelector('.input-area')}

function drawFree(){
  var a=area();if(!a)return;
  var f=document.getElementById('mzFree');
  if(!f){f=document.createElement('div');f.id='mzFree';f.onclick=function(){open()};a.insertBefore(f,a.firstChild)}
  var w=document.getElementById('mzWall');
  if(!w){w=document.createElement('div');w.id='mzWall';a.appendChild(w)}
  if(!S||S.tier!=='free'||!S.free||S.free.remaining===null){f.className='';a.classList.remove('mz-walled');document.body.classList.remove('mz-walled');return}
  var r=S.free.remaining,l=S.free.limit;
  if(r===0){
    a.classList.add('mz-walled');f.className='';document.body.classList.add('mz-walled');
    w.innerHTML='<p>خلصت ردودك المجانية النهاردة ('+l+' من '+l+')</p><small>بتتجدد الساعة 12 بالليل بتوقيت القاهرة. Max بيكمّل من غير حد، وPro بيفتح الصور والصوت والملفات.</small><button class="mzb" type="button">اشترك وكمّل</button>';
    w.querySelector('button').onclick=function(){open()};
  }else{
    a.classList.remove('mz-walled');document.body.classList.remove('mz-walled');
    f.className='on';
    f.innerHTML='باقي <b>'+r+'</b> من '+l+' ردود مجانية النهاردة · <u>اشترك</u>';
  }
}
function pull(){
  if(!tok())return Promise.resolve();
  return api('/billing/status').then(function(s){
    S=s;window.mzSetTier&&window.mzSetTier(s.tier);window.mzSyncMax&&window.mzSyncMax();drawFree();
    if(s.approved){toast('اتفعّل اشتراكك ('+planName(s.plan)+') 🎉');api('/billing/ack',{}).catch(function(){})}
    if(s.expired&&!sessionStorage.getItem('mz_exp_seen')){sessionStorage.setItem('mz_exp_seen','1');toast('اشتراكك خلص. رجعت للباقة المجانية.')}
    if(pw&&pw.classList.contains('on'))render();
    clearTimeout(tmr);if(s.pending)tmr=setTimeout(pull,60000);
    return s;
  }).catch(function(){});
}

function ensure(){
  if(pw)return;
  pw=document.createElement('div');pw.id='mzPw';
  pw.addEventListener('click',function(e){if(e.target===pw)close()});
  document.body.appendChild(pw);
}
function close(){
  if(!pw)return;pw.classList.remove('on');
  if(S&&S.rejected){api('/billing/ack',{}).then(pull).catch(function(){})}
}
function open(reason){
  ensure();step=1;pw.classList.add('on');render();pull();
}
var PRO_LIST=['صور بجودة Pro','تحليل الملفات والصور والإجابة منها بالعربي','القراءة بصوت عالي','ذاكرة محادثة أطول من المجاني'];
var MAX_LIST=['ردود بلا حد يوميًا','توليد الصور بأعلى جودة (Ultra)','مساعد الكود للمهام الطويلة متعددة الخطوات','الوضع الصوتي الكامل مع تحويل الكلام','أولوية في الطابور، من غير انتظار','ملخصك الأسبوعي'];
function planName(k){var c=S&&S.config;var p=c&&c.plans&&c.plans[k];return p?p.label:(k==='yearly'?'Max سنوي':k==='monthly'?'Max شهري':'')}
function planCard(c,k,badge){
  var p=c.plans[k];if(!p)return'';
  var perM=Math.round(p.price/12),sm;
  if(k==='pro_yearly')sm='≈ '+ar(perM)+' جنيه في الشهر · وفّر '+ar(c.plans.pro_monthly.price*12-p.price)+' جنيه';
  else if(k==='yearly')sm='≈ '+ar(perM)+' جنيه في الشهر · وفّر '+ar(c.plans.monthly.price*12-p.price)+' جنيه';
  else sm='تجدّده بنفسك كل شهر';
  return '<label class="'+(plan===k?'on':'')+'" data-p="'+k+'">'
   +'<input type="radio" name="mzplan" '+(plan===k?'checked':'')+'><span class="n"><b>'+esc(p.label)+(badge?'<i class="bd">'+badge+'</i>':'')+'</b><small>'+sm+'</small></span><span class="pr">'+ar(p.price)+' ج</span></label>';
}
function planCards(c){
  return '<div class="mzgrp">Pro — للمميزات</div><div class="mzp">'+planCard(c,'pro_yearly','الأوفر')+planCard(c,'pro_monthly','')+'</div>'
   +'<div class="mzgrp">Max — كل حاجة في Pro وأكتر</div><div class="mzp">'+planCard(c,'yearly','')+planCard(c,'monthly','')+'</div>';
}
// Admin payments screen, inside the app: same session, one tap, no tab and no URL to type.
// Everything it reads still comes from the gated admin routes, which check the admin on the server.
window.mzAdminRequests=function(){
  var old=document.getElementById('mzAdP');if(old&&old.parentNode)old.parentNode.removeChild(old);
  try{if(window.mzPaywallClose)window.mzPaywallClose();var pwEl=document.getElementById('mzPw');if(pwEl)pwEl.classList.remove('on');}catch(e){}
  var host=document.createElement('div');host.id='mzAdP';
  host.style.cssText='display:block;position:fixed;inset:0;z-index:2147483000;background:radial-gradient(900px 420px at 85% -10%,rgba(124,92,219,.22),transparent 60%),#0b0912;overflow:auto;-webkit-overflow-scrolling:touch;padding:14px 14px 40px;direction:rtl;color:#ece7fb;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,sans-serif';
  host.innerHTML='<div style="max-width:760px;margin:0 auto">'
   +'<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px">'
   +'<div><div style="font-size:18px;font-weight:800;color:#f1d98f">طلبات الدفع</div><div style="font-size:12px;color:#a99fc8">فودافون كاش · مراجعة يدوية</div></div>'
   +'<button type="button" id="mzAdX" style="width:38px;height:38px;border-radius:50%;border:1px solid rgba(217,184,102,.35);background:rgba(124,92,219,.16);color:#ece7fb;font-size:20px;line-height:1">×</button></div>'
   +'<div id="mzAdCount" style="display:inline-block;background:linear-gradient(135deg,#d9b866,#b79cff);color:#150f06;font-weight:800;border-radius:999px;padding:5px 12px;font-size:13px">…</div>'
   +'<div id="mzAdTabs" style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0"></div>'
   +'<div id="mzAdList"></div></div>';
  document.body.appendChild(host);
  var LIST=document.getElementById('mzAdList'),TABS=document.getElementById('mzAdTabs'),CNT=document.getElementById('mzAdCount');
  var cur='all',busy=false;
  var LBL={pro_monthly:'Pro شهري',pro_yearly:'Pro سنوي',monthly:'Max شهري',yearly:'Max سنوي'};
  function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function fmt(ms){try{return new Date(Number(ms)).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
  function hdrs(){return {'Authorization':'Bearer '+tok(),'Content-Type':'application/json'}}
  function get(u){return fetch(B+u,{headers:hdrs(),cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})}
  function post(u,b){return fetch(B+u,{method:'POST',headers:hdrs(),body:JSON.stringify(b||{})}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));return j})})}
  function tabBtn(k,t){return '<button type="button" data-s="'+k+'" style="border:1px solid '+(cur===k?'#b79cff':'rgba(183,156,255,.25)')+';background:'+(cur===k?'rgba(183,156,255,.2)':'rgba(20,17,34,.9)')+';color:#ece7fb;border-radius:999px;padding:6px 14px;font-size:13px">'+t+'</button>'}
  function tabs(n){TABS.innerHTML=tabBtn('all','الكل')+tabBtn('pending','قيد المراجعة')+tabBtn('approved','مقبول')+tabBtn('rejected','مرفوض')+tabBtn('blocked','محظور'+(n?' ('+n+')':''));TABS.querySelectorAll('button').forEach(function(b){b.onclick=function(){cur=b.getAttribute('data-s');load()}})}
  function statusBadge(s){var c=s==='pending'?'#e0b34d':s==='approved'?'#4ec98a':'#e06c6c';var t=s==='pending'?'قيد المراجعة':s==='approved'?'مقبول':'مرفوض';return '<span style="font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 10px;background:'+c+'22;color:'+c+'">'+t+'</span>'}
  function kv(k,v,ltr){return '<div><div style="font-size:11px;color:#a99fc8;margin-bottom:2px">'+k+'</div><div style="font-size:13.5px;font-weight:600;'+(ltr?'direction:ltr;text-align:right;font-family:ui-monospace,Menlo,monospace':'')+'">'+v+'</div></div>'}
  function payCard(p){
    var name=p.name&&String(p.name).trim()?p.name:'—';
    var h='<div style="background:#141122;border:1px solid rgba(183,156,255,.18);border-radius:16px;padding:12px 14px;margin-bottom:10px">'
     +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><div><b dir="auto" style="font-size:14.5px;unicode-bidi:plaintext">'+esc(name)+'</b><span dir="ltr" style="display:block;color:#a99fc8;font-size:12px;unicode-bidi:plaintext">'+esc(p.email||'')+'</span></div>'+statusBadge(p.status)+'</div>'
     +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:10px">'
     +kv('الباقة',esc(LBL[p.plan]||p.plan))+kv('المبلغ',esc(p.amount)+' جنيه')+kv('رقم فودافون',esc(p.sender),1)+kv('رقم العملية',esc(p.ref),1)+kv('تاريخ التقديم',fmt(p.created_at))
     +(p.decided_at?kv('تاريخ المراجعة',fmt(p.decided_at)):'')+'</div>';
    if(p.status==='pending')h+='<div style="display:flex;gap:8px"><button type="button" data-a="approve" data-i="'+p.id+'" style="flex:1;border:0;border-radius:10px;padding:9px 0;font-size:14px;font-weight:700;background:#4ec98a;color:#06150d">موافقة</button>'
      +'<button type="button" data-a="reject" data-i="'+p.id+'" style="flex:1;border:1px solid rgba(224,108,108,.45);border-radius:10px;padding:9px 0;font-size:14px;font-weight:700;background:rgba(224,108,108,.18);color:#ffb3b3">رفض</button></div>';
    return h+'</div>';
  }
  function blockCard(x){
    var nm=x.name&&String(x.name).trim()?x.name:(x.email||x.user_id);
    return '<div style="background:#141122;border:1px solid rgba(224,108,108,.45);border-radius:16px;padding:12px 14px;margin-bottom:10px">'
     +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><div><b dir="auto" style="font-size:14.5px;unicode-bidi:plaintext">'+esc(nm)+'</b><span dir="ltr" style="display:block;color:#a99fc8;font-size:12px">'+esc(x.email||'')+'</span></div><span style="font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 10px;background:rgba(224,108,108,.16);color:#e06c6c">محجوب</span></div>'
     +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:10px">'
     +kv('السبب',esc(x.reason))+kv('الدليل',esc(x.evidence||'-'),1)+kv('التاريخ',fmt(x.created_at))+kv('بواسطة',esc(x.by||'auto'))+'</div>'
     +'<button type="button" data-u="'+esc(x.user_id)+'" style="width:100%;border:0;border-radius:10px;padding:9px 0;font-size:14px;font-weight:700;background:#4ec98a;color:#06150d">فك الحجب</button></div>';
  }
  function load(){
    LIST.innerHTML='<div style="text-align:center;color:#a99fc8;padding:26px;font-size:13.5px">جاري التحميل…</div>';
    if(cur==='blocked'){
      get('/admin/blocks').then(function(j){
        var bs=(j.blocks||[]).filter(function(x){return x.active});
        CNT.textContent='محجوب: '+ar(bs.length);
        tabs(bs.length);
        if(!bs.length){LIST.innerHTML='<div style="text-align:center;color:#a99fc8;padding:26px;font-size:13.5px">مفيش حسابات محجوبة.</div>';return}
        LIST.innerHTML=bs.map(blockCard).join('');
        LIST.querySelectorAll('button[data-u]').forEach(function(b){b.onclick=function(){
          if(!confirm('فك الحجب عن الحساب ده؟'))return;b.disabled=true;b.textContent='…';
          post('/admin/unblock',{user_id:b.getAttribute('data-u')}).then(load).catch(function(e){alert('فشل: '+e.message);b.disabled=false;b.textContent='فك الحجب'});
        }});
      }).catch(function(e){LIST.innerHTML='<div style="text-align:center;color:#a99fc8;padding:26px;font-size:13.5px">مش قادر أجيب المحجوبين ('+esc(e.message)+')</div>'});
      return;
    }
    get('/admin/payments?status='+cur).then(function(j){
      var ps=j.payments||[];
      CNT.textContent=ar(j.pending||0)+' طلب مستني المراجعة';
      get('/admin/blocks').then(function(b){
        var n=(b.blocks||[]).filter(function(x){return x.active}).length;tabs(n);
      }).catch(function(){tabs(0)});
      if(!ps.length){LIST.innerHTML='<div style="text-align:center;color:#a99fc8;padding:26px;font-size:13.5px">مفيش طلبات في القسم ده.</div>';return}
      LIST.innerHTML=ps.map(payCard).join('');
      LIST.querySelectorAll('button[data-a]').forEach(function(b){b.onclick=function(){
        var id=Number(b.getAttribute('data-i')),act=b.getAttribute('data-a');
        if(act==='reject'&&!confirm('رفض الطلب ده؟'))return;
        var note=act==='reject'?(prompt('سبب الرفض (اختياري)')||''):'';
        b.disabled=true;b.textContent='…';
        post('/admin/payment',{id:id,action:act,note:note}).then(load).catch(function(e){alert('فشل: '+e.message);b.disabled=false;b.textContent=act==='approve'?'موافقة':'رفض'});
      }});
    }).catch(function(e){LIST.innerHTML='<div style="text-align:center;color:#a99fc8;padding:26px;font-size:13.5px">مش قادر أجيب الطلبات ('+esc(e.message)+')</div>'});
  }
  document.getElementById('mzAdX').onclick=function(){if(host.parentNode)host.parentNode.removeChild(host)};
  load();
};
function render(){
  if(!pw)return;
  var c=(S&&S.config)||null;
  var h='<div class="sh"><div class="hd"><h2>اشتراكات Modrek</h2><button class="x" type="button" aria-label="إغلاق">×</button></div>';
  if(!S||!c){h+='<p class="sub">جاري التحميل…</p></div>';pw.innerHTML=h;wire();return}
  if(S.admin){h+='<div class="st ok"><b>حساب مدير</b>Max شغال عندك دايمًا، من غير اشتراك.</div>';
    h+='<button class="mzb g" type="button" id="mzadm" style="width:100%;margin-top:10px">طلبات الدفع</button></div>';pw.innerHTML=h;wire();
    var ab=document.getElementById('mzadm');if(ab)ab.onclick=function(){window.mzAdminRequests&&window.mzAdminRequests()};
    return}
  // A Pro subscriber can move up to Max; a Max subscriber sees only what they already have, with no way to
  // pay for a lower tier. Nobody is offered a downgrade.
  var tierNow=S.plan?(String(S.plan).indexOf('pro')===0?'pro':'max'):'free';
  if(S.subscribed&&tierNow==='max'){
    h+='<div class="st ok"><b>اشتراكك شغال ✓</b>الباقة: '+esc(planName(S.plan))+' · لحد '+dateAr(S.expires_at)+'</div>';
    h+='<p class="sub">أنت على أعلى باقة عندنا، مفيش ترقية فوق Max. التجديد بيبقى بتحويل جديد قبل ما يخلص ويتضاف على المدة الحالية.</p></div>';
    pw.innerHTML=h;wire();return;
  }
  if(S.subscribed&&tierNow==='pro'){
    h+='<div class="st ok"><b>اشتراكك شغال ✓</b>الباقة الحالية: '+esc(planName(S.plan))+' · لحد '+dateAr(S.expires_at)+'</div>';
    h+='<p class="sub">تقدر ترقّي لـ Max في أي وقت. الأيام المتبقية بتتضاف على الاشتراك الجديد.</p>';
    if(step===1){
      h+='<div class="mzgrp">الترقية لـ Max</div><div class="mzp">'+planCard(c,'yearly','الأوفر')+planCard(c,'monthly','')+'</div>';
      h+='<button class="mzb" type="button" id="mzgo" style="width:100%">كمّل للدفع بفودافون كاش</button></div>';
      pw.innerHTML=h;wire();return;
    }
  }
  if(S.rejected){h+='<div class="st no"><b>الطلب اترفض</b>'+(S.rejected.note?esc(S.rejected.note):'مقدرناش نتأكد من التحويل.')+' راجع الرقم ورقم العملية وابعت تاني.</div>'}
  if(S.expired&&!S.subscribed){h+='<div class="st no"><b>اشتراكك خلص</b>رجعت للباقة المجانية. جدّد عشان Max يرجع يشتغل.</div>'}
  if(S.pending){
    h+='<div class="st p"><b>طلبك قيد المراجعة</b>الخطة: '+(S.pending.plan==='yearly'?'سنوي':'شهري')+' · '+ar(S.pending.amount)+' جنيه.<br>التحويل بيتراجع يدوي، فالتفعيل مش فوري. هيتفعّل أول ما يتأكد، وهتلاقي الإشعار هنا.</div><button class="mzb g" type="button" id="mzc" style="width:100%">تمام</button></div>';
    pw.innerHTML=h;wire();return;
  }
  if(step===1){
    h+='<p class="sub">اختار الباقة اللي تناسبك. الدفع بفودافون كاش والتحويل بيتراجع يدوي.</p>'
     +'<ul>'+PRO_LIST.map(function(x){return'<li>'+x+'</li>'}).join('')+'</ul>'+planCards(c);
    h+='<button class="mzb" type="button" id="mzgo" style="width:100%">كمّل للدفع بفودافون كاش</button></div>';
  }else{
    var p=c.plans[plan];
    h+='<p class="sub">الدفع بفودافون كاش. الخطوات بسيطة:</p>'
     +'<div class="mzn"><div class="a">حوّل على رقم فودافون كاش</div><div class="v" id="mzv">'+esc(c.pay_number)+'</div><div class="am">المبلغ بالظبط: <b>'+ar(p.price)+' جنيه</b> ('+(plan==='yearly'?'اشتراك سنوي':'اشتراك شهري')+')</div><button class="mzb g" type="button" id="mzcp">نسخ الرقم</button></div>'
     +'<ol><li>افتح تطبيق فودافون كاش وحوّل المبلغ للرقم فوق.</li><li>احتفظ برقم العملية اللي بيوصلك في الرسالة.</li><li>اكتب رقم محفظتك ورقم العملية هنا واضغط إرسال.</li></ol>'
     +'<label class="lb">رقم محفظتك اللي حوّلت منها</label><input type="tel" id="mzsn" inputmode="numeric" placeholder="01XXXXXXXXX" maxlength="14" autocomplete="tel">'
     +'<label class="lb">رقم العملية (Transaction ID)</label><input type="text" id="mzrf" placeholder="مثال: 123456789012" maxlength="40" autocomplete="off">'
     +'<div class="note">التحويل بيتراجع يدوي من المدير، فالتفعيل مش فوري ولازم تستنى. ممكن ياخد من دقايق لساعات. بعد التأكيد بيتفعّل اشتراكك لوحده ومش محتاج تعمل حاجة.</div>'
     +'<div class="er" id="mzer"></div>'
     +'<div class="rw"><button class="mzb g" type="button" id="mzbk">رجوع</button><button class="mzb" type="button" id="mzsend">أرسلت التحويل</button></div></div>';
  }
  pw.innerHTML=h;wire();
}
function wire(){
  var q=function(s){return pw.querySelector(s)};
  var x=q('.x');if(x)x.onclick=close;
  var c=q('#mzc');if(c)c.onclick=close;
  pw.querySelectorAll('.mzp label').forEach(function(l){l.onclick=function(e){e.preventDefault();plan=l.dataset.p;render()}});
  var go=q('#mzgo');if(go)go.onclick=function(){step=2;render()};
  var bk=q('#mzbk');if(bk)bk.onclick=function(){step=1;render()};
  var cp=q('#mzcp');if(cp)cp.onclick=function(){var t=S.config.pay_number;var d=function(){cp.textContent='اتنسخ ✓';setTimeout(function(){cp.textContent='نسخ الرقم'},1800)};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(d,function(){fb(t);d()});else{fb(t);d()}};
  var sd=q('#mzsend');if(sd)sd.onclick=function(){
    if(busy)return;var er=q('#mzer');er.textContent='';
    var sn=q('#mzsn').value.trim(),rf=q('#mzrf').value.trim();
    busy=true;sd.disabled=true;sd.textContent='بيتبعت…';
    api('/billing/request',{plan:plan,sender:sn,ref:rf}).then(function(){busy=false;return pull().then(function(){render()})}).catch(function(e){busy=false;sd.disabled=false;sd.textContent='أرسلت التحويل';er.textContent=e.message});
  };
}
function fb(t){try{var a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove()}catch(e){}}

window.mzBill={refresh:pull,state:function(){return S},blocked:blocked,wall:function(){drawFree()},paywall:open,
  hit402:function(err){pull().then(function(){if(err&&(err.code==='max_locked'||err.code==='pro_locked')){open()}else if(blocked()){drawFree()}else open()})}};
window.mzCanMax=canMax;
window.mzPaywall=open;
// One gate for every Max-only feature: allowed → true, else paywall + false.
window.mzCanPro=canPro;
// A gate only blocks what the plan does not include. Opening the plans screen itself is never gated:
// a Pro account needs it to upgrade to Max, and a Max account needs it to renew.
window.mzGate=function(need){if(need==='max'?canMax():canPro())return true;open();return false};
window.mzPlans=function(){step=1;open()};
document.addEventListener('visibilitychange',function(){if(!document.hidden)pull()});
setTimeout(function(){drawFree();pull()},900);
setTimeout(pull,4000);

/* Max-only: weekly personal chat summary. Built on this device from the last 7 days of chats, summarised by the Max model. */
(function(){
var API=(window.MODREK_API_BASE||'https://modrek-ai.shenoudaemadofficialpage.workers.dev');
function collect(){var cut=Date.now()-7*864e5,out=[],tot=0;
 for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(!k||k.indexOf('modrek_chats_v9_')!==0)continue;
  try{JSON.parse(localStorage.getItem(k)).forEach(function(c){if(!c||(c.ts||0)<cut)return;
   var u=(c.msgs||[]).filter(function(m){return m.role==='user'}).map(function(m){return String(m.content||'').replace(/\s+/g,' ').slice(0,220)}).slice(0,6);
   if(!u.length)return;var t='- '+(c.title||'محادثة')+': '+u.join(' | ');if(tot+t.length>12000)return;tot+=t.length;out.push(t)})}catch(e){}}
 return out}
function sheet(html){var o=document.getElementById('mzWk');if(o)o.remove();o=document.createElement('div');o.id='mzWk';
 o.style.cssText='position:fixed;inset:0;z-index:9996;background:rgba(5,4,12,.7);display:flex;align-items:flex-end;justify-content:center';
 o.innerHTML='<div style="width:min(560px,100%);max-height:80vh;overflow:auto;background:linear-gradient(180deg,#1b1530,#0f0b1d);border:1px solid rgba(217,184,102,.3);border-radius:22px 22px 0 0;padding:18px;direction:rtl;color:#ece7fb;line-height:1.9;font-size:15px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="color:#f1d98f;font-size:17px">ملخصك الأسبوعي <span style="font-size:11px;border:1px solid rgba(217,184,102,.5);border-radius:6px;padding:1px 6px">MAX</span></b><button id="mzWkX" style="background:none;border:0;color:#ece7fb;font-size:20px;cursor:pointer">✕</button></div><div id="mzWkB">'+html+'</div></div>';
 document.body.appendChild(o);o.onclick=function(e){if(e.target===o)o.remove()};o.querySelector('#mzWkX').onclick=function(){o.remove()}}
function run(){
 if(!window.mzGate||!mzGate('max'))return;
 var items=collect();
 if(!items.length){sheet('<p>مفيش محادثات في آخر ٧ أيام على الجهاز ده أستخلص منها ملخص.</p>');return}
 sheet('<p style="color:#a99fc8">بلخّص محادثاتك…</p>');
 var h={'Content-Type':'application/json'};try{h.Authorization='Bearer '+JSON.parse(localStorage.getItem('modrek_session')).token}catch(e){}
 fetch(API+'/v1/chat/completions',{method:'POST',headers:h,body:JSON.stringify({model:'claude-sonnet-5-5',maxfeat:'weekly',max_tokens:900,stream:false,system:'لخّص أسبوع المستخدم من عناوين وأسئلة محادثاته بالعامية المصرية، قصير: 3 محاور رئيسية، أهم ما اشتغل عليه، وسطر متابعة مقترح. استخدم بس اللي في النص ومتألفش.',messages:[{role:'user',content:'محادثاتي آخر ٧ أيام:\n'+items.join('\n')}]})})
 .then(function(r){return r.json().then(function(j){if(r.status===402){var o=document.getElementById('mzWk');if(o)o.remove();open();return}
  var t=(j.content||[]).map(function(x){return x.text||''}).join('').trim();if(!r.ok||!t)throw 0;
  document.getElementById('mzWkB').innerHTML=(window.md?md(t):t.replace(/\n/g,'<br>'))})})
 .catch(function(){var b=document.getElementById('mzWkB');if(b)b.innerHTML='<p>مقدرتش أعمل الملخص دلوقتي، جرّب تاني بعد شوية.</p>'})}
window.mzWeekly=run;
function mount(){var m=document.getElementById('featMenu');if(!m||document.getElementById('mzWkBtn'))return;
 var b=document.createElement('button');b.id='mzWkBtn';b.className='feat-popup-btn';b.innerHTML='ملخصي الأسبوعي <span style="font-size:10px;margin-inline-start:6px;color:#d9b866;border:1px solid rgba(217,184,102,.5);border-radius:5px;padding:0 5px">MAX</span>';
 b.onclick=function(){m.style.display='none';run()};m.appendChild(b)}
setInterval(mount,1500);
})();
})();
