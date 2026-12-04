
(function(){
var chat=document.getElementById('chatArea'),field=document.getElementById('inputField');
if(!chat)return;
function toast(t){if(typeof showToast==='function')showToast(t)}
function copy(t,m){try{navigator.clipboard.writeText(t).then(function(){toast(m||'تم النسخ')})}catch(e){toast('تعذّر النسخ')}}
var EXT={javascript:'js',js:'js',typescript:'ts',ts:'ts',python:'py',py:'py',html:'html',css:'css',json:'json',java:'java',c:'c',cpp:'cpp',csharp:'cs',cs:'cs',php:'php',sql:'sql',bash:'sh',sh:'sh',md:'md',markdown:'md',svg:'svg',xml:'xml',yaml:'yml',yml:'yml',go:'go',rust:'rs',kotlin:'kt',swift:'swift',jsx:'jsx',tsx:'tsx'};
function codeOf(b){var c=b.cloneNode(true);[].forEach.call(c.querySelectorAll('.code-lang,.mz-cbar'),function(x){x.remove()});return c.textContent}
function dlFile(n,t){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/plain;charset=utf-8'}));a.download=n;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)}
/* live preview */
var pv=document.createElement('div');pv.className='mz-pv';pv.innerHTML='<div class="mz-pvp"><div class="mz-pvh"><span>معاينة</span><button type="button" title="إغلاق">×</button></div><iframe sandbox="allow-scripts allow-forms allow-modals" title="معاينة"></iframe></div>';document.body.appendChild(pv);
var fr=pv.querySelector('iframe');
function pvClose(){pv.classList.remove('on');mzSrcdoc(fr,'')}
pv.addEventListener('click',function(e){if(e.target===pv||e.target.closest('.mz-pvh button'))pvClose()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&pv.classList.contains('on')){e.stopImmediatePropagation();pvClose()}},true);
function preview(code,lang){mzSrcdoc(fr,lang==='svg'?'<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">'+code:code);pv.classList.add('on')}
function mk(t,f){var b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=f;return b}
function decor(){
[].forEach.call(chat.querySelectorAll('.msg-bubble-ai .code-block:not([data-mz14])'),function(b){b.dataset.mz14=1;var h=b.querySelector('.code-lang');if(!h)return;
var lang=(h.firstChild?h.firstChild.textContent:'').trim().toLowerCase(),bar=document.createElement('span');bar.className='mz-cbar';
var code=codeOf(b),web=lang==='html'||lang==='svg'||/^\s*<(!doctype|html)/i.test(code);
if(web)bar.appendChild(mk('معاينة',function(){var c=codeOf(b);preview(c,lang)}));
bar.appendChild(mk('تنزيل',function(){var e=EXT[lang]||(web?'html':'txt');dlFile('modrek-code.'+e,codeOf(b));toast('تم التنزيل')}));
h.appendChild(bar)});
[].forEach.call(chat.querySelectorAll('.msg-bubble-ai table:not([data-mz14])'),function(t){t.dataset.mz14=1;
var n=t.nextElementSibling;if(n&&n.classList.contains('mz-tbc'))return;
var b=mk('نسخ الجدول',function(){var r=[].map.call(t.rows,function(x){return[].map.call(x.cells,function(c){return c.innerText.trim().replace(/\s+/g,' ')}).join('\t')}).join('\n');copy(r,'تم نسخ الجدول')});b.className='mz-tbc';t.insertAdjacentElement('afterend',b)})}
var tm=0;new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(decor,250)}).observe(chat,{childList:true,subtree:true});decor();
/* paste images/files into the composer */
if(field)field.addEventListener('paste',function(e){var f=e.clipboardData&&e.clipboardData.files;if(!f||!f.length)return;
try{var dt=new DataTransfer();[].forEach.call(f,function(x){dt.items.add(x)});var m=document.querySelector('.main');
m.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));e.preventDefault()}catch(x){}});
/* shortcuts */
document.addEventListener('keydown',function(e){if(!(e.ctrlKey||e.metaKey)||!e.shiftKey)return;var k=e.key.toLowerCase();
if(k==='c'){var a=chat.querySelectorAll('.msg-bubble-ai');if(!a.length)return;e.preventDefault();copy(a[a.length-1].innerText,'تم نسخ آخر رد')}
else if(k==='s'&&typeof toggleSidebar==='function'){e.preventDefault();toggleSidebar()}});
var _os=window.openSettings;if(typeof _os==='function')window.openSettings=function(){var r=_os.apply(this,arguments);try{var k=document.querySelector('#mzSet .mz-kb');if(k&&!k.querySelector('.mz-v14'))k.insertAdjacentHTML('beforeend',' &nbsp; <span class="mz-v14">Ctrl+Shift+C</span> نسخ آخر رد &nbsp; <span>Ctrl+Shift+S</span> الشريط الجانبي')}catch(e){}return r};
})();
