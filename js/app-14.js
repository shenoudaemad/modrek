
(function(){
var chat=document.getElementById('chatArea'),field=document.getElementById('inputField');
if(!chat||!field)return;
function busy(){return typeof isTyping!=='undefined'&&isTyping}
function toast(t){if(typeof showToast==='function')showToast(t)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function codeOf(b){var c=b.cloneNode(true);[].forEach.call(c.querySelectorAll('.code-lang,.mz-cbar'),function(x){x.remove()});return c.textContent}
function ask(t){if(busy()){toast('استنى لما الرد الحالي يخلص');return}field.value=t;if(typeof autoResize==='function')autoResize(field);field.dispatchEvent(new Event('input'));if(typeof sendMessage==='function')sendMessage()}
function fence(l,c){return '```'+l+'\n'+c+'\n```'}
var EXT={javascript:'js',js:'js',typescript:'ts',ts:'ts',python:'py',py:'py',html:'html',css:'css',json:'json',java:'java',c:'c',cpp:'cpp',csharp:'cs',php:'php',sql:'sql',bash:'sh',sh:'sh',go:'go',rust:'rs',yaml:'yml',md:'md',jsx:'jsx',tsx:'tsx'};
/* ---- JavaScript runner (sandboxed iframe) ---- */
function jsDoc(code){var p=JSON.stringify(code).replace(/</g,'\\u003c');
return '<script>(function(){function s(t,m){parent.postMessage({t:t,m:m},"*")}function f(a){return a.map(function(x){try{return typeof x==="string"?x:(x instanceof Error?(x.stack||String(x)):JSON.stringify(x,null,2))}catch(e){return String(x)}}).join(" ")}["log","info","debug"].forEach(function(k){console[k]=function(){s("out",f([].slice.call(arguments)))}});["warn","error"].forEach(function(k){console[k]=function(){s("err",f([].slice.call(arguments)))}});onerror=function(m){s("error",String(m));return true};var AF=Object.getPrototypeOf(async function(){}).constructor;try{AF('+p+')().then(function(r){if(r!==undefined)s("out",f([r]));s("done")},function(e){s("error",String(e&&e.stack||e));s("done")})}catch(e){s("error",String(e));s("done")}})()<\/script>'}
function runJS(code,cb){var f=document.createElement('iframe'),fin=false,to;f.sandbox='allow-scripts';f.style.display='none';
function end(){if(fin)return;fin=true;clearTimeout(to);removeEventListener('message',h);setTimeout(function(){f.remove()},50);cb({t:'done'})}
function h(e){if(e.source!==f.contentWindow)return;var d=e.data||{};if(d.t==='done')end();else cb(d)}
addEventListener('message',h);to=setTimeout(function(){cb({t:'error',m:'انتهت المهلة (15 ثانية)'});end()},15000);f.srcdoc=jsDoc(code);document.body.appendChild(f)}
/* ---- Python runner (Pyodide in a worker) ---- */
var pw=null,pcb=null,pto=0;
var PYW="importScripts('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');var py;onmessage=async function(e){var code=e.data.code;try{if(!py){postMessage({t:'status',m:'جاري تحميل Python (أول مرة فقط)…'});py=await loadPyodide()}py.setStdout({batched:function(s){postMessage({t:'out',m:s})}});py.setStderr({batched:function(s){postMessage({t:'err',m:s})}});await py.loadPackagesFromImports(code);var r=await py.runPythonAsync(code);if(r!==undefined&&r!==null)postMessage({t:'out',m:String(r)})}catch(x){postMessage({t:'error',m:String(x&&x.message||x)})}postMessage({t:'done'})};";
function pyEnd(){clearTimeout(pto);pcb=null}
function runPy(code,cb){try{if(!pw){pw=new Worker(URL.createObjectURL(new Blob([PYW],{type:'text/javascript'})));
pw.onmessage=function(e){if(!pcb)return;var d=e.data,c=pcb;if(d.t==='done'){pyEnd();c({t:'done'})}else c(d)};
pw.onerror=function(){var c=pcb;pyEnd();try{pw.terminate()}catch(x){}pw=null;if(c){c({t:'error',m:'تعذّر تحميل Python — يلزم اتصال بالإنترنت'});c({t:'done'})}}}}
catch(x){cb({t:'error',m:'تعذّر تشغيل Python في هذا المتصفح'});cb({t:'done'});return}
if(pcb){cb({t:'error',m:'هناك تشغيل Python جارٍ بالفعل'});cb({t:'done'});return}
pcb=cb;pto=setTimeout(function(){var c=pcb;pyEnd();try{pw.terminate()}catch(x){}pw=null;if(c){c({t:'error',m:'انتهت المهلة (90 ثانية)'});c({t:'done'})}},90000);pw.postMessage({code:code})}
/* ---- output panel ---- */
function panel(b,lang,code){var o=b.nextElementSibling;if(!o||!o.classList.contains('mz-out')){o=el('div','mz-out');b.insertAdjacentElement('afterend',o)}
o.innerHTML='';var h=el('div','mz-oh'),st=el('b',null,'جاري التشغيل…'),cl=el('button',null,'×'),pre=el('pre','mz-ob');cl.type='button';cl.onclick=function(){o.remove()};h.appendChild(st);h.appendChild(cl);o.appendChild(h);o.appendChild(pre);
var t0=Date.now(),errs=[],n=0;
function line(c,m){var s=el('span',c,m+(/\n$/.test(m)?'':'\n'));pre.appendChild(s);pre.scrollTop=pre.scrollHeight}
function on(d){if(d.t==='out'){n++;line('',d.m)}else if(d.t==='err'){n++;line('e',d.m);errs.push(d.m)}else if(d.t==='error'){n++;line('e',d.m);errs.push(d.m)}else if(d.t==='status'){st.textContent=d.m}
else if(d.t==='done'){var sec=((Date.now()-t0)/1000).toFixed(1);if(!n)line('s','(لا توجد مخرجات)');st.textContent=(errs.length?'انتهى بأخطاء':'اكتمل')+' • '+sec+' ث';
if(errs.length){var fx=el('button',null,'أصلح الخطأ');fx.type='button';fx.onclick=function(){ask('هذا الكود أعطى خطأً عند التشغيل. أصلحه وأعطني النسخة الكاملة المصححة مع شرح مختصر لسبب الخطأ:\n\n'+fence(lang,code)+'\n\nالخطأ:\n'+fence('',errs.join('\n').slice(0,3000)))};h.insertBefore(fx,cl)}}}
if(/^html$/.test(lang)){var fr=document.createElement('iframe');fr.setAttribute('sandbox','allow-scripts allow-forms');fr.style.cssText='width:100%;height:320px;border:1px solid var(--border);border-radius:10px;background:#fff;margin-top:8px';fr.srcdoc=code;o.appendChild(fr);st.textContent='معاينة مباشرة';return}
if(/^(py|python)$/.test(lang))runPy(code,on);else runJS(code,on)}
/* ---- ZIP (store only) ---- */
var CT=(function(){var t=[],c,i,k;for(i=0;i<256;i++){c=i;for(k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
function crc(d){var c=0xFFFFFFFF;for(var i=0;i<d.length;i++)c=CT[(c^d[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){var en=new TextEncoder(),parts=[],cd=[],off=0,csz=0;files.forEach(function(f){var n=en.encode(f.n),d=en.encode(f.t),c=crc(d),h=new DataView(new ArrayBuffer(30));
h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,n.length,true);parts.push(h.buffer,n,d);
var g=new DataView(new ArrayBuffer(46));g.setUint32(0,0x02014b50,true);g.setUint16(4,20,true);g.setUint16(6,20,true);g.setUint16(8,0x0800,true);g.setUint16(14,0x21,true);g.setUint32(16,c,true);g.setUint32(20,d.length,true);g.setUint32(24,d.length,true);g.setUint16(28,n.length,true);g.setUint32(42,off,true);cd.push(g.buffer,n);off+=30+n.length+d.length;csz+=46+n.length});
var e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,csz,true);e.setUint32(16,off,true);return new Blob(parts.concat(cd,[e.buffer]),{type:'application/zip'})}
function langOf(b){var h=b.querySelector('.code-lang');return(h&&h.firstChild?h.firstChild.textContent:'').trim().toLowerCase()}
function projectZip(blocks){var used={},files=blocks.map(function(b,i){var l=langOf(b),code=codeOf(b),p=b.previousElementSibling,m=p&&(p.textContent.match(/[\w\-.\/]+\.[A-Za-z0-9]{1,6}(?![\w])/g)||[]).pop();
if(!m){var q=code.split('\n')[0].match(/^\s*(?:\/\/|#|<!--|\/\*|--)\s*(?:file(?:name)?\s*:?\s*)?([\w\-.\/]+\.[A-Za-z0-9]{1,6})/i);m=q&&q[1]}
if(!m)m='file'+(i+1)+'.'+(EXT[l]||'txt');m=m.replace(/^[\/.]+/,'').replace(/\.\.+/g,'.');if(used[m])m=(i+1)+'_'+m;used[m]=1;return{n:m,t:code}});
var a=document.createElement('a');a.href=URL.createObjectURL(zip(files));a.download='modrek-project.zip';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},800);toast('تم تنزيل '+files.length+' ملفات')}
/* ---- actions menu ---- */
var AM=el('div','mz-am'),ACT=[['اشرح الكود','اشرح لي هذا الكود بالتفصيل سطراً بسطر:'],['راجع الكود','راجع هذا الكود كمراجع كود محترف: الأخطاء المحتملة والأمان والأداء وقابلية الصيانة، مع اقتراحات محددة:'],['اكتب اختبارات','اكتب اختبارات وحدة شاملة لهذا الكود تغطي الحالات العادية والحدية:'],['حسّن / Refactor','أعد هيكلة هذا الكود لتحسين الجودة والأداء دون تغيير سلوكه، واشرح التغييرات:'],['أضف توثيقاً','أضف توثيقاً وتعليقات واضحة لهذا الكود (docstrings / JSDoc):']],cur=null;
document.body.appendChild(AM);
ACT.forEach(function(a){var b=el('button',null,a[0]);b.type='button';b.onclick=function(){var c=cur;AM.classList.remove('on');if(c)ask(a[1]+'\n\n'+fence(c.l,c.c))};AM.appendChild(b)});
document.addEventListener('mousedown',function(e){if(!AM.contains(e.target)&&!e.target.closest('.mz-am-btn'))AM.classList.remove('on')});
chat.addEventListener('scroll',function(){AM.classList.remove('on')},{passive:true});
/* ---- decorate code blocks ---- */
function decor(){if(busy())return;[].forEach.call(chat.querySelectorAll('.msg-bubble-ai .code-block:not([data-mz18])'),function(b){b.dataset.mz18=1;var h=b.querySelector('.code-lang');if(!h)return;
var host=h.querySelector('.mz-cbar')||h,l=langOf(b);function mk(t,f,c){var x=el('button',c||null,t);x.type='button';x.onclick=f;return x}
if(/^(py|python|js|javascript|mjs)$/.test(l))host.insertBefore(mk('تشغيل',function(){panel(b,l,codeOf(b))}),host.firstChild);
else if(/^html$/.test(l))host.insertBefore(mk('معاينة',function(){panel(b,l,codeOf(b))}),host.firstChild);
host.appendChild(mk('⋯',function(ev){var r=ev.currentTarget.getBoundingClientRect();cur={l:l,c:codeOf(b)};AM.classList.add('on');AM.style.top=Math.min(r.bottom+4,innerHeight-AM.offsetHeight-8)+'px';AM.style.left=Math.max(8,Math.min(r.left,innerWidth-AM.offsetWidth-8))+'px'},'mz-am-btn'));
var all=[].slice.call(b.closest('.msg-bubble-ai').querySelectorAll('.code-block'));
if(all.length>1&&all[0]===b)host.appendChild(mk('تنزيل الكل ZIP',function(){projectZip([].slice.call(b.closest('.msg-bubble-ai').querySelectorAll('.code-block')))}))})}
var tm=0;new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(decor,500)}).observe(chat,{childList:true,subtree:true});setTimeout(decor,700);
var was=false;setInterval(function(){var b=busy();if(was&&!b)setTimeout(decor,600);was=b},700);
})();
