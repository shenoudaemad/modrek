/* Modrek billing UI: Max paywall, Vodafone Cash manual payment, free-reply counter and wall. */
(function(){
var B='https://modrek-ai.shenoudaemadofficialpage.workers.dev',S=null,plan='yearly',step=1,pw=null,busy=false,tmr=0;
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
#mzWall{display:none;margin:0 auto;max-width:760px;border:1px solid rgba(217,184,102,.35);border-radius:20px;background:linear-gradient(160deg,rgba(124,92,219,.16),rgba(217,184,102,.08));padding:16px 18px;text-align:center;direction:rtl;color:#ece7fb}\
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
.mzp .bd{position:absolute;top:-9px;inset-inline-start:14px;background:linear-gradient(135deg,#d9b866,#b79cff);color:#150f06;font-size:11px;font-weight:700;border-radius:999px;padding:2px 10px}\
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
function blocked(){return !!(S&&!S.max&&S.free&&S.free.remaining===0)}
function dateAr(ms){try{return new Date(ms).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'})}catch(e){return ''}}
function area(){return document.querySelector('.input-area')}

function drawFree(){
  var a=area();if(!a)return;
  var f=document.getElementById('mzFree');
  if(!f){f=document.createElement('div');f.id='mzFree';f.onclick=function(){open()};a.insertBefore(f,a.firstChild)}
  var w=document.getElementById('mzWall');
  if(!w){w=document.createElement('div');w.id='mzWall';a.appendChild(w)}
  if(!S||S.max){f.className='';a.classList.remove('mz-walled');document.body.classList.remove('mz-walled');return}
  var r=S.free.remaining,l=S.free.limit;
  if(r===0){
    a.classList.add('mz-walled');f.className='';document.body.classList.add('mz-walled');
    w.innerHTML='<p>خلصت ردودك المجانية النهاردة ('+ar(l)+' من '+ar(l)+')</p><small>بتتجدد الساعة 12 بالليل بتوقيت القاهرة. اشترك في Modrek Max وكمّل من غير حد.</small><button class="mzb" type="button">اشترك وكمّل</button>';
    w.querySelector('button').onclick=function(){open()};
  }else{
    a.classList.remove('mz-walled');document.body.classList.remove('mz-walled');
    f.className='on';
    f.innerHTML='باقي <b>'+ar(r)+'</b> من '+ar(l)+' ردود مجانية النهاردة · <u>اشترك</u>';
  }
}
function pull(){
  if(!tok())return Promise.resolve();
  return api('/billing/status').then(function(s){
    S=s;window.mzSyncMax&&window.mzSyncMax();drawFree();
    if(s.approved){toast('اتفعّل اشتراك Max عندك 🎉');api('/billing/ack',{}).catch(function(){})}
    if(s.expired&&!sessionStorage.getItem('mz_exp_seen')){sessionStorage.setItem('mz_exp_seen','1');toast('اشتراك Max خلص. رجعت للباقة المجانية.')}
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
var LIST=['ردود بلا حد يوميًا، مش 5 بس','ذكاء Max: تفكير أعمق وردود مفصّلة','توليد الصور بأعلى جودة','مساعد الكود للمهام الطويلة متعددة الخطوات','القراءة بصوت عالي والوضع الصوتي','أولوية في الطابور، من غير انتظار','ذاكرة محادثة أطول','تحليل الملفات والصور والإجابة منها بالعربي'];
function planCards(c){
  var m=c.plans.monthly,y=c.plans.yearly,perM=Math.round(y.price/12),save=m.price*12-y.price;
  return '<div class="mzp">'
   +'<label class="'+(plan==='yearly'?'on':'')+'" data-p="yearly"><span class="bd">الأوفر</span><input type="radio" name="mzplan" '+(plan==='yearly'?'checked':'')+'><span class="n"><b>سنوي</b><small>≈ '+ar(perM)+' جنيه في الشهر · وفّر '+ar(save)+' جنيه</small></span><span class="pr">'+ar(y.price)+' ج</span></label>'
   +'<label class="'+(plan==='monthly'?'on':'')+'" data-p="monthly"><input type="radio" name="mzplan" '+(plan==='monthly'?'checked':'')+'><span class="n"><b>شهري</b><small>تجدّده بنفسك كل شهر</small></span><span class="pr">'+ar(m.price)+' ج</span></label></div>';
}
function render(){
  if(!pw)return;
  var c=(S&&S.config)||null;
  var h='<div class="sh"><div class="hd"><h2>Modrek Max</h2><button class="x" type="button" aria-label="إغلاق">×</button></div>';
  if(!S||!c){h+='<p class="sub">جاري التحميل…</p></div>';pw.innerHTML=h;wire();return}
  if(S.admin){h+='<div class="st ok"><b>حساب مدير</b>Max شغال عندك دايمًا، من غير اشتراك.</div></div>';pw.innerHTML=h;wire();return}
  if(S.subscribed){
    h+='<div class="st ok"><b>اشتراكك شغال ✓</b>الباقة: '+(S.plan==='yearly'?'سنوي':'شهري')+' · لحد '+dateAr(S.expires_at)+'</div>';
    h+='<p class="sub">لو عايز تجدد، ابعت تحويل جديد قبل ما يخلص ويتضاف على المدة الحالية.</p>';
  }
  if(S.rejected){h+='<div class="st no"><b>الطلب اترفض</b>'+(S.rejected.note?esc(S.rejected.note):'مقدرناش نتأكد من التحويل.')+' راجع الرقم ورقم العملية وابعت تاني.</div>'}
  if(S.expired&&!S.subscribed){h+='<div class="st no"><b>اشتراكك خلص</b>رجعت للباقة المجانية. جدّد عشان Max يرجع يشتغل.</div>'}
  if(S.pending){
    h+='<div class="st p"><b>طلبك قيد المراجعة</b>الخطة: '+(S.pending.plan==='yearly'?'سنوي':'شهري')+' · '+ar(S.pending.amount)+' جنيه.<br>التحويل بيتراجع يدوي، فالتفعيل مش فوري. هيتفعّل أول ما يتأكد، وهتلاقي الإشعار هنا.</div><button class="mzb g" type="button" id="mzc" style="width:100%">تمام</button></div>';
    pw.innerHTML=h;wire();return;
  }
  if(step===1){
    h+='<p class="sub">افتح كل مميزات Max. اختار الخطة اللي تناسبك:</p><ul>'+LIST.map(function(x){return'<li>'+x+'</li>'}).join('')+'</ul>'+planCards(c);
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
  hit402:function(err){pull().then(function(){if(err&&err.code==='max_locked'){open()}else if(blocked()){drawFree()}else open()})}};
window.mzCanMax=canMax;
window.mzPaywall=open;
document.addEventListener('visibilitychange',function(){if(!document.hidden)pull()});
setTimeout(function(){drawFree();pull()},900);
setTimeout(pull,4000);
})();
