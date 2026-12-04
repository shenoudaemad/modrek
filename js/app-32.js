
(function(){
var RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
function max(){return document.documentElement.hasAttribute('data-max')}
document.addEventListener('click',function(e){
if(!max()||RM)return;
var s=e.target.closest('.send-btn');
if(s){s.classList.remove('mz-go');void s.offsetWidth;s.classList.add('mz-go');var r=document.createElement('span');r.className='mz-ring';s.appendChild(r);setTimeout(function(){r.remove();s.classList.remove('mz-go')},650);return}
var b=e.target.closest('.msg-act-btn');if(!b)return;
var oc=(b.getAttribute('onclick')||'')+(b.title||'');
var tip=null,cls=null;
if(/copy|نسخ/i.test(oc)){tip='تم النسخ';cls='mz-pop'}
else if(/regen|إعادة|اعادة/i.test(oc)){tip='بعيد الصياغة…';cls='mz-spin'}
else if(/fb\(this,1\)/.test(oc)){tip='شكراً!';cls='mz-pop';b.classList.add('mz-on')}
else if(/fb\(this,-1\)/.test(oc)){tip='هتحسّن';cls='mz-pop'}
if(cls){b.classList.remove('mz-pop','mz-spin');void b.offsetWidth;b.classList.add(cls);setTimeout(function(){b.classList.remove(cls)},700)}
if(tip){var t=document.createElement('span');t.className='mz-tip';t.textContent=tip;b.appendChild(t);setTimeout(function(){t.remove()},1150)}
},true);
/* live status while thinking */
var SETS={mail:['بفتح بريدك…','بقرا آخر الرسائل…','بجهّز الرد…'],cal:['بفتح تقويمك…','بشوف المواعيد…','بظبّط الجدول…'],git:['بفتح GitHub…','بقرا المستودع…','بجمّع النتيجة…'],file:['بدوّر في ملفاتك…','بفتح الملف…','بلخّص المحتوى…'],gen:['بفكّر في طلبك…','بجمّع الأفكار…','بصيغ الرد…']};
function pick(t){t=t||'';if(/(ايميل|إيميل|بريد|gmail|رسائل|رسالة|mail)/i.test(t))return SETS.mail;if(/(تقويم|موعد|اجتماع|calendar)/i.test(t))return SETS.cal;if(/(github|جيت|repo|مستودع)/i.test(t))return SETS.git;if(/(ملف|drive|درايف)/i.test(t))return SETS.file;return SETS.gen}
var idx=0,last='';
setInterval(function(){
if(!max())return;
var gs=document.querySelectorAll('.msg-group');if(!gs.length)return;
document.querySelectorAll('.mz-status').forEach(function(x){var g=x.closest('.msg-group');var bb=g&&g.querySelector('.msg-bubble-ai');if(!bb||!bb.querySelector('.gpt-cursor')||bb.textContent.replace(/\s+/g,'').length>40)x.remove()});
var g=gs[gs.length-1],bub=g.querySelector('.msg-bubble-ai');
if(!bub||!bub.querySelector('.gpt-cursor')||bub.textContent.replace(/\s+/g,'').length>40)return;
var ut='';for(var i=gs.length-2;i>=0;i--){var u=gs[i].querySelector('.msg-bubble-user');if(u){ut=u.textContent;break}}
var set=pick(ut),st=g.querySelector('.mz-status');
if(!st){st=document.createElement('div');st.className='mz-status';st.innerHTML='<i></i><i></i><i></i><b></b>';bub.parentNode.insertBefore(st,bub.nextSibling);idx=0}
else idx++;
var b=st.querySelector('b'),n=b.cloneNode(false);n.textContent=set[idx%set.length];st.replaceChild(n,b);
},1800);
})();
