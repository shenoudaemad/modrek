
(function(){
var chat=document.getElementById('chatArea'),field=document.getElementById('inputField');
if(!chat||!field)return;
function toast(t){if(typeof showToast==='function')showToast(t)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function put(t){field.value=t;if(typeof autoResize==='function')autoResize(field);field.dispatchEvent(new Event('input'));field.focus()}
/* ---- personal library ---- */
var KEY='modrek_lib_v16',tab='tpl';
function ld(){try{var d=JSON.parse(localStorage.getItem(KEY)||'{}');return{saved:d.saved||[],tpl:d.tpl||[]}}catch(e){return{saved:[],tpl:[]}}}
function sv(d){try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){toast('تعذّر الحفظ')}}
var lib=el('div','mz-lib'),lh=el('div','mz-lh'),lb=el('div','mz-lb'),tS=el('button',null,'ردود محفوظة'),tT=el('button',null,'قوالبي'),tX=el('button',null,'×');
lh.appendChild(el('b',null,'قوالبي'));lh.appendChild(tX);lib.appendChild(lh);lib.appendChild(lb);document.body.appendChild(lib);
function draw(){var d=ld();lb.innerHTML='';tS.classList.toggle('on',tab==='saved');tT.classList.toggle('on',tab==='tpl');
if(tab==='tpl'){var f=el('div','mz-lf'),ta=el('textarea');ta.placeholder='اكتب قالب أمر تستخدمه كثيراً…';var ad=el('button',null,'إضافة القالب');
ad.onclick=function(){var v=ta.value.trim();if(!v)return;var x=ld();x.tpl.unshift({id:Date.now(),t:v.slice(0,4000)});sv(x);draw()};f.appendChild(ta);f.appendChild(ad);lb.appendChild(f)}
var arr=tab==='saved'?d.saved:d.tpl;if(!arr.length)lb.appendChild(el('div','mz-le',tab==='saved'?'اضغط ☆ تحت أي رد لحفظه هنا':'لا توجد قوالب بعد'));
arr.forEach(function(it){var c=el('div','mz-li');c.appendChild(el('p',null,it.t.length>260?it.t.slice(0,260)+'…':it.t));var r=el('div');
r.appendChild(btn(tab==='saved'?'إدراج':'استخدام',function(){lib.classList.remove('on');put(tab==='saved'?'ارجع للنص التالي وأكمل عليه:\n\n'+it.t:it.t)}));
r.appendChild(btn('نسخ',function(){try{navigator.clipboard.writeText(it.t);toast('تم النسخ')}catch(e){}}));
r.appendChild(btn('حذف',function(){var x=ld();x[tab]=x[tab].filter(function(y){return y.id!==it.id});sv(x);draw()}));c.appendChild(r);lb.appendChild(c)})}
function btn(t,f){var b=el('button',null,t);b.type='button';b.onclick=f;return b}
function openLib(t){if(t)tab=t;draw();lib.classList.add('on')}
tX.onclick=function(){lib.classList.remove('on')};
var _unused='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';


/* ---- find in chat ---- */
var fd=el('div','mz-fd'),fi=el('input'),fc=el('span',null,'0'),fp=el('button',null,'↑'),fn=el('button',null,'↓'),fx=el('button',null,'×'),rs=[],ci=0,HL=window.CSS&&CSS.highlights&&typeof Highlight==='function';
fi.placeholder='بحث في المحادثة';fp.type=fn.type=fx.type='button';[fi,fc,fp,fn,fx].forEach(function(x){fd.appendChild(x)});document.body.appendChild(fd);
function clr(){if(HL){CSS.highlights.delete('mz-find');CSS.highlights.delete('mz-find-cur')}}
function find(){clr();rs=[];var q=fi.value.trim().toLowerCase();if(q){[].forEach.call(chat.querySelectorAll('.msg-bubble-user,.msg-bubble-ai'),function(m){var w=document.createTreeWalker(m,NodeFilter.SHOW_TEXT),n;while((n=w.nextNode())&&rs.length<500){var t=n.nodeValue.toLowerCase(),i=0;while((i=t.indexOf(q,i))>-1&&rs.length<500){var r=document.createRange();r.setStart(n,i);r.setEnd(n,i+q.length);rs.push(r);i+=q.length}}})}
if(HL&&rs.length)CSS.highlights.set('mz-find',new Highlight(...rs));ci=0;show()}
function show(){fc.textContent=rs.length?(ci+1)+'/'+rs.length:'0';if(!rs.length)return;var r=rs[ci];if(HL)CSS.highlights.set('mz-find-cur',new Highlight(r));var e=r.startContainer.parentElement;if(e)e.scrollIntoView({block:'center',behavior:'smooth'})}
function step(d){if(!rs.length)return;ci=(ci+d+rs.length)%rs.length;show()}
function fOpen(){fd.classList.add('on');fi.focus();fi.select();if(fi.value)find()}
function fClose(){fd.classList.remove('on');clr();rs=[]}
fi.addEventListener('input',find);fp.onclick=function(){step(-1)};fn.onclick=function(){step(1)};fx.onclick=fClose;
fi.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();step(e.shiftKey?-1:1)}else if(e.key==='Escape'){e.stopImmediatePropagation();fClose()}},true);
/* ---- quote selection ---- */
var bar=document.querySelector('.mz-selbar');if(bar){var q=el('button',null,'اقتباس');q.type='button';q.onmousedown=function(e){e.preventDefault()};
q.onclick=function(){var t=String(getSelection()).trim();if(!t)return;try{getSelection().removeAllRanges()}catch(e){}put('> '+t.replace(/\n+/g,'\n> ')+'\n\n'+field.value)};bar.appendChild(q)}
/* ---- shortcuts ---- */
document.addEventListener('keydown',function(e){if(!(e.ctrlKey||e.metaKey)||!e.shiftKey)return;var k=e.key.toLowerCase();
if(k==='f'){e.preventDefault();fOpen()}else if(k==='l'){e.preventDefault();lib.classList.contains('on')?lib.classList.remove('on'):openLib()}
else if(e.code==='Period'){e.preventDefault();document.body.classList.toggle('mz-focus');toast(document.body.classList.contains('mz-focus')?'وضع التركيز':'تم إغلاق وضع التركيز')}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&lib.classList.contains('on')){e.stopImmediatePropagation();lib.classList.remove('on')}},true);
var _os=window.openSettings;if(typeof _os==='function')window.openSettings=function(){var r=_os.apply(this,arguments);try{var k=document.querySelector('#mzSet .mz-kb');if(k&&!k.querySelector('.mz-v16'))k.insertAdjacentHTML('beforeend',' &nbsp; <span class="mz-v16">Ctrl+Shift+F</span> بحث في المحادثة &nbsp; <span>Ctrl+Shift+L</span> قوالبي &nbsp; <span>Ctrl+Shift+.</span> وضع التركيز')}catch(e){}return r};
})();
