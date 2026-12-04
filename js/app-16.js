
window.mzLimit=(function(){
var K='mz_limit_until',timer=0,bar=null;
function until(){try{return +localStorage.getItem(K)||0}catch(e){return 0}}
function nextReset(){var d=new Date();return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+1,0,0,5)}
function locked(){return until()>Date.now()}
function is(s,j){var m=j&&j.error&&(j.error.message||'')||'';return s===429&&!!(j&&j.error&&(j.error.type==='daily_limit_error'||/الحد اليومي|الاستخدام اليومي/.test(m)))}
function t(u){try{return new Date(u).toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit'})}catch(e){return '02:00'}}
function msg(){return 'الموديلات المجانية مشغولة دلوقتي. جرّب تاني بعد دقيقة (الحد اليومي لـ Cloudflare خلص وبيتجدد تقريباً '+t(nextReset())+' بتوقيتك)'}
var probing=false,PROBE='https://modrek-ai.shenoudaemadofficialpage.workers.dev/ai-status';
function probe(){if(probing)return;probing=true;clearInterval(timer);if(bar)bar.innerHTML='⏳ بنتأكد إن الحد اتجدد…';fetch(PROBE).then(function(r){return r.json().then(function(j){return{s:r.status,j:j}})}).then(function(x){probing=false;if(x.s===200)unlock();else if(is(x.s,x.j))stuck();else unlock()}).catch(function(){probing=false;unlock()})}
function stuck(){if(!bar){try{localStorage.setItem(K,String(Date.now()+3*60000))}catch(e){}lock();return}bar.innerHTML='⛔ <b>الحد اليومي لسه ما اتجددش</b> (الميعاد تقريبي وممكن يتأخر).<br><button id="mzRecheck" style="margin-top:8px;border:none;border-radius:999px;padding:6px 16px;font:inherit;cursor:pointer">تحقق دلوقتي</button>';var b=bar.querySelector('#mzRecheck');if(b)b.onclick=probe}
function pad(n){return(n<10?'0':'')+n}
function tick(){var u=until(),left=u-Date.now();if(left<=0){probe();return}var s=Math.floor(left/1000);var c=bar&&bar.querySelector('.cd');if(c)c.textContent=pad(Math.floor(s/3600))+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60)}
function lock(){var box=document.querySelector('.input-box'),f=document.getElementById('inputField');if(!box||!f)return;
if(!bar){bar=document.createElement('div');bar.id='mzLimitBar';box.parentNode.insertBefore(bar,box)}
bar.innerHTML='⛔ <b>مدرك مش قادر يرد دلوقتي:</b> حد Cloudflare المجاني خلص والموديلات المجانية الاحتياطية مشغولة أو خلصت كمان.<br>(الصور والصوت بيرجعوا مع تجديد الحد تقريباً الساعة 2 الفجر بتوقيتك.) هنعيد المحاولة تلقائياً بعد <span class="cd">--:--:--</span>.';
document.body.classList.add('mz-locked');box.classList.add('mz-locked');f.disabled=true;f.dataset.ph=f.dataset.ph||f.placeholder;f.placeholder='الشات مقفول لحد تجديد الحد اليومي';
var e=document.querySelector('#vm.on .end');if(e)e.click();
clearInterval(timer);tick();timer=setInterval(tick,1000)}
function unlock(){clearInterval(timer);try{localStorage.removeItem(K)}catch(e){}var box=document.querySelector('.input-box'),f=document.getElementById('inputField');
document.body.classList.remove('mz-locked');if(box)box.classList.remove('mz-locked');if(f){f.disabled=false;if(f.dataset.ph)f.placeholder=f.dataset.ph}if(bar){bar.remove();bar=null}}
function hit(){try{localStorage.setItem(K,String(Date.now()+90000))}catch(e){}lock()}
if(until()){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',probe);else probe()}
return{is:is,hit:hit,locked:locked,msg:msg}})();
