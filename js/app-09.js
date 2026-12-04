
(function(){
var field=document.getElementById('inputField'),box=document.querySelector('.input-box');
if(!field)return;
function busy(){return typeof isTyping!=='undefined'&&isTyping}
function fill(t){field.value=t;if(typeof autoResize==='function')autoResize(field);field.dispatchEvent(new Event('input'));field.focus();try{field.setSelectionRange(t.length,t.length)}catch(e){}}
/* slash commands */
var CMDS=[['/لخص','لخّص نص','لخّص لي النص التالي في نقاط قصيرة وواضحة:\n\n'],
['/ترجم','ترجمة إلى الإنجليزية','ترجم النص التالي إلى الإنجليزية بدقة وبأسلوب طبيعي:\n\n'],
['/صحح','تصحيح لغوي','صحّح الأخطاء الإملائية والنحوية في النص التالي دون تغيير المعنى:\n\n'],
['/اشرح','شرح مبسّط','اشرح لي ببساطة ومع مثال عملي: '],
['/كود','كتابة كود','اكتب كوداً نظيفاً مع شرح مختصر لـ: '],
['/خطة','خطة تنفيذ','ضع لي خطة تنفيذ خطوة بخطوة لـ: '],
['/بريد','بريد رسمي','اكتب بريداً رسمياً مهذباً بخصوص: ']];
var menu=document.createElement('div');menu.className='mz-slash';menu.setAttribute('role','listbox');document.body.appendChild(menu);
var list=[],sel=0;
function place(){var r=(box||field).getBoundingClientRect();menu.style.left=r.left+'px';menu.style.width=r.width+'px';menu.style.bottom=(innerHeight-r.top+8)+'px'}
function hide(){menu.classList.remove('on');list=[]}
function render(){menu.innerHTML='';list.forEach(function(c,i){var b=document.createElement('button');b.type='button';if(i===sel)b.className='sel';b.innerHTML='<b></b><span></span>';b.firstChild.textContent=c[0];b.lastChild.textContent=c[1];b.onmousedown=function(e){e.preventDefault()};b.onclick=function(){pick(i)};menu.appendChild(b)})}
function pick(i){var c=list[i];if(!c)return;hide();fill(c[2])}
field.addEventListener('input',function(){var v=field.value;if(v.charAt(0)!=='/'||/\s/.test(v)){hide();return}
list=CMDS.filter(function(c){return c[0].indexOf(v)===0});if(!list.length){hide();return}sel=0;render();place();menu.classList.add('on')});
field.addEventListener('keydown',function(e){if(!menu.classList.contains('on')||e.isComposing)return;var k=e.key;
if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();e.stopImmediatePropagation();sel=(sel+(k==='ArrowDown'?1:list.length-1))%list.length;render()}
else if(k==='Enter'||k==='Tab'){e.preventDefault();e.stopImmediatePropagation();pick(sel)}
else if(k==='Escape'){e.stopImmediatePropagation();hide()}},true);
document.addEventListener('mousedown',function(e){if(!menu.contains(e.target))hide()});
addEventListener('resize',function(){if(menu.classList.contains('on'))place()});
/* "/" focuses the composer and opens commands */
document.addEventListener('keydown',function(e){if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target,tn=t&&t.tagName;
if(tn==='INPUT'||tn==='TEXTAREA'||tn==='SELECT'||(t&&t.isContentEditable))return;
var vm=document.getElementById('vm'),st=document.getElementById('mzSet');if((vm&&vm.classList.contains('on'))||(st&&st.classList.contains('open')))return;
e.preventDefault();fill('/')});
/* quick actions on selected text in answers */
var bar=document.createElement('div');bar.className='mz-selbar';document.body.appendChild(bar);
var ACTS=[['اشرح','اشرح لي ببساطة هذا المقطع من ردك:'],['لخّص','لخّص هذا المقطع في سطرين:'],['ترجم','ترجم هذا المقطع إلى الإنجليزية:'],['أعد الصياغة','أعد صياغة هذا المقطع بأسلوب أوضح وأقصر:']],cached='',tm=0;
ACTS.forEach(function(a){var b=document.createElement('button');b.type='button';b.textContent=a[0];b.onmousedown=function(e){e.preventDefault()};
b.onclick=function(){if(busy()){if(typeof showToast==='function')showToast('استنى لما الرد الحالي يخلص');return}
var t=cached;barOff();try{getSelection().removeAllRanges()}catch(e){}field.value=a[1]+'\n\n«'+t+'»';if(typeof autoResize==='function')autoResize(field);field.dispatchEvent(new Event('input'));if(typeof sendMessage==='function')sendMessage()};bar.appendChild(b)});
function barOff(){bar.style.display='none'}
function check(){var s=getSelection();if(!s||s.isCollapsed||!s.rangeCount){barOff();return}var t=s.toString().trim();if(t.length<2||t.length>1500){barOff();return}
var n=s.anchorNode&&(s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement);if(!n||!n.closest||!n.closest('.msg-bubble-ai')){barOff();return}
var r=s.getRangeAt(0).getBoundingClientRect();cached=t;bar.style.display='flex';
var w=bar.offsetWidth,l=Math.min(Math.max(8,r.left+r.width/2-w/2),innerWidth-w-8),tp=r.top-bar.offsetHeight-8;if(tp<8)tp=r.bottom+8;bar.style.left=l+'px';bar.style.top=tp+'px'}
document.addEventListener('selectionchange',function(){clearTimeout(tm);tm=setTimeout(check,180)});
document.addEventListener('scroll',barOff,true);
/* offline banner */
var off=document.createElement('div');off.className='mz-off';off.textContent='مفيش نت — لن تصل الرسائل حتى يعود الاتصال';document.body.appendChild(off);
function net(){off.classList.toggle('on',!navigator.onLine)}
addEventListener('offline',net);addEventListener('online',function(){net();if(typeof showToast==='function')showToast('النت رجع')});net();
/* settings: list the new shortcut */
var _os=window.openSettings;if(typeof _os==='function')window.openSettings=function(){var r=_os.apply(this,arguments);try{var k=document.querySelector('#mzSet .mz-kb');if(k&&!k.querySelector('.mz-v13'))k.insertAdjacentHTML('beforeend',' &nbsp; <span class="mz-v13">/</span> أوامر سريعة')}catch(e){}return r};
})();
