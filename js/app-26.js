
(function(){
var SR=window.SpeechRecognition||window.webkitSpeechRecognition,TS=window.speechSynthesis,chat=document.getElementById('chatArea'),field=document.getElementById('inputField');
var I=function(d){return'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'};
var vm=document.createElement('div');vm.id='vm';
vm.innerHTML='<div class="vm-orb"></div><div class="vm-st"></div><div class="vm-tx"></div><div class="vm-row"><input class="vm-in" placeholder="أو اكتب رسالتك هنا" autocomplete="off"><button class="vm-go" title="إرسال">↑</button></div><div class="vm-bar"><button class="mu" title="كتم الميكروفون">'+I('<path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4"/>')+'</button><button class="end" title="إنهاء">'+I('<path d="M18 6L6 18M6 6l12 12"/>')+'</button></div>';
document.body.appendChild(vm);
var orb=vm.querySelector('.vm-orb'),st=vm.querySelector('.vm-st'),tx=vm.querySelector('.vm-tx'),mu=vm.querySelector('.mu'),inp=vm.querySelector('.vm-in');
var STT='https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/transcribe',ms=null,ac=null,an=null,mr=null,lvT=0,canRec=false,aecOn=false,loud=0,floor=0.012,sttFail=0,wl=null,gen=0;
function authJson(){var h={'Content-Type':'application/json'};try{var t=JSON.parse(localStorage.getItem('modrek_session')||'{}').token;if(t)h.Authorization='Bearer '+t}catch(e){}return h}
var on=false,state='',rec=null,muted=false,canMic=false,last='',spoken=0,pending=0,n0=0,timer=0,warned=0,L='ar-EG',idleN=0,voices=[];
var LB={listen:'بسمعك…',hear:'بفهم كلامك…',think:'بفكّر…',speak:'بتكلّم… (اضغط الكرة للمقاطعة)',mute:'الميكروفون مكتوم',idle:'اكتب رسالتك وهسمّعك الرد',err:'تعذّر تشغيل الميكروفون',wait:'اضغط الكرة عشان أسمعك تاني'};
function set(s){state=s;vm.dataset.s=s;st.textContent=LB[s]||''}
function msg(s,e){tx.textContent=s;tx.classList.toggle('err',!!e)}
function fail(s){canMic=false;set('err');msg(s,1)}
function frame(){try{return window.top!==window.self}catch(e){return true}}
function why(){var p=location.protocol;return(p==='content:'||p==='file:')?' — الملف مفتوح مباشرة من الجهاز ('+p+') والمتصفح بيمنع الميكروفون كده. ارفعه على موقع https (زي Netlify Drop أو GitHub Pages) وافتحه من الرابط':frame()?' (الصفحة داخل إطار محمي — افتح الملف في Chrome مباشرة)':' — اسمح بالميكروفون من أيقونة القفل بجانب العنوان'}
function stopRec(){gen++;if(mr){try{mr.onstop=null;if(mr.state!=='inactive')mr.stop()}catch(e){}mr=null}if(rec){rec.onend=null;rec.onresult=null;try{rec.abort()}catch(e){}rec=null}}
function stopTTS(){pending=0;if(window.mzTTS)try{mzTTS.stop()}catch(e){}if(TS){try{TS.cancel()}catch(e){}}}
function loadVoices(){if(TS)voices=TS.getVoices()||[]}
if(TS){loadVoices();if(TS.addEventListener)TS.addEventListener('voiceschanged',loadVoices);else TS.onvoiceschanged=loadVoices}
function pick(ar){if(ar){var sc=function(v){var l=v.lang.replace('_','-'),n=v.name||'',x=0;if(/^ar-EG/i.test(l))x+=50;else if(/^ar/i.test(l))x+=20;if(/natural|neural|online/i.test(n))x+=30;if(/shakir|salma|hoda|google/i.test(n))x+=10;if(v.localService===false)x+=5;return x},m=voices.filter(function(v){return v.lang.slice(0,2)==='ar'});if(m.length){m.sort(function(a,b){return sc(b)-sc(a)});return m[0]}return null}var p=ar?['ar-EG','ar-SA','ar']:['en-US','en'],m=voices.filter(function(v){return v.lang.slice(0,2)===(ar?'ar':'en')});if(!m.length)return null;for(var i=0;i<p.length;i++){var h=m.filter(function(v){return v.lang.replace('_','-').indexOf(p[i])===0})[0];if(h)return h}return m[0]}
function listen(){if(!on||!canMic)return;if(isTyping){setTimeout(listen,400);return}clearInterval(timer);stopTTS();stopRec();if(muted){set('mute');return}set('listen');msg('');last='';
if(canRec&&sttFail<2)return listenW();if(SR)return listenSR();fail('التعرف على الصوت مش متاح هنا. تقدر تكتب في الخانة تحت وهسمّعك الرد.')}
function rms(){if(!an)return 0;var b=new Uint8Array(an.fftSize);an.getByteTimeDomainData(b);var s=0;for(var i=0;i<b.length;i++){var v=(b[i]-128)/128;s+=v*v}return Math.sqrt(s/b.length)}
function lvLoop(){clearInterval(lvT);lvT=setInterval(function(){if(!on||!an)return;var l=rms();
if(state==='listen'||state==='hear'||state==='mute')vm.style.setProperty('--lv',(1+Math.min(l*5,.45)).toFixed(3));else vm.style.setProperty('--lv',1);
if(state==='speak'&&aecOn&&!muted){if(l>Math.max(floor*4,.07)){if(++loud>=8){loud=0;bargeIn()}}else loud=Math.max(0,loud-1)}else loud=0},50)}
function bargeIn(){if(isTyping&&currentAbortController)currentAbortController.abort();clearInterval(timer);stopTTS();setTimeout(listen,60)}
function b64of(blob){return new Promise(function(res,rej){var f=new FileReader();f.onload=function(){res(String(f.result).split(',')[1]||'')};f.onerror=rej;f.readAsDataURL(blob)})}
function listenW(){var my=++gen,mt='',mimes=['audio/webm;codecs=opus','audio/mp4','audio/webm'];for(var i=0;i<mimes.length;i++){if(window.MediaRecorder&&MediaRecorder.isTypeSupported(mimes[i])){mt=mimes[i];break}}
var chunks=[],t0=Date.now(),voiced=0,started=0,lastV=0,fl=[],thr=0.03,done=false;
try{mr=new MediaRecorder(ms,mt?{mimeType:mt}:undefined)}catch(e){canRec=false;sttFail=9;return listen()}
var r=mr;r.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data)};
r.onstop=function(){clearInterval(chk);if(my!==gen||!on)return;mr=null;if(!started||voiced<4){if(++idleN>=5){set('wait');msg('');return}return listen()}
idleN=0;set('hear');var blob=new Blob(chunks,{type:r.mimeType||mt||'audio/webm'});
b64of(blob).then(function(b){return fetch(STT,{method:'POST',headers:authJson(),body:JSON.stringify({audio:b,lang:'ar'})})}).then(function(x){return x.json().then(function(j){if(!x.ok&&window.mzLimit&&mzLimit.is(x.status,j)){mzLimit.hit();throw new Error('limit')}if(!x.ok)throw new Error((j.error&&j.error.message)||'stt');return j})}).then(function(j){if(my!==gen||!on)return;sttFail=0;var t=(j.text||'').trim();if(t.length<2){msg('');return listen()}msg(t);send(t)}).catch(function(e){if(my!==gen||!on)return;sttFail+=(/الاستخدام اليومي/.test(e&&e.message||'')?9:1);if(sttFail>=2&&SR){showToast('⚠️ التعرف المتقدم مش متاح دلوقتي، هستخدم تعرف المتصفح');return listen()}msg('ما فهمتش، قول تاني',1);setTimeout(listen,900)})};
var chk=setInterval(function(){if(my!==gen||!on||!mr){clearInterval(chk);return}var l=rms(),now=Date.now(),age=now-t0;
if(age<450){fl.push(l);if(fl.length>=8){fl.sort();floor=Math.max(.006,fl[Math.floor(fl.length/2)]);thr=Math.max(.028,floor*3.2)}return}
if(l>thr){voiced++;lastV=now;if(!started){started=now}}
var silent=started&&now-lastV>1100,tooLong=started&&now-started>28000,nothing=!started&&age>14000;
if((silent||tooLong||nothing)&&!done){done=true;clearInterval(chk);try{r.stop()}catch(e){}}},50);
try{r.start(250)}catch(e){clearInterval(chk);canRec=false;listen()}}
function listenSR(){if(!SR)return;
var t0=Date.now(),r=rec=new SR();r.lang=L;r.interimResults=true;r.continuous=false;
r.onresult=function(e){last=[].map.call(e.results,function(x){return x[0].transcript}).join(' ');msg(last)};
r.onerror=function(e){if(e.error==='language-not-supported'&&L==='ar-EG'){L='ar-SA';return}
var m={'not-allowed':'التعرف على الصوت ممنوع'+why(),'service-not-allowed':'خدمة التعرف على الصوت غير متاحة في هذا المتصفح','audio-capture':'ما لقيتش ميكروفون شغال','network':'التعرف على الصوت محتاج إنترنت (ومش شغال في Brave)','language-not-supported':'اللغة العربية غير مدعومة في التعرف على الصوت'}[e.error];if(m)fail(m+'. تقدر تكتب في الخانة تحت وهسمّعك الرد.')};
r.onend=function(){if(!on||rec!==r||state!=='listen')return;if(last.trim()){idleN=0;send(last.trim());return}
if(++idleN>=6){set('wait');msg('');return}setTimeout(listen,Date.now()-t0<1200?700:50)};
try{r.start()}catch(e){setTimeout(listen,500)}}
function send(t){if(isTyping)return;set('think');spoken=0;pending=0;idleN=0;n0=chat.querySelectorAll('.msg-bubble-ai').length;field.value=t;sendMessage();clearInterval(timer);timer=setInterval(poll,200)}
function clean(b){var c=b.cloneNode(true);c.querySelectorAll('.code-block,table,pre,.gpt-cursor,.gpt-img,.gpt-svg').forEach(function(x){x.remove()});c.querySelectorAll('br').forEach(function(x){x.replaceWith(' ')});
var bl=[].slice.call(c.querySelectorAll('p,li,h1,h2,h3,h4,blockquote')).filter(function(x){return!x.querySelector('p,li,blockquote')});
var ps=(bl.length?bl:[c]).map(function(x){return x.textContent.replace(/https?:\/\/\S+/g,'').replace(/[*#`_>|~]/g,'').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu,'').replace(/\s+/g,' ').trim()}).filter(Boolean);
return ps.map(function(p,i){return i<ps.length-1&&!/[.!?؟…:]$/.test(p)?p+'.':p}).join(' ')}
function cutAt(r){var m,k=0,re=/[.!?؟…](?=\s)/g;while((m=re.exec(r)))k=m.index+1;return k}
function chunks(s){var o=[];while(s.length>160){var c=s.slice(0,160),k=Math.max(c.lastIndexOf('. '),c.lastIndexOf('، '),c.lastIndexOf('؟'),c.lastIndexOf(', '),c.lastIndexOf(' '));if(k<40)k=159;o.push(s.slice(0,k+1).trim());s=s.slice(k+1)}if(s.trim())o.push(s.trim());return o}
function sayLegacy(c,v,done){if(!TS||!window.SpeechSynthesisUtterance){done();return}
var u=new SpeechSynthesisUtterance(c);if(v){u.voice=v;u.lang=v.lang}else u.lang=/[\u0600-\u06FF]/.test(c)?'ar-EG':'en-US';
u.onend=u.onerror=done;try{TS.resume()}catch(e){}TS.speak(u)}
function say(s){if(!/[\p{L}\p{N}]/u.test(s))return;msg(s);set('speak');
var ar=/[\u0600-\u06FF]/.test(s);loadVoices();var v=pick(ar);
if(!window.mzTTS){if(!TS||!window.SpeechSynthesisUtterance)return;
if(!v&&ar&&voices.length&&!warned){warned=1;showToast('⚠️ مفيش صوت عربي مثبّت على جهازك — هتشوف الرد مكتوب')}}
chunks(s).forEach(function(c){pending++;var fin=0,w=setTimeout(d,Math.max(8000,c.length*300));
function d(){if(!fin){fin=1;clearTimeout(w);pending=Math.max(0,pending-1)}}
if(window.mzTTS){mzTTS.speak(c,ar,d,function(done2){sayLegacy(c,v,done2)})}else sayLegacy(c,v,d)})}
function poll(){if(!on||state==='listen'||state==='mute')return;var bs=chat.querySelectorAll('.msg-bubble-ai');
if(bs.length<=n0){if(!isTyping){clearInterval(timer);canMic?listen():set('idle')}return}
var t=clean(bs[bs.length-1]),done=!isTyping;
if(done&&t.charAt(0)==='⚠'){clearInterval(timer);msg(t,1);if(canMic)setTimeout(listen,2800);else set('idle');return}
var rest=t.slice(spoken),cut=done?rest.length:cutAt(rest);
if(cut>0){var seg=rest.slice(0,cut).trim();spoken+=cut;if(seg)say(seg)}
if(done&&pending===0&&spoken>=t.length){clearInterval(timer);setTimeout(function(){if(on&&(state==='speak'||state==='think')){if(canMic)listen();else set('idle')}},350)}}
function open(){if(window.mzGate&&!mzGate('max'))return
if(!getApiKey()){return}
on=true;window.__mvoice=1;muted=false;canMic=false;idleN=0;mu.classList.remove('off');vm.classList.add('on');loadVoices();msg('');set('idle');
var hint=' تقدر تكتب في الخانة تحت وهسمّعك الرد.';
try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(function(l){wl=l}).catch(function(){})}catch(e){}
if(window.MediaRecorder&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}}).then(function(s){if(!on){s.getTracks().forEach(function(x){x.stop()});return}ms=s;try{var st0=s.getAudioTracks()[0].getSettings();aecOn=st0.echoCancellation===true}catch(e){aecOn=false}
try{var AC=window.AudioContext||window.webkitAudioContext;ac=new AC();an=ac.createAnalyser();an.fftSize=1024;ac.createMediaStreamSource(s).connect(an);if(ac.state==='suspended')ac.resume()}catch(e){an=null}
if(an){canRec=true;sttFail=0;lvLoop()}canMic=true;listen()}).catch(function(e){openFallback(hint)});return}
openFallback(hint);return
function openFallback(hint){if(!SR){fail('المتصفح ده مش بيدعم التعرف على الصوت — افتح الموقع في Chrome أو Edge.'+hint);return}
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){canMic=true;listen();return}
navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){s.getTracks().forEach(function(x){x.stop()});if(!on)return;canMic=true;listen()}).catch(function(e){
if(e.name==='NotAllowedError'||e.name==='SecurityError'){if(!on)return;canMic=true;listen();return}
var m={NotAllowedError:'الميكروفون ممنوع'+why(),NotFoundError:'ما لقيتش ميكروفون في الجهاز',NotReadableError:'الميكروفون مستخدم من تطبيق تاني'}[e.name]||('تعذّر فتح الميكروفون ('+e.name+')');fail(m+'.'+hint)})}}
function close(){on=false;window.__mvoice=0;canMic=false;clearInterval(timer);clearInterval(lvT);stopRec();stopTTS();if(ms){ms.getTracks().forEach(function(x){x.stop()});ms=null}if(ac){try{ac.close()}catch(e){}ac=null;an=null}canRec=false;if(wl){try{wl.release()}catch(e){}wl=null}vm.style.setProperty('--lv',1);if(isTyping&&currentAbortController)currentAbortController.abort();vm.classList.remove('on');state=''}
function typed(){var v=inp.value.trim();if(!v||isTyping)return;inp.value='';stopRec();stopTTS();send(v)}
inp.onkeydown=function(e){if(e.key==='Enter'&&!e.isComposing){e.preventDefault();typed()}};vm.querySelector('.vm-go').onclick=typed;
orb.onclick=function(){if(state==='wait'){idleN=0;listen();return}
if(state==='speak'||state==='think'){if(isTyping&&currentAbortController)currentAbortController.abort();clearInterval(timer);stopTTS();canMic?setTimeout(listen,200):set('idle')}};
mu.onclick=function(){if(!canMic)return;muted=!muted;mu.classList.toggle('off',muted);if(muted){stopRec();if(state==='listen')set('mute')}else if(state==='mute'){idleN=0;listen()}};
vm.querySelector('.end').onclick=close;
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&on){e.stopImmediatePropagation();close()}},true);
var v=document.querySelector('.gpt-voice');if(v)v.addEventListener('click',function(e){e.stopImmediatePropagation();e.preventDefault();open()},true);
window.openVoiceChat=open;
})();
