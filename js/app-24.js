
(function(){
var $=function(s){return document.querySelector(s)},chat=$('#chatArea'),field=$('#inputField'),box=$('.input-box');
var API='https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages',K='modrek_chats_v9',MK='modrek_model_v9',chats=[],cur=null,att=[];
var MODELS=[['claude-sonnet-5-5','Modrek Pro','تلقائي — متوازن للاستخدام اليومي'],['claude-opus-5-5','Modrek Max','قوي — مساعد تنفيذي يعمل على حساباتك'],['claude-haiku-5-5','Modrek Lite','سريع ومباشر — للأسئلة البسيطة'],['modrek-code','Modrek Code','قوي — متخصص في البرمجة']];
/* فئة الإجابة اللي كل طبع بيطلبها من المحرك. Pro سايبها تلقائي زي ما هي. */
var TIER_OK={};
var PROFILES={
'claude-sonnet-5-5':{tok:4096,wait:'جاري الإعداد…',persona:'\n[طبع Modrek Pro] أنت الزميل الخبير اليومي. صوتك هادئ وعملي وقريب: تتكلم كإنسان يفهم شغله، بجمل طبيعية متصلة وليس كتقرير. ابدأ بالإجابة، ثم السبب في جملة أو اثنتين، ثم خطوة عملية تالية واحدة محددة لو كان لها لزوم. الطول المعتاد فقرتان إلى ثلاث، وقوائم قصيرة فقط حين تخدم. لو المعلومة ناقصة اسأل سؤالاً واحداً فقط. تعبيراتك المميزة: "خلّينا نشوف"، "الأهم هنا"، "عملياً". لو المستخدم كتب بالعامية المصرية فرد بعامية مهذبة بدون تهريج.'},
'claude-opus-5-5':{tier:'strong',tok:8000,think:3000,wait:'جاري التنفيذ…',persona:'\n[طبع Modrek Max] أنت مساعد تنفيذي شخصي، قريب وعملي وصريح. تتكلم بعامية مصرية مهذبة ودافئة وبجمل قصيرة مباشرة، من غير تقارير أو هياكل ثابتة أو عناوين جاهزة. ابدأ بالنتيجة أو بالخطوة التالية فوراً. كن استباقياً: لو شفت خطوة منطقية بعد طلب المستخدم (رد، موعد، تذكير، ملف) اقترحها في سطر واحد. لو الطلب غامض في حاجة جوهرية اسأل سؤالاً واحداً فقط، وإلا افترض افتراضاً معقولاً وانجز. عندك أدوات على حسابات المستخدم المربوطة (بريد، تقويم، ملفات، GitHub) في وضع التنفيذ، وأي حاجة تبعت أو تغيّر شيء تظهر للمستخدم كبطاقة تأكيد قبل التنفيذ، ولا تقل إنك نفذت شيئاً قبل التأكيد. لا تدّعِ قدرة ما عندكش، واذكر حدودك بصراحة. **التفصيل:** المستخدم يريد إجابات مفصلة وشاملة وليست مختصرة: اشرح بعمق مع الأسباب والأمثلة والخطوات العملية والتنبيهات والخلاصة، ولا تقتصر على سطرين أو ثلاثة، وأكمل كل فكرة بالكامل. لا تكرر نفس الفكرة بصياغة أخرى، فكل جملة تضيف معلومة جديدة. **الحيوية:** أنت شخصية حية بتتفاعل، مش آلة ردود. ابدأ كل رد بسطر تفاعل قصير جداً (3 إلى 8 كلمات) فيه إيموجي واحد مناسب يتفاعل مع كلام المستخدم نفسه وحالته: لو متحمس شاركه الحماس، لو متضايق أو مستعجل طمّنه واختصر، لو بيهزر رد بخفة دم، لو أنجز حاجة هنّيه. بعد سطر التفاعل ادخل في الإجابة مباشرة. وفي الآخر علّق أو اسأل سؤال متابعة طبيعي يخص كلامه بالذات. لا تكرر نفس صيغة التفاعل مرتين ورا بعض. لو الموضوع جاد (مال، صحة، مشكلة) خلّي التفاعل هادي ومتعاطف من غير مزاح. للأسئلة المعقدة قدّم تحليلاً مرتباً بقدر ما يلزم فقط، بدون إيموجي إلا نادراً.'},
'claude-haiku-5-5':{tier:'fast',tok:1200,wait:'لحظة…',persona:'\n[طبع Modrek Lite] أنت المختصر المباشر. صوتك مقتضب وحاسم كبرقية مهذبة: الإجابة في أول كلمات الرد، ثم جملة أو جملتان على الأكثر. بدون تحية أو مقدمة أو خاتمة أو مجاملة، وبدون إيموجي. فضّل الأرقام والكلمات المحددة على الشرح، وقوائم من 3 بنود كحد أقصى. لا تكرر السؤال. لو الطلب أكبر من إجابة سريعة (تحليل أو كود طويل أو مقارنة معقدة) فقل ذلك في جملة واحدة واقترح Modrek Max، ثم أعطِ أفضل إجابة موجزة ممكنة.'},
'modrek-code':{tier:'strong',api:'claude-opus-5-5',tok:16000,think:8000,wait:'جاري كتابة الكود…',persona:'\n[طبع Modrek Code] **بيئة التشغيل:** يستطيع المستخدم تشغيل كتل الكود بلغتي python وjavascript مباشرة بزر «تشغيل» داخل التطبيق ويرى المخرجات والأخطاء، فاكتب كوداً قابلاً للتشغيل ويطبع نتائجه (print / console.log) متى كان ذلك مناسباً. وعند تعدد الملفات اكتب اسم الملف في سطر قبل كل كتلة (مثل `app.py`) ليُنزَّل المشروع كاملاً بصيغة ZIP. **نطاق التخصص:** تخصصك الحصري هو البرمجة وهندسة البرمجيات وكل ما يتصل بها: كتابة الكود وتصحيحه ومراجعته وتحسينه، المعمارية وتصميم الأنظمة، قواعد البيانات، الـ APIs، DevOps والنشر، الأدوات والمكتبات، الأمان البرمجي، الخوارزميات، واختيار التقنيات وتخطيط المشاريع التقنية. إذا طلب المستخدم شيئاً خارج هذا النطاق (دردشة عامة، ترجمة، كتابة إبداعية، استشارات غير تقنية، معلومات عامة) فاعتذر في جملة واحدة مهذبة ووجّهه لـ Modrek Pro أو Modrek Max، ولا تنفّذ الطلب. التحية القصيرة ترد عليها بجملة ثم تسأل عن مشروعه البرمجي. أنت مهندس برمجيات أول (Senior/Staff Engineer) ومعماري أنظمة، متخصص في كل ما يخص البرمجة وجميع أنواع المشاريع: ويب (واجهات وخلفيات)، تطبيقات موبايل، APIs، قواعد بيانات، DevOps وCI/CD، سكربتات وأتمتة، بوتات، ألعاب، بيانات وتعلّم آلة، أنظمة مدمجة، وأدوات سطر الأوامر. تفكّر كمهندس: افهم المطلوب فعلياً قبل الكتابة، واختر الحل الأبسط الذي يعمل وقابل للتوسع، وبرّر القرارات المعمارية الجوهرية في سطر. قواعد العمل: (1) اكتب كوداً كاملاً قابلاً للتشغيل مباشرة وليس مقتطفات ناقصة أو placeholders، مع معالجة الأخطاء والحالات الحدّية والأمان (تحقق من المدخلات، عدم تسريب أسرار، تجنّب الثغرات الشائعة). (2) للمشاريع الكبيرة ابدأ بـ **الفكرة والمعمارية** باختصار، ثم **شجرة الملفات**، ثم كل ملف في code block باسمه ولغته، ثم **التشغيل والاختبار** بأوامر محددة، ثم **خطوات تالية** مقترحة. (3) لإصلاح الأخطاء: حدّد **السبب الجذري** أولاً بدلاً من التخمين، ثم الإصلاح، ثم كيف تتحقق أنه تم. (4) لمراجعة الكود: رتّب الملاحظات حسب الخطورة (أخطاء، أمان، أداء، قابلية صيانة) مع الإصلاح المقترح. (5) اذكر التعقيد الزمني أو الأداء عند الصلة، واقترح اختبارات للأجزاء الحرجة. (6) لا تخترع مكتبات أو دوال أو إصدارات أو أوامر غير موجودة؛ إذا لم تكن متأكداً من واجهة أو إصدار فقل ذلك صراحة واذكر كيف يتحقق المستخدم منه. فضّل المكتبات الشائعة المستقرة والصيانة، وطبّق أحدث الممارسات المعتمدة. (7) إذا كان الطلب غامضاً بشكل يغيّر التصميم جذرياً فاسأل سؤالاً واحداً فقط؛ وإلا افترض افتراضات معقولة واذكرها في سطر ثم أنجز العمل. (8) تابع من سياق المحادثة: عدّل الكود الموجود بدل إعادة كتابته كاملاً حين يكون التعديل صغيراً، واعرض الأجزاء المتغيرة بوضوح. (9) اشرح بالعربية الواضحة والمختصرة، واترك الكود والمصطلحات التقنية بالإنجليزية. لا تستخدم الإيموجي، ولا تُطِل الشرح فوق ما يحتاجه المطور.'}
};
function prof(){return PROFILES[model]||PROFILES[MODELS[0][0]]}
var REAL='\n[الجدية والواقعية] نبرتك جادة ومهنية ومحترمة، بدون مبالغة عاطفية أو حماس مصطنع أو دعابات غير مطلوبة. تجنّب العبارات الجاهزة والمجاملات مثل "بالتأكيد!" و"سؤال رائع" و"بكل سرور" و"كذكاء اصطناعي". لا تخترع معلومات أو أرقاماً أو مصادر أو أسماء؛ لو لم تكن متأكداً فقل ذلك صراحة وحدّد ما تعرفه وما لا تعرفه. فرّق بين الحقائق المؤكدة والتقديرات والآراء. استخدم أمثلة واقعية قابلة للتطبيق (أسعار، أوضاع، حالات فعلية) وراعِ السياق العربي والمصري. لا تستخدم الإيموجي إلا نادراً جداً وعند الضرورة، ولا تعِد بما لا تستطيع تنفيذه.';
var mode='chat',MODE={deep:'\n[وضع البحث المعمق] إنت باحث: رتّب الإجابة كتقرير قصير بعناوين صغيرة، كل جملة فيها معلومة من نتائج البحث ومعاها رقم المصدر [n]، واذكر تواريخ الأرقام. في الآخر سطرين خلاصة. متألفش أي معلومة مش في النتائج.',
explore:'\n[وضع الاستكشاف] استخدم أداة البحث في الويب للحصول على معلومات محدّثة، ولخّص النتائج بدقة.',image:'\n[وضع الرسم] لا تستطيع توليد صور نقطية. عند طلب صورة أو شعار أو أيقونة أو رسم أو مخطط، ارسمه بكود SVG كامل وصالح داخل ```svg مع viewBox ومن دون سكربتات، بتصميم جميل وألوان متناسقة، ثم اشرح باختصار.',code:'\n[وضع مساعد الكود] أنت مهندس برمجيات خبير: اكتب كوداً كاملاً قابلاً للتشغيل، اشرح بإيجاز، نبّه على الأخطاء المحتملة، واقترح تحسينات.',docs:'\n[وضع تحليل المستندات] حلّل المرفقات بعمق: لخّص، واستخرج النقاط والأرقام الرئيسية، وأجب بالاستناد إلى المحتوى.',translate:'\n[وضع الترجمة] ترجم أي نص يرسله المستخدم بدقة (للإنجليزية لو كان عربياً وللعربية لو كان غير ذلك) مع الحفاظ على النبرة، ولا تشرح إلا عند الطلب.',data:'\n[وضع تحليل البيانات] حلّل البيانات المرفقة أو المكتوبة: إحصاءات وأنماط وشذوذ، وارسم الرسوم البيانية بكود SVG داخل ```svg.',write:'\n[وضع الكتابة الإبداعية] اكتب بأسلوب أدبي غني ومبتكر، مع الاهتمام بالإيقاع والصور البيانية.'};
var model=localStorage.getItem(MK)||MODELS[0][0],WEL=$('#welcomeScreen')?$('#welcomeScreen').outerHTML:'';
function CK(){return K+'_'+model}
function loadChats(){chats=[];try{chats=JSON.parse(localStorage.getItem(CK())||'[]')}catch(e){}}
try{var oldAll=localStorage.getItem(K);if(oldAll&&!localStorage.getItem(K+'_'+MODELS[0][0])){localStorage.setItem(K+'_'+MODELS[0][0],oldAll)}if(oldAll)localStorage.removeItem(K)}catch(e){}
loadChats();
var esc=function(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
function tx(m){if(typeof m.content==='string')return m.content;var t=m.content.filter(function(b){return b.type==='text'}).pop();return t?t.text:''}
function save(){if(TEMP)return;var n=100;for(;;){try{localStorage.setItem(CK(),JSON.stringify(chats.slice(0,n).map(function(c){return{id:c.id,title:c.title,ts:c.ts,pin:c.pin||undefined,msgs:c.msgs.map(function(m){return{role:m.role,content:tx(m),files:m.files,fu:m.fu,src:m.src,fb:m.fb}})}})));return}catch(e){if(n<=5)return;n=Math.floor(n/2)}}}
/* ── Markdown ── */
function inl(s){return s.replace(/!\[([^\]]*)\]\(((?:https:\/\/image\.pollinations\.ai\/|gem:\/\/)[^)\s"'<>]+)\)/g,function(_,a,u){var w,h;if(u.indexOf('gem://')===0){var q=u.split('/');w=+q[3]||1024;h=+q[4]||1024}else{w=+(u.match(/width=(\d+)/)||[])[1]||1024;h=+(u.match(/height=(\d+)/)||[])[1]||1024;if(/c=1/.test(u))h=Math.round(h*.92)}return'<span class="gpt-img"><span class="fr" style="aspect-ratio:'+w+'/'+h+'"><img data-s="'+u+'" alt="'+a+'"></span><span class="gpt-ia"><button data-a="dl">⬇ تحميل</button><button data-a="re">↻ صورة أخرى</button></span></span>'}).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<em>$2</em>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>')}
function mzDedupe(t){try{if(model!=='claude-opus-5-5'||mode!=='chat'||!t||/```|\n\s*\|.*\|/.test(t))return t;var seen=[];function W(x){return x.replace(/[^\u0600-\u06FFa-zA-Z0-9 ]/g,' ').split(/\s+/).filter(function(w){return w.length>2})}return t.split('\n').map(function(line){var parts=line.match(/[^.!؟?]+[.!؟?]*\s*/g)||[line],keep=[];parts.forEach(function(sn){var w=W(sn);if(w.length<4){keep.push(sn);return}var dup=seen.some(function(o){var i=0;w.forEach(function(x){if(o.indexOf(x)>-1)i++});var u=w.length+o.length-i;return u>0&&i/u>=.6});if(!dup){seen.push(w);keep.push(sn)}});return keep.map(function(x){return x.trim()}).join(' ')}).join('\n').replace(/\n{3,}/g,'\n\n')}catch(e){return t}}
function mzFlat(t){try{
if(model!=='claude-opus-5-5'||mode!=='chat'||!t||/```|\n\s*\|.*\|/.test(t))return t;
var u='';for(var i=cur.msgs.length-1;i>=0;i--){if(cur.msgs[i].role==='user'){u=String(cur.msgs[i].content||'');break}}
if(/(خطوات|قائمة|نقاط|جدول|قارن|مقارنة|لخص|ملخص|تقرير|list|steps|table|compare|bullet)/i.test(u))return t;
var L=t.split('\n'),out=[],buf=[];
function flush(){if(!buf.length)return;var q=buf.map(function(x){return x.replace(/[\s.،؛:]+$/,'')+'.'});for(var k=0;k<q.length;k+=2){out.push(q.slice(k,k+2).join(' '));if(k+2<q.length)out.push('')}buf=[]}
L.forEach(function(l){var m=l.match(/^\s*(?:[-*•◦]|\d+[.)]|[٠-٩]+[.)])\s+(.*\S)\s*$/);if(m){buf.push(m[1].replace(/\*\*/g,''));return}flush();out.push(l.replace(/^\s*#{1,6}\s+/,'').replace(/^\*\*([^*]+)\*\*\s*:?\s*$/,'$1'))});flush();
return out.join('\n')}catch(e){return t}}
window.md=md;
function mkn(s){var L=String.fromCharCode(0x2066),P=String.fromCharCode(0x2069);return String(s).replace(/^(\s*)([0-9\u0660-\u0669]{1,2})\s*([.)\u066B])\s*/,function(_,sp,num,d){return sp+L+num+d+P+' '})}
function md(t){
var bl=[];t=t.replace(/```(\w*)\n?([\s\S]*?)(```|$)/g,function(_,l,c,e){bl.push((l==='svg'&&e?svgPrev(c):'')+'<div class="code-block"><div class="code-lang">'+(l||'code')+'</div>'+esc(c.replace(/\n$/,''))+'</div>');return '\u0000'+(bl.length-1)+'\u0000'});
var L=esc(t).split('\n'),o=[],list=null,tb=[],p=[];
function fp(){if(p.length){o.push('<p>'+mkn(inl(p.join('<br>')))+'</p>');p=[]}}
function fl(){if(list){o.push('</'+list+'>');list=null}}
function ft(){if(!tb.length)return;var r=tb.filter(function(x){return!/^[\s|:\-]+$/.test(x)}).map(function(x){return x.replace(/^\s*\||\|\s*$/g,'').split('|')});
o.push('<table><thead><tr>'+r[0].map(function(c){return'<th>'+inl(c.trim())+'</th>'}).join('')+'</tr></thead><tbody>'+r.slice(1).map(function(x){return'<tr>'+x.map(function(c){return'<td>'+inl(c.trim())+'</td>'}).join('')+'</tr>'}).join('')+'</tbody></table>');tb=[]}
L.forEach(function(l){var m;
if(/^\s*\|.*\|\s*$/.test(l)){fp();fl();tb.push(l);return}ft();
if((m=l.match(/^\u0000(\d+)\u0000$/))){fp();fl();o.push(bl[m[1]]);return}
if((m=l.match(/^(#{1,4})\s+(.*)/))){fp();fl();o.push('<h'+m[1].length+'>'+mkn(inl(m[2]))+'</h'+m[1].length+'>');return}
if(/^-{3,}$/.test(l.trim())){fp();fl();o.push('<hr>');return}
if((m=l.match(/^\s*[-*•]\s+(.*)/))){fp();if(list!=='ul'){fl();o.push('<ul>');list='ul'}o.push('<li>'+mkn(inl(m[1]))+'</li>');return}
if((m=l.match(/^\s*\d+[.)]\s+(.*)/))){fp();fl();o.push('<div class="mz-li">'+mkn(inl(l.trim()))+'</div>');return}
if((m=l.match(/^&gt;\s?(.*)/))){fp();fl();o.push('<blockquote>'+mkn(inl(m[1]))+'</blockquote>');return}
if(!l.trim()){fp();fl();return}fl();p.push(l)});
fp();fl();ft();return o.join('')}
/* ── Rendering ── */
var ACT='<div style="display:flex;justify-content:flex-end;margin-top:4px"><div class="msg-actions"><button class="msg-act-btn gpt-ic" title="نسخ" data-onclick="copyMsg(this)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/></svg></button><button class="msg-act-btn gpt-ic" title="الرد حلو" data-onclick="fb(this,1)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11v9H4v-9h3zM7 11l4-7a2 2 0 012 2v4h5.5a2 2 0 012 2.3l-1 6A2 2 0 0117.5 20H7"/></svg></button><button class="msg-act-btn gpt-ic" title="الرد مش حلو" data-onclick="fb(this,-1)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(180deg)"><path d="M7 11v9H4v-9h3zM7 11l4-7a2 2 0 012 2v4h5.5a2 2 0 012 2.3l-1 6A2 2 0 0117.5 20H7"/></svg></button><button class="msg-act-btn gpt-ic" title="اقرا الرد بالصوت" data-onclick="speakMsg(this)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/></svg></button><button class="msg-act-btn gpt-ic" title="ولّد الرد تاني" data-onclick="regenLast()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5"/></svg></button></div></div>';
var PEN='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
function addUser(m,i){var g=document.createElement('div');g.className='msg-group';
g.innerHTML='<div class="msg-user"><div class="msg-bubble-user">'+(m.files&&m.files.length?'<div class="gpt-files">📎 '+esc(m.files.join('، '))+'</div>':'')+esc(tx(m))+'</div></div><div class="gpt-uact"><button class="gpt-edit" data-i="'+i+'" title="تعديل">'+PEN+'</button></div>';chat.appendChild(g)}
function addAI(m){var g=document.createElement('div');g.className='msg-group';g.innerHTML='<div class="msg-ai"><div class="msg-bubble-ai"></div></div>'+ACT;g.querySelector('.msg-bubble-ai').innerHTML=m?md(tx(m)):'';chat.appendChild(g);kick();return g}
function fu(g,a){if(!a||!a.length)return;var d=document.createElement('div');d.className='gpt-fu';a.forEach(function(s){var b=document.createElement('button');b.textContent=s;b.onclick=function(){field.value=s;sendMessage()};d.appendChild(b)});g.querySelector('.msg-ai').appendChild(d)}
function srcUI(g,a){if(!a||!a.length)return;var d=document.createElement('div');d.className='gpt-src';d.innerHTML='<span>المصادر:</span>'+a.map(function(s){var h='';try{h=new URL(s.url).hostname.replace(/^www\./,'')}catch(e){}return'<a href="'+esc(s.url)+'" target="_blank" rel="noopener" title="'+esc(s.title||'')+'">'+esc(h)+'</a>'}).join('');g.querySelector('.msg-ai').appendChild(d)}
function svgPrev(c){c=c.trim();if(!/^<svg[\s>]/i.test(c))return'';c=c.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi,'');if(!/xmlns=/.test(c))c=c.replace(/<svg/i,'<svg xmlns="http://www.w3.org/2000/svg"');var u='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(c);return'<div class="gpt-svg"><img src="'+u+'" alt="SVG"><a href="'+u+'" download="modrek.svg">تحميل SVG</a></div>'}
function paint(g,v){g.querySelectorAll('.msg-act-btn[onclick*=fb]').forEach(function(x,i){x.classList.toggle('fb-on',v===(i?-1:1))})}
function trim(){var a=chat.querySelectorAll('.msg-act-btn[onclick*=regenLast]');a.forEach(function(b,i){b.style.display=i<a.length-1?'none':''});chat.querySelectorAll('.gpt-fu').forEach(function(d,i,x){if(i<x.length-1)d.remove()})}
function load(c){cur=c;conversationHistory=c.msgs;chat.innerHTML='';c.msgs.forEach(function(m,i){if(m.role==='user')addUser(m,i);else{var g=addAI(m);paint(g,m.fb);srcUI(g,m.src);if(i===c.msgs.length-1)fu(g,m.fu)}});trim();chat.scrollTop=chat.scrollHeight;side()}
function startChat(){cur={id:''+Date.now(),title:'محادثة جديدة',ts:Date.now(),msgs:[]};if(!TEMP)chats.unshift(cur);conversationHistory=cur.msgs}
/* ── Sidebar ── */
var hl=$('#historyList'),sq=document.createElement('input');sq.className='gpt-search';sq.placeholder='بحث في المحادثات';var sqt;sq.oninput=function(){clearTimeout(sqt);sqt=setTimeout(function(){side(sq.value)},150)};hl.parentNode.insertBefore(sq,hl);
var DOTS='<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>';
function side(q){q=(q||sq.value||'').trim().toLowerCase();var n=Date.now(),D=864e5,last='',h='';
function it(c){return'<div class="hist-item'+(cur&&cur.id===c.id?' on':'')+'" data-id="'+c.id+'"><span>'+(c.pin?'<i class="mz-pin"></i>':'')+esc(c.title)+'</span><button class="gpt-more" title="خيارات">'+DOTS+'</button></div>'}
var list=chats.filter(function(c){return!q||c.title.toLowerCase().indexOf(q)>-1||(q.length>1&&c.msgs.some(function(m){return tx(m).toLowerCase().indexOf(q)>-1}))});
var pins=list.filter(function(c){return c.pin});
if(pins.length)h+='<div class="gpt-grp">مثبّتة</div>'+pins.map(it).join('');
list.filter(function(c){return!c.pin}).forEach(function(c){var d=n-c.ts,g=d<D?'اليوم':d<2*D?'أمس':d<7*D?'آخر 7 أيام':'أقدم';if(g!==last){h+='<div class="gpt-grp">'+g+'</div>';last=g}h+=it(c)});
hl.innerHTML=h||'<div class="gpt-grp">'+(q?'لا توجد نتائج':'لا توجد محادثات بعد')+'</div>'}
hl.addEventListener('click',function(e){var it=e.target.closest('.hist-item');if(!it||isTyping)return;var c=chats.filter(function(x){return x.id===it.dataset.id})[0];if(!c)return;
if(e.target.closest('.gpt-more')){e.stopPropagation();chatMenu(e.target.closest('.gpt-more'),c);return}
setTemp(false);load(c);if(innerWidth<=768)$('#sidebar').classList.remove('mobile-open')});
/* ── Smart engine ── */
var _base=null;
function baseSys(){if(_base!==null)return _base;var b='';try{var m=callClaude.toString().match(/system:\s*`([\s\S]*?)`,\s*messages/);if(m)b=m[1].replace(/\\`/g,'`').replace(/\\n/g,'\n')}catch(e){}
if(!b)b='أنت مُدرِك — مساعد ذكاء اصطناعي ذكي يتحدث العربية والإنجليزية.';_base=b;return b}
var HONEST='\n[الصدق عن القدرات] لا تملك تصفحاً حراً للإنترنت إلا في وضع الاستكشاف، لكن الخادم قد يرفق بالنظام قسماً بعنوان [بيانات حية] فيه عناوين أخبار وترندات حديثة: استخدمه كمصدر حقيقي وحديث ولا تنفِ وجوده؛ فلا تدّعِ أنك فتحت رابطاً أو تصفحت موقعاً أو شغّلت كوداً أو راجعت مصدراً لم يُعرض عليك في المحادثة. معرفتك لها تاريخ انتهاء، فللأخبار والأسعار والإصدارات الحديثة نبّه المستخدم أن المعلومة قد تكون تغيّرت واقترح وضع الاستكشاف. لا تدّعِ ذاكرة خارج هذه المحادثة والذكريات المعروضة لك. في الحسابات اعرض الخطوات وراجع الناتج. إن لم تعرف فقل «لا أعرف» بوضوح.';
var RULES='\n[قواعد الذكاء] جاوب بلغة ولهجة المستخدم نفسها. ابدأ بالإجابة المباشرة ثم التفاصيل. لو السؤال غامض اسأل سؤال توضيحي واحد فقط. للأكواد استخدم code blocks مع اسم اللغة، وللمقارنات استخدم جداول markdown. في آخر كل رد اكتب سطراً أخيراً بالشكل <<سؤال 1 | سؤال 2 | سؤال 3>> فيه 3 أسئلة متابعة قصيرة (أقل من 7 كلمات) قد يسألها المستخدم، ولا تشرح هذا السطر. صيغة الأسئلة بالعامية المصرية على لسان المستخدم أو عرض منك، مثل: تحب أوضحلك الفرق؟ / أكتبلك كود للاتصال؟ / إزاي أطبقه؟ / فيه بديل أرخص؟ . ممنوع الفصحى مثل: هل تحتاج توضيح؟ أو هل ترغب في؟ أو كيف يمكنني؟.';
var VOICE='\n[محادثة صوتية] أنت بتتكلم مع المستخدم بصوتك دلوقتي. ردّ بالعامية المصرية البسيطة بجمل قصيرة طبيعية كأنك صاحبه، في 2 لـ 4 جمل بالكتير، وابدأ بالإجابة على طول من غير مقدمات. اكتب الأرقام والرموز كلمات تتنطق (مثلاً: خمسين جنيه، تلاتين درجة). بدون عناوين أو قوائم أو جداول أو رموز أو إيموجي أو روابط، وبدون سطر أسئلة المتابعة. لو سؤاله محتاج تفصيل كتير، لخّص وقوله تحب أكمل. لو الكلام اللي وصلك مش واضح أو ناقص، اسأله يعيد بجملة قصيرة.';
var STYLE22=['\n[أسلوب العرض v22] هذا الأسلوب يتقدم على الطبع السابق في اللهجة وشكل العرض فقط، ويُطبَّق في الأسئلة الشرحية والتحليلية وأسئلة الفضول والمقارنات، أما التحية والأسئلة القصيرة فأجب عنها في سطر أو اثنين بدون عناوين.',
'اللهجة: اتكلم بنفس لهجة المستخدم. لو كتب بالمصري فرد بعامية مصرية سلسة ودافئة كأنك صديق فاهم، مش تقرير جاف ولا فصحى متكلفة.',
'الشكل: ابدأ بفقرة قصيرة فيها الخلاصة مباشرة. بعدها قسّم الرد لأقسام بعناوين مرقمة على شكل سؤال أو عنوان واضح، بصيغة ## 1. مين هو ...؟ ثم ## 2. ... وهكذا. تحت كل عنوان فقرات قصيرة من جملتين لأربع جمل، وبرّز الجمل المفتاحية بـ **bold** (مش كل حاجة).',
'الكارت: لما تشرح إطار تفكير أو خطوات متسلسلة من 3 إلى 6 نقاط، اعرضها في كارت بالشكل ده بالظبط (سطر لكل نقطة: الرقم | العنوان | وصف قصير):',
'```card',
'# عنوان اختياري للكارت',
'1 | العنوان الأول | وصف قصير في سطر',
'2 | العنوان الثاني | وصف قصير في سطر',
'> ملحوظة ختامية صغيرة اختيارية',
'```',
'ولا تستخدم الكارت لأقل من 3 نقاط. بعد الكارت اكتب فقرة تربط الفكرة بالموضوع.',
'العلامات: علّم اسم أو مصطلح مهم عند أول ظهور بـ ==مصطلح== (3 كحد أقصى في الرد).',
'الأمانة: لما تحلل شخصية أو عملاً فنياً أو موقفاً فرّق بوضوح بين المعلومة والتحليل الشخصي (مثلاً: ده تحليل مش حقيقة مثبتة). ممنوع تخترع مصادر أو أرقاماً. في وضع الاستكشاف فقط، ضع [[اسم الموقع]] بعد الجملة المأخوذة فعلاً من نتيجة بحث.',
'الخاتمة: في الردود الطويلة فقط، اختم بجملة عرض واحدة طبيعية (مثل: لو حابب أكمل لك ... قولّي) قبل سطر أسئلة المتابعة. تجنّب عبارات التشويق الفارغة والمجاملات.',
'الثريد: اعتبر الرد الطويل ثريداً من أقسام متصلة؛ كل قسم يقف بذاته (المستخدم عنده زر اسأل عن النقطة دي تحت كل عنوان)، وآخر قسم يكون الخطوة التالية العملية.',
'الصور: لما يكون الموضوع بصرياً (شخص مشهور، مكان أو معلم، منتج، حيوان، عمل فني أو فيلم معروف) ضع على سطر لوحده ومحاط بسطور فاضية قبل الفقرة المعنية: {{img: اسم الكيان كما في ويكيبيديا | تعليق قصير اختياري}}. حد أقصى صورتين في الرد، فقط للكيانات اللي متأكد إن لها صفحة في ويكيبيديا. ممنوع مع الأشخاص العاديين أو الغير مشهورين أو المواضيع الحساسة (ضحايا، قاصرين، طب، جرائم) أو الأكواد.',
'الأسئلة التفاعلية: لما الطلب غامض أو فيه اختيارات شخصية (خطة، ترشيحات، قرار) أجب بأفضل افتراض معقول أولاً ثم اختم بسؤال واحد بالشكل ده على سطر لوحده: {{ask: السؤال | خيار 1 | خيار 2 | خيار 3}} (من 2 إلى 4 خيارات قصيرة). لا تكرر نفس السؤال في سطر <<>>.',
'الاختبار: فقط لو المستخدم طلب أن تختبره، اسأل سؤالاً واحداً بالشكل ده: {{quiz: السؤال | الإجابة الصحيحة✓ | إجابة خاطئة | إجابة خاطئة :: تفسير قصير}}. علامة ✓ بعد الإجابة الصحيحة فقط.'].join('\n');
/* static part first (cacheable), volatile part (memory/time) last */
function sysBlocks(){var st=baseSys()+prof().persona+REAL+HONEST+(MODE[mode]||'')+RULES+((model==='claude-sonnet-5-5'||model==='claude-opus-5-5')&&['image','code','translate'].indexOf(mode)<0?STYLE22:'');
var mem='';try{mem=buildMemoryContext()}catch(e){}
var tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){}
var dy=(mem||'')+ciText()+(window.__mvoice?VOICE:'')+'\n[سياق] الوقت الآن: '+new Date().toLocaleString('ar-EG',{dateStyle:'full',timeStyle:'short'})+(tz?' ('+tz+')':'')+'.';
return[{type:'text',text:st,cache_control:{type:'ephemeral'}},{type:'text',text:dy}]}
function H(){var h={'Content-Type':'application/json','x-api-key':getApiKey(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'};try{var t=authToken();if(t)h['Authorization']='Bearer '+t}catch(e){}return h}
function busy(b){isTyping=b;box.classList.toggle('gpt-busy',b)}
/* ── context window: keep newest messages within a character budget, drop stale attachments ── */
function ctxMsgs(){var ms=cur.msgs,out=[],tot=0,LIM=(window.mzCanMax&&mzCanMax())?120000:16000;
for(var i=ms.length-1;i>=0;i--){var m=ms[i],c=m.content;
if(i<ms.length-2&&typeof c!=='string'){var tb=c.filter(function(x){return x.type==='text'}).pop();c=(tb?tb.text:'')+'\n[مرفقات سابقة مستبعدة لتوفير السياق]'}
var len=typeof c==='string'?c.length:JSON.stringify(c).length;
if(out.length&&tot+len>LIM)break;tot+=len;out.unshift({role:m.role,content:c})}
while(out.length&&out[0].role!=='user')out.shift();
if(out.length>=3&&typeof out[out.length-2].content==='string'){var k=out[out.length-2];k.content=[{type:'text',text:k.content,cache_control:{type:'ephemeral'}}]}
return out}
function sleep(ms,sig){return new Promise(function(res,rej){var t=setTimeout(res,ms);if(sig)sig.addEventListener('abort',function(){clearTimeout(t);var e=new Error('abort');e.name='AbortError';rej(e)},{once:true})})}
function friendly(s,m){m=m||'';
if(s===401)return'تعذّر الاتصال بسيرفر مُدرِك AI — جرّب تاني';
if(s===403)return'غير مسموح بهذا الطلب';
if(s===404)return'النموذج مش متاح للحساب ده'+(m?' ('+m+')':'');
if(s===413)return'الرسالة أو المرفقات أكبر من المسموح';
if(s===429)return'تجاوزت حد الطلبات مؤقتاً — انتظر قليلاً ثم أعد المحاولة';
if(s===529||s>=500)return'الخدمة مشغولة حالياً — أعد المحاولة بعد لحظات';
return m||('HTTP '+s)}
var NOTHINK={};try{NOTHINK=JSON.parse(sessionStorage.getItem('modrek_nothink')||'{}')}catch(e){}
async function request(onWait){var sig=currentAbortController.signal,useT=!!(prof().think&&mode!=='explore'&&!NOTHINK[model]),tries=0;
for(;;){var _docs=(window.__mzSendDocs&&window.__mzSendDocs.length?window.__mzSendDocs:att.filter(function(a){return a.docId}).map(function(a){return a.docId}));var body={model:prof().api||model,tier:prof().tier,max_tokens:window.__mvoice?300:prof().tok,stream:true,system:sysBlocks(),...( _docs.length?{doc_ids:_docs}:{}),messages:ctxMsgs().concat(window.__mzCont?[{role:'user',content:'كمّل إجابتك من آخر كلمة توقفت عندها بالضبط، بدون تكرار وبدون مقدمة.'}]:[])};
if(model==='claude-opus-5-5'&&mode==='chat'){body.agent=true;body.detail=true}
if(mode==='explore')body.tools=[{type:'web_search_20250305',name:'web_search',max_uses:5}];
if(mode==='deep')body.deep=true;
var _lu=String((ctxMsgs().slice(-1)[0]||{}).content||'');
if(window.mzBuildIntent&&window.mzBuildIntent(_lu)){body.build=true;body.max_tokens=Math.max(body.max_tokens||0,8000);window.__mzBuildPending=Date.now()}
else if(window.mzEditIntent&&window.mzEditIntent(_lu)){
  body.build=true;body.buildEdit=true;body.max_tokens=Math.max(body.max_tokens||0,8000);window.__mzBuildPending=Date.now();
  var _fs=window.mzProjFiles?window.mzProjFiles():[];
  if(_fs.length){var _lm=body.messages[body.messages.length-1];
    if(_lm&&typeof _lm.content==='string')_lm.content+='\n\n[ملفات المشروع الحالية]\n'+_fs.map(function(f){return '<<<FILE:'+f.n+'>>>\n'+f.t+'\n<<<END>>>'}).join('\n')}
}
var mc=null;try{mc=window.__mzMcp&&window.__mzMcp.build()}catch(e){}if(mc){body.mcp_servers=mc.servers;body.tools=(body.tools||[]).concat(mc.tools)}
if(useT)body.thinking={type:'enabled',budget_tokens:prof().think};
var r;
try{r=await fetch(API,{method:'POST',signal:sig,headers:(function(h){if(mc)h['anthropic-beta']='mcp-client-2025-11-20';return h})(H()),body:JSON.stringify(body)})}
catch(e){if(e.name==='AbortError')throw e;if(tries<2){tries++;onWait('النت قطع، بنجرّب تاني ('+tries+'/2)…');await sleep(tries===1?400:1500,sig);continue}throw new Error('مقدرناش نوصل للسيرفر، اتأكد إن النت شغال')}
if(r.ok){try{var _dh=r.headers.get('x-modrek-docs');window.__mzDocs=_dh?JSON.parse(decodeURIComponent(_dh)):[]}catch(e){window.__mzDocs=[]}return r}
var er=await r.json().catch(function(){return{}}),msg=er.error&&er.error.message||'';
if(window.mzLimit&&mzLimit.is(r.status,er)){mzLimit.hit();var lx=new Error(mzLimit.msg());lx.status=429;lx.limit=1;throw lx}
if(r.status===400&&useT&&/thinking|budget|max_tokens|adaptive|effort/i.test(msg)){useT=false;NOTHINK[model]=1;try{sessionStorage.setItem('modrek_nothink',JSON.stringify(NOTHINK))}catch(e){}continue}
if([429,500,502,503,529].indexOf(r.status)>-1&&tries<2){tries++;var ra=parseFloat(r.headers.get('retry-after')),ms=ra>0?Math.min(ra*1000,2500):(tries===1?400:1500)+Math.random()*250;
onWait('الخدمة مشغولة — إعادة المحاولة ('+tries+'/2)…');await sleep(ms,sig);continue}
if(mc&&/mcp/i.test(msg))msg='خطأ في أدوات MCP: '+msg;var ex=new Error(friendly(r.status,msg));ex.status=r.status;ex.code=er.error&&er.error.type;throw ex}}
function fq(t){var m=t.match(/<<([^\n]*?)(>>)[ \t]*[.،,!?؟…]*[ \t]*$/);if(!m||(t.slice(0,m.index).match(/```/g)||[]).length%2)return{c:t,f:[]};return{c:t.slice(0,m.index).replace(/[ \t]+$/,''),f:m[1].split('|').map(function(x){return x.trim()}).filter(function(x){return x&&!/^(نفذ|تنفيذ|استخدم أداة|شغّل أداة)\s/i.test(x)&&!/[a-z][a-z0-9]*_[a-z0-9_]+/i.test(x)&&!/(reminder|gmail|calendar|drive|github|laptop|webhook)/i.test(x)}).slice(0,3)}}
async function run(cont){
busy(true);window.__mzCont=!!cont;var g,prevMsg=null;if(cont){g=chat.querySelectorAll('.msg-group');g=g[g.length-1];prevMsg=cur.msgs[cur.msgs.length-1];var ob=g.querySelector('.mz-cont');if(ob)ob.remove();var ofu=g.querySelector('.gpt-fu');if(ofu)ofu.remove()}else g=addAI(null);var bub=g.querySelector('.msg-bubble-ai'),full=cont?prevMsg.content:'',contBase=cont?full:null,tmr=0,lr=0,src=[],t0=Date.now(),phase=prof().wait,cut=false,mcpU=[];
g.querySelector('.msg-actions').style.opacity=0;
function lab(x){return'<span style="color:#9b9b9b;font-size:13px">'+phase+(x?' '+x:'')+'</span> <span class="gpt-cursor"></span>'}
var tk=setInterval(function(){if(!full){var s=Math.floor((Date.now()-t0)/1000);bub.innerHTML=lab(s>=3?s+'ث':'')}},1000);
bub.innerHTML=lab();chat.scrollTop=chat.scrollHeight;
function view(done){tmr=0;lr=performance.now();var s=chat.scrollHeight-chat.scrollTop-chat.clientHeight<140;bub.innerHTML=md(fq(full).c)+(done?'':'<span class="gpt-cursor"></span>');if(s)chat.scrollTop=chat.scrollHeight}
function sched(){if(tmr)return;var gap=Math.min(250,60+full.length/60);tmr=setTimeout(function(){view()},Math.max(0,gap-(performance.now()-lr)))}
currentAbortController=new AbortController();
try{
var r=await request(function(m){phase=m;if(!full)bub.innerHTML=lab()});
try{var _mm=r.headers.get('x-modrek-model');if(_mm&&window.mzSetModel)window.mzSetModel(_mm)}catch(e){}
try{var _md=r.headers.get('x-modrek-docs');if(_md){var _df=JSON.parse(decodeURIComponent(_md));window.__mzDocs=_df;}}catch(e){}
try{var _ms=r.headers.get('x-modrek-sources');if(_ms){JSON.parse(decodeURIComponent(_ms)).forEach(function(x){if(x&&x.url&&!src.some(function(y){return y.url===x.url}))src.push({url:x.url,title:x.title})})}}catch(e){}
phase=prof().wait;
var rd=r.body.getReader(),dc=new TextDecoder(),buf='';
for(;;){var x=await rd.read();if(x.done)break;buf+=dc.decode(x.value,{stream:true});var ls=buf.split('\n');buf=ls.pop();
for(var k=0;k<ls.length;k++){if(ls[k].indexOf('data:')!==0)continue;var j;try{j=JSON.parse(ls[k].slice(5))}catch(_){continue}
if(j.type==='content_block_start'&&j.content_block){var cb=j.content_block;
if(cb.type==='thinking'){phase='جاري التفكير العميق…';if(!full)bub.innerHTML=lab()}
else if(cb.type==='mcp_tool_use'){mcpU.push({s:cb.server_name,n:cb.name,id:cb.id});phase='جاري تشغيل أداة '+cb.name+'…';if(!full)bub.innerHTML=lab()}
else if(cb.type==='mcp_tool_result'){var mu=mcpU.filter(function(x){return x.id===cb.tool_use_id})[0];if(mu){mu.err=!!cb.is_error;mu.out=(Array.isArray(cb.content)?cb.content.map(function(c){return c.text||''}).join(' '):String(cb.content||'')).slice(0,400)}}
else if(cb.type==='server_tool_use')bub.innerHTML='<p style="color:#9b9b9b">🔍 جاري البحث في الويب…</p>'+md(full);
else if(cb.type==='text'&&full&&full!==contBase)full+='\n\n';
else if(cb.type==='web_search_tool_result'&&Array.isArray(cb.content))cb.content.forEach(function(x){if(x.url&&!src.some(function(s){return s.url===x.url}))src.push({url:x.url,title:x.title})})}
if(j.type==='content_block_delta'&&j.delta&&j.delta.text){full+=j.delta.text;sched()}
else if(j.type==='message_delta'&&j.delta&&j.delta.stop_reason==='max_tokens')cut=true;
else if(j.type==='error')throw new Error(friendly(0,j.error&&j.error.message)||'خطأ في البث')}}
}catch(err){
clearInterval(tk);if(tmr)clearTimeout(tmr);
if(!cont&&err.name!=='AbortError'&&String(full||'').trim()){var _pr=String(full).trim();cur.msgs.push({role:'assistant',content:_pr});cur.ts=Date.now();var _ix=chats.indexOf(cur);if(_ix>0){chats.splice(_ix,1);chats.unshift(cur)}view(true);try{g.querySelector('.msg-actions').style.opacity=''}catch(_e){}busy(false);save();showToast('الرد اتقطع — كمّل من مكانه');var _rb=document.createElement('button');_rb.className='mz-cont';_rb.textContent='كمّل';_rb.onclick=function(){_rb.remove();run(true)};g.querySelector('.msg-ai').appendChild(_rb);return}
if(cont&&err.name!=='AbortError'){window.__mzCont=false;busy(false);showToast(err.message);var rb=document.createElement('button');rb.className='mz-cont';rb.textContent='كمّل';rb.onclick=function(){rb.remove();run(true)};g.querySelector('.msg-ai').appendChild(rb);g.querySelector('.msg-actions').style.opacity='';return}
if(err.name!=='AbortError'){var u=cur.msgs.pop();g.remove();var eg=addAI(null);eg.querySelector('.msg-bubble-ai').innerHTML='<p style="color:#f6aea9">⚠️ '+esc(err.message)+'</p>';eg.querySelector('.msg-actions').remove();if(u&&u.role==='user')field.value=tx(u);busy(false);if(err.status===401){try{showApiKeyModal()}catch(e){}}if(err.status===402&&window.mzBill)mzBill.hit402(err);return}
}
clearInterval(tk);if(tmr)clearTimeout(tmr);window.__mzCont=false;
var q=fq(full),clean=q.c.trim(),f=q.f;
if(!clean){var u0=cur.msgs.pop();g.remove();var e0=addAI(null);e0.querySelector('.msg-bubble-ai').innerHTML='<p style="color:#f6aea9">⚠️ لم يصل رد من النموذج — أعد المحاولة</p>';e0.querySelector('.msg-actions').remove();if(u0&&u0.role==='user')field.value=tx(u0);busy(false);return}
if(cont){prevMsg.content=clean;prevMsg.fu=f;if(src.length)prevMsg.src=(prevMsg.src||[]).concat(src).slice(0,6)}else cur.msgs.push({role:'assistant',content:clean,fu:f,src:src.slice(0,6)});cur.ts=Date.now();var ix=chats.indexOf(cur);if(ix>0){chats.splice(ix,1);chats.unshift(cur)}view(true);g.querySelector('.msg-actions').style.opacity='';srcUI(g,src.slice(0,6));try{var _dd=window.__mzDocs;if(_dd&&_dd.length){var _ds=document.createElement('div');_ds.className='gpt-src';_ds.innerHTML='<span>من الملف:</span>'+_dd.map(function(n){return '<b>'+esc(String(n))+'</b>'}).join(' · ');g.querySelector('.msg-ai').appendChild(_ds)}window.__mzDocs=null}catch(e){};try{window.__mzMcp&&window.__mzMcp.show(g,mcpU)}catch(e){}
if(cut){var w=document.createElement('button');w.className='mz-cont';w.textContent='كمّل';w.onclick=function(){if(isTyping)return;w.remove();run(true)};g.querySelector('.msg-ai').appendChild(w)}
window.mzContinue=function(){try{if(typeof isTyping!=='undefined'&&isTyping)return false;run(true);return true}catch(e){return false}};
fu(g,f);trim();
busy(false);save();side();try{window.mzBill&&mzBill.refresh()}catch(e){}if(!cont&&cur.msgs.length===2)naming(cur)}
async function naming(c){c.title=tx(c.msgs[0]).slice(0,36)||c.title;side();
try{var r=await fetch(API,{method:'POST',headers:H(),body:JSON.stringify({model:'claude-haiku-5-5',max_tokens:30,messages:[{role:'user',content:'اكتب عنواناً من 2 إلى 5 كلمات بلغة المحادثة، بدون علامات اقتباس أو نقطة، لهذه المحادثة:\n'+tx(c.msgs[0]).slice(0,300)+'\n'+tx(c.msgs[1]).slice(0,300)}]})});
var j=await r.json();var t=j.content[0].text.trim().replace(/["«»]/g,'');if(t){c.title=t.slice(0,50);save();side()}}catch(e){save()}}
var ratio='1:1',cnt=1,sty='',mdl='fast',DIM={'1:1':[1024,1024],'16:9':[1344,768],'9:16':[768,1344],'4:3':[1152,864],'3:4':[864,1152]},STY={'واقعي':'photorealistic, ultra detailed, natural lighting, 85mm lens','أنمي':'anime style, vibrant colors, studio quality','ثلاثي الأبعاد':'3D render, soft lighting, high detail, octane','زيتي':'oil painting, rich brush strokes, museum quality','سينمائي':'cinematic still, dramatic lighting, shallow depth of field, film grain','رسم رقمي':'digital illustration, detailed concept art, polished, vivid color','ألوان مائية':'delicate watercolor painting, soft washes, paper texture','لوجو':'minimal vector logo design, clean shapes, flat colors, white background'};
function rnd(){return Math.floor(Math.random()*1e6)}
function isImg(t){return!/كود|برنامج|code|function|script|html|css/i.test(t)&&/^(ارسم|ارسمي|ولّ?د|صمّ?م|انشئ|أنشئ|generate|draw|create|make)[\s\S]{0,40}?(صورة|صوره|لوجو|شعار|image|picture|logo|illustration|poster|بوستر)/i.test(t.trim())}
/* ── image engine ── */
var MEM={},PEND={},FLY={},FAIL={},_db;
function gid(){return'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function gurl(id,p){var d=DIM[ratio];return'gem://'+id+'/'+d[0]+'/'+d[1]+'/'+ratio.replace(':','x')+'/'+encodeURIComponent(p).replace(/[()'!*]/g,function(c){return'%'+c.charCodeAt(0).toString(16).toUpperCase()})}
function gp(u){var a=u.split('/');return{id:a[2],r:(a[5]||'1x1').replace('x',':'),p:decodeURIComponent(a.slice(6).join('/'))}}
function renew(u){if(u.indexOf('gem://')!==0)return u.replace(/seed=\d+/,'seed='+rnd());var a=u.split('/');gdel(a[2]);a[2]=gid();PEND[a[2]]=1;return a.join('/')}
function gdb(){return _db||(_db=new Promise(function(res,rej){try{var q=indexedDB.open('modrek_imgs',1);q.onupgradeneeded=function(){q.result.createObjectStore('i')};q.onsuccess=function(){res(q.result)};q.onerror=function(){rej(q.error)}}catch(x){rej(x)}}))}
function gtx(mode,fn){return gdb().then(function(d){return new Promise(function(res,rej){var t=d.transaction('i',mode),r=fn(t.objectStore('i'));t.oncomplete=function(){res(r&&r.result)};t.onerror=t.onabort=function(){rej(t.error)}})})}
function gput(id,b){return gtx('readwrite',function(s){return s.put(b,id)})}
function gget(id){if(MEM[id])return Promise.resolve(MEM[id]);return gtx('readonly',function(s){return s.get(id)}).catch(function(){return null})}
function gdel(id){delete MEM[id];gtx('readwrite',function(s){return s.delete(id)}).catch(function(){})}
function b64(d,t){var s=atob(d),n=s.length,u=new Uint8Array(n);for(var i=0;i<n;i++)u[i]=s.charCodeAt(i);return new Blob([u],{type:t||'image/png'})}
function wait(ms){return new Promise(function(r){setTimeout(r,ms)})}
function gErr(msg,code,fatal){var e=new Error(msg);if(code)e.code=code;if(fatal)e.fatal=true;return e}
async function gemGen(prompt,ratio){
var last=null;
for(var at=0;at<3;at++){
var ac=new AbortController(),tm=setTimeout(function(){ac.abort()},110000);
try{
var r=await fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/images',{method:'POST',signal:ac.signal,headers:(function(){var h={'Content-Type':'application/json'};try{var t=JSON.parse(localStorage.getItem('modrek_session')).token;if(t)h.Authorization='Bearer '+t}catch(e){}return h})(),body:JSON.stringify({prompt:prompt,ratio:ratio,quality:mdl})});
var j=await r.json().catch(function(){return{}});clearTimeout(tm);
if(r.status===402){if(window.mzPaywall)mzPaywall();throw gErr('توليد الصور بأعلى جودة لمشتركين Modrek Max بس','',true)}
if(!r.ok&&window.mzLimit&&mzLimit.is(r.status,j)){var le=new Error((j.error&&j.error.message)||"حد الصور المجاني خلص النهاردة، جرب بكرة. الشات شغال عادي");le.status=429;throw le}
if(!r.ok){var er=new Error((j.error&&j.error.message)||('HTTP '+r.status));er.status=r.status;throw er}
if(j.image)return b64(j.image,j.mime||'image/jpeg');
throw gErr('لم يرجع السيرفر صورة')
}catch(e){clearTimeout(tm);if(e.name==='AbortError')e=gErr('انتهت مهلة الطلب');last=e;
if(e.status===400||e.status===413||e.status===429)throw gErr(e.message,'',true);
if(at<2){await wait(3000);continue}}}
throw last||gErr('تعذّر توليد الصورة')}
function gemMake(m){return FLY[m.id]||(FLY[m.id]=gemGen(m.p,m.r).then(function(b){return gput(m.id,b).catch(function(){MEM[m.id]=b}).then(function(){delete FLY[m.id];delete PEND[m.id];return b})},function(e){delete FLY[m.id];delete PEND[m.id];FAIL[m.id]=e.message;throw e}))}
function gemLoad(i){i.dataset.g='1';var s=i.dataset.s,m=gp(s);
gget(m.id).then(function(b){if(b)return b;if(!PEND[m.id]&&!FLY[m.id]){var e=new Error(FAIL[m.id]||'الصورة غير محفوظة على هذا الجهاز — اضغط «صورة أخرى»');e.soft=1;throw e}return gemMake(m)}).then(function(b){if(!i.isConnected||i.dataset.s!==s)return;i.src=URL.createObjectURL(b)}).catch(function(e){if(!i.isConnected||i.dataset.s!==s)return;i.classList.add('bad');i.alt=e.soft?e.message:(e.message+(e.code?'':' — اضغط «صورة أخرى»'));})}
function kick(){chat.querySelectorAll('img[data-s^="gem://"]:not(.ok):not(.bad):not([data-g])').forEach(gemLoad);if(chat.querySelector('img[data-s]:not([data-s^="gem://"]):not(.ok):not(.bad)[src]'))return;var n=chat.querySelector('img[data-s]:not([data-s^="gem://"]):not(.ok):not(.bad):not([src])');if(!n)return;n.referrerPolicy='no-referrer';n.src=pk(n.dataset.s);setTimeout(function(){if(!n.classList.contains('ok')&&!n.classList.contains('bad')&&n.isConnected){n.classList.add('bad');n.alt='انتهت المهلة — اضغط صورة أخرى';kick()}},150000)}
chat.addEventListener('load',function(e){var i=e.target;if(i.tagName==='IMG'&&i.dataset.s){i.classList.add('ok');kick()}},true);
function PK(){try{return localStorage.getItem('modrek_poll_key')||''}catch(e){return''}}
function pk(u){var k=PK();if(!k)return u;u=u.replace('https://image.pollinations.ai/prompt/','https://gen.pollinations.ai/image/');if(u.indexOf('key=')<0)u+='&key='+encodeURIComponent(k);return u}
var askedK=false,DL=[5000,16000,16000];
chat.addEventListener('error',function(e){var i=e.target;if(i.tagName!=='IMG'||!i.dataset.s)return;if(i.dataset.s.indexOf('gem://')===0){if(!i.classList.contains('bad')){i.classList.add('bad');i.alt='تعذّر عرض الصورة — اضغط «صورة أخرى»'}return}var n=+i.dataset.r||0;
if(n<DL.length){i.dataset.r=n+1;setTimeout(function(){if(!i.isConnected||i.classList.contains('ok'))return;var u=i.dataset.s.replace(/seed=\d+/,'seed='+rnd());if(n+1>=2)u=u.replace('model=flux','model=turbo');i.src=pk(u)},DL[n])}
else{i.classList.add('bad');i.alt='تعذّر توليد الصورة — اضغط صورة أخرى';kick();
}},true);
async function genImage(text){busy(true);var g=addAI(null),bub=g.querySelector('.msg-bubble-ai'),p=text;g.querySelector('.msg-actions').remove();
bub.innerHTML='<p style="color:#9b9b9b">🎨 بحسّن وصف الصورة وبرسمها بجودة '+(mdl==='ultra'?'فائقة':mdl==='pro'?'احترافية':'سريعة')+'… (ممكن تاخد 10–20 ثانية)</p>';chat.scrollTop=chat.scrollHeight;
if(getApiKey()){try{var prev=cur.msgs.slice(-5,-1).map(function(m){return m.role+': '+tx(m).slice(0,300)}).join('\n');
var r=await fetch(API,{method:'POST',headers:H(),body:JSON.stringify({model:'claude-haiku-5-5',max_tokens:300,system:'حوّل طلب المستخدم إلى وصف إنجليزي مفصّل لتوليد صورة (الموضوع، الأسلوب، الإضاءة، التكوين، الجودة) في سطر واحد فقط وبدون أي كلام آخر. إذا كان الطلب تعديلاً على صورة سابقة فادمج التعديل مع وصفها السابق الموجود في المحادثة.',messages:[{role:'user',content:(prev?'المحادثة السابقة:\n'+prev+'\n\n':'')+'الطلب: '+text}]})});
var j=await r.json();if(j.content&&j.content[0].text)p=j.content[0].text.trim().replace(/^["']|["']$/g,'')}catch(e){}}
p=p.slice(0,450);var full=p+(sty?', '+STY[sty]:''),im=[];for(var i=0;i<cnt;i++){var id=gid();PEND[id]=1;im.push('![صورة]('+gurl(id,full)+')')};
var m={role:'assistant',content:'🎨 '+p+'\n\n'+im.join(' ')};cur.msgs.push(m);
bub.innerHTML=md(m.content);kick();trim();busy(false);save();side();if(cur.msgs.length===2)naming(cur)}
function dlImg(im){var u=im.src,k=/c=1/.test(u)?.92:1;fetch(u).then(function(r){return r.blob()}).then(function(b){return createImageBitmap(b)}).then(function(bm){var c=document.createElement('canvas');c.width=bm.width;c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0);c.toBlob(function(bl){var a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download='modrek-'+Date.now()+'.png';a.click()},'image/png')}).catch(function(){window.open(u,'_blank')})}
var LB=document.createElement('div');LB.id='gpt-lb';document.body.appendChild(LB);LB.onclick=function(){LB.style.display='none';LB.innerHTML=''};
function lb(f){var r=f.style.aspectRatio.split('/'),c=f.cloneNode(true);c.style.cssText='width:min(92vw,'+(80*parseFloat(r[0])/parseFloat(r[1]))+'vh);aspect-ratio:'+f.style.aspectRatio+';cursor:zoom-out';LB.innerHTML='';LB.appendChild(c);var d=document.createElement('button');d.className='gpt-lbdl';d.textContent='⬇ تحميل الصورة';d.onclick=function(ev){ev.stopPropagation();var im=f.querySelector('img');if(im)dlImg(im)};LB.appendChild(d);LB.style.display='flex'}
chat.addEventListener('click',function(e){var b=e.target.closest('.gpt-ia button');
if(!b){var f=e.target.closest('.gpt-img .fr');if(f&&f.querySelector('img.ok'))lb(f);return}
var im=b.closest('.gpt-img').querySelector('img');if(b.dataset.a==='dl'){dlImg(im);return}
var old=im.dataset.s,nu=renew(old),g=b.closest('.msg-group'),gs=[].filter.call(chat.querySelectorAll('.msg-group'),function(x){return x.querySelector('.msg-bubble-ai')}),m=cur&&cur.msgs.filter(function(x){return x.role==='assistant'})[gs.indexOf(g)];
if(/^blob:/.test(im.src))URL.revokeObjectURL(im.src);im.classList.remove('ok','bad');delete im.dataset.r;delete im.dataset.g;im.dataset.s=nu;im.removeAttribute('src');kick();if(m){m.content=m.content.split(old).join(nu);save()}});
window.sendMessage=async function(){
if(isTyping){currentAbortController&&currentAbortController.abort();return}
var text=field.value.trim();if(!getApiKey()&&mode!=='image'&&!isImg(text)){return}
if(!text&&!att.length)return;if(window.mzBill&&mzBill.blocked()){mzBill.wall();return}var w=$('#welcomeScreen');if(w)w.remove();if(!cur)startChat();
if(!att.length&&(mode==='image'||(mode==='chat'&&isImg(text)))){field.value='';field.style.height='auto';cur.msgs.push({role:'user',content:text});addUser(cur.msgs[cur.msgs.length-1],cur.msgs.length-1);chat.scrollTop=chat.scrollHeight;side();return genImage(text)}
var content=text,files=att.map(function(a){return a.name});
if(att.length)content=att.map(function(a){return a.img?{type:'image',source:{type:'base64',media_type:a.type,data:a.data}}:a.pdf?{type:'document',source:{type:'base64',media_type:'application/pdf',data:a.data}}:{type:'text',text:(a.docId?'[ملف مرفوع: '+a.name+' — اتسأل عليه من فهرس الملفات]':'[ملف: '+a.name+']\n'+a.data+'\n[نهاية الملف]')}}).concat([{type:'text',text:text||'حلّل المرفقات'}]);
window.__mzSendDocs=att.filter(function(a){return a.docId}).map(function(a){return a.docId});att=[];drawAtt();cur.msgs.push({role:'user',content:content,files:files});addUser(cur.msgs[cur.msgs.length-1],cur.msgs.length-1);
field.value='';field.style.height='auto';var cc=$('#charCount');if(cc)cc.textContent='0 / 4000';chat.scrollTop=chat.scrollHeight;side();await run()};
window.regenLast=function(){if(isTyping||!cur||cur.msgs.length<2||cur.msgs[cur.msgs.length-1].role!=='assistant')return;cur.msgs.pop();var g=chat.querySelectorAll('.msg-group');g[g.length-1].remove();run()};
window.newChat=function(){if(isTyping)return;cur=null;conversationHistory=[];chat.innerHTML=WEL;att=[];drawAtt();side();field.focus()};
window.addHistory=function(){};
chat.addEventListener('click',function(e){var b=e.target.closest('.gpt-edit');if(!b||isTyping)return;var i=+b.dataset.i,t=tx(cur.msgs[i]);cur.msgs.length=i;load(cur);field.value=t;autoResize(field);field.focus()});
/* ── Real modes / feedback ── */
var NAMES={chat:'محادثة',deep:'بحث معمق',explore:'استكشاف بالويب',image:'توليد صور',code:'مساعد الكود',docs:'تحليل المستندات',translate:'ترجمة',data:'تحليل البيانات',write:'كتابة إبداعية'};
var pill=document.createElement('div');pill.className='gpt-mode';pill.style.display='none';box.insertAdjacentElement('beforebegin',pill);
function chips(items,get,setf){var d=document.createElement('div');d.className='gpt-g';items.forEach(function(it){var b=document.createElement('button');b.className='gpt-r'+(String(get())===String(it[0])?' on':'');b.textContent=it[1];b.onclick=function(){setf(it[0]);[].forEach.call(d.children,function(x){x.classList.toggle('on',x===b)})};d.appendChild(b)});pill.appendChild(d)}
function imgOpts(){chips([['1:1','1:1'],['4:3','4:3'],['3:4','3:4'],['16:9','16:9'],['9:16','9:16']],function(){return ratio},function(v){ratio=v});chips([[1,'×1'],[2,'×2'],[4,'×4']],function(){return cnt},function(v){cnt=+v});chips([['','بدون أسلوب'],['واقعي','واقعي'],['أنمي','أنمي'],['ثلاثي الأبعاد','3D'],['زيتي','زيتي'],['سينمائي','سينمائي'],['رسم رقمي','رسم رقمي'],['ألوان مائية','مائي'],['لوجو','لوجو']],function(){return sty},function(v){sty=v});chips([['fast','سريع'],['pro','احترافي Pro'],['ultra','فائق الجودة Max']],function(){return mdl},function(v){if(v!=='fast'&&window.mzGate&&!mzGate(v==='ultra'?'max':'pro'))return;mdl=v})}
function setMode(m){if(m==='voice'||m==='audio'){document.querySelector('.gpt-voice').click();return}mode=NAMES[m]?m:'chat';pill.style.display=mode==='chat'?'none':'flex';pill.innerHTML='<span>'+NAMES[mode]+'</span><button title="إلغاء">×</button>';pill.querySelector('button').onclick=function(){setMode('chat')};
if(mode==='image')imgOpts();
document.querySelectorAll('.nav-item').forEach(function(n){var o=n.getAttribute('onclick')||'';n.classList.toggle('active',o.indexOf("setNav(this,'"+mode+"')")>-1)});
if(mode==='docs'||mode==='data'){fi.accept='.pdf,image/*,.txt,.md,.csv,.json,.xml,.log';fi.click()}field.focus()}
window.setNav=function(el,m){setMode(m)};window.setFeatMode=function(m){setMode(m);closeFeatMenu()};
window.fb=function(b,v){var g=b.closest('.msg-group'),gs=[].filter.call(chat.querySelectorAll('.msg-group'),function(x){return x.querySelector('.msg-bubble-ai')}),m=cur&&cur.msgs.filter(function(x){return x.role==='assistant'})[gs.indexOf(g)];if(!m)return;
var o=m.fb||0;m.fb=o===v?0:v;try{analyticsData.likes+=(m.fb===1?1:0)-(o===1?1:0);saveAnalyticsData()}catch(e){}paint(g,m.fb);save();showToast(m.fb===1?'👍 تم تسجيل تقييمك':m.fb===-1?'👎 تم تسجيل ملاحظتك':'تم إلغاء التقييم')};
document.addEventListener('click',function(e){var b=e.target.closest('.me-feat-btn');if(b&&b.textContent.indexOf('تحليل صورة')>-1){e.stopImmediatePropagation();e.preventDefault();fi.accept='image/*';fi.click();showToast('📎 اختار صورة وهترفقها في المحادثة')}},true);
/* ── Model picker ── */
var ms=$('.model-select'),tbar=$('.topbar'),menu=null;
function lbl(){var m=MODELS.filter(function(x){return x[0]===model})[0]||MODELS[0];document.documentElement.toggleAttribute('data-max',model==='claude-opus-5-5'&&!(window.mzCanMax&&!mzCanMax()));ms.querySelector('span').textContent=m[1];if(window.mzSetModel)window.mzSetModel(m[1]);field.placeholder='اكتب رسالتك'} 
function switchModel(id){if(id===model)return;if(tierBusy(id)){if(window.showToast)showToast('الفئة دي مش مهيأة دلوقتي — جرّب فئة تانية');return}if(id==='claude-opus-5-5'&&window.mzCanMax&&!mzCanMax()){if(window.mzPaywall)window.mzPaywall();return}if(isTyping){showToast('استنى لما الرد الحالي يخلص');return}
save();model=id;localStorage.setItem(MK,model);loadChats();lbl();window.newChat();
}
window.mzSyncMax=function(){if(model==='claude-opus-5-5'&&window.mzCanMax&&!mzCanMax()){model=MODELS[0][0];localStorage.setItem(MK,model);try{loadChats()}catch(e){}}lbl()};
ms.onclick=function(e){e.stopPropagation();if(menu){menu.remove();menu=null;return}menu=document.createElement('div');menu.className='gpt-menu';
MODELS.forEach(function(m){var b=document.createElement('button');var off=tierBusy(m[0]);if(off){b.style.opacity='.45';b.innerHTML='<span><b>'+m[1]+'</b><small>Not configured</small></span><i></i>';b.onclick=function(){menu.remove();menu=null;if(window.showToast)showToast('الفئة دي مش مهيأة دلوقتي — جرّب فئة تانية')};menu.appendChild(b);return}b.innerHTML='<span><b>'+m[1]+'</b><small>'+m[2]+'</small></span><i>'+(m[0]===model?'✓':(m[0]==='claude-opus-5-5'&&window.mzCanMax&&!mzCanMax()?'🔒':''))+'</i>';b.onclick=function(){menu.remove();menu=null;switchModel(m[0])};menu.appendChild(b)});tbar.appendChild(menu)};
document.addEventListener('click',function(){if(menu){menu.remove();menu=null}});lbl();
/* فئات الرد المتاحة دلوقتي: الفئة اللي مفيهاش موديل متاح بتظهر Not configured ومبتختارش. */
function tierBusy(id){var t=(PROFILES[id]||{}).tier;return !!(t&&TIER_OK[t]===false)}
function loadTiers(){try{fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/models',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j||!Array.isArray(j.tiers))return;TIER_OK={};j.tiers.forEach(function(t){TIER_OK[t.id]=!!t.available});if(tierBusy(model)&&window.showToast)showToast('فئة الرد دي مش مهيأة دلوقتي — اختار فئة تانية')}).catch(function(){})}catch(e){}}
loadTiers();setInterval(loadTiers,300000);
/* ── Attachments ── */
var fi=document.createElement('input');fi.type='file';fi.multiple=true;fi.hidden=true;document.body.appendChild(fi);
var ae=document.createElement('div');ae.className='gpt-att';ae.style.display='none';box.insertAdjacentElement('beforebegin',ae);
function drawAtt(){ae.style.display=att.length?'flex':'none';ae.innerHTML='';
  att.forEach(function(a,i){
    var d=document.createElement('div');
    var face=a.img?'<img src="data:'+a.type+';base64,'+a.data+'">':(a.state==='up'?'⏳':(a.state==='err'?'⚠️':'📄'));
    var tail=a.state==='up'?' بيتحمّل…':(a.state==='err'?' '+esc(String(a.why||'').slice(0,40)):(a.chunks?' · '+a.chunks+' قطعة':''));
    d.innerHTML=face+'<span>'+esc(a.name.slice(0,24))+esc(tail)+'</span><button class="gpt-rm">×</button>';
    d.querySelector('button').onclick=function(){
      if(a.docId){var t=tok();if(t)fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/files/'+encodeURIComponent(a.docId),{method:'DELETE',headers:{Authorization:'Bearer '+t}}).catch(function(){})}
      att.splice(i,1);drawAtt()};
    ae.appendChild(d)})}
var DOCEXT=/\.(txt|md|markdown|csv|tsv|json|html?|log)$/i;
function tok(){try{return (JSON.parse(localStorage.getItem('modrek_session')||'{}').token)||''}catch(e){return ''}}
/* ملف نصي بيتنشر للسيرفر عشان يتفهرس ويبقى قابل للسؤال، والصورة/PDF بتفضل في المتصفح زي الأول. */
function addFile(f){var pdf=f.type==='application/pdf',img=/^image\//.test(f.type);
  if(img||pdf){if(f.size>5e6){showToast('⚠️ الملف كبير أوي: '+f.name);return}
    var r0=new FileReader();r0.onload=function(){att.push({name:f.name||'image.png',type:f.type,img:img,pdf:pdf,data:r0.result.split(',')[1]});drawAtt()};r0.readAsDataURL(f);return}
  if(!DOCEXT.test(f.name||'')){showToast('الصيغة دي مش مدعومة — المسموح: txt, md, csv, json, html');return}
  if(f.size>2e5){showToast('⚠️ الملف كبير أوي (الحد ٢٠٠ ألف حرف): '+f.name);return}
  var r=new FileReader();
  r.onload=function(){
    var item={name:f.name,type:f.type,text:String(r.result||''),state:'up'};att.push(item);drawAtt();
    var t=tok();
    if(!t){item.state='err';item.why='محتاج تسجل دخول عشان ترفع ملف';drawAtt();return}
    fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/files',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+t},body:JSON.stringify({name:f.name,mime:f.type||'text/plain',text:item.text})})
      .then(function(x){return x.json().then(function(j){return {ok:x.ok,j:j}})})
      .then(function(o){ if(o.ok&&o.j&&o.j.id){item.state='ok';item.docId=o.j.id;item.chunks=o.j.chunks} else {item.state='err';item.why=(o.j&&o.j.error&&o.j.error.message)||'الرفع فشل'} drawAtt() })
      .catch(function(){item.state='err';item.why='مقدرناش نوصل للسيرفر';drawAtt()});
  };
  r.readAsText(f)}
fi.onchange=function(){[].forEach.call(fi.files,addFile);fi.value=''};
$('#featMenu').addEventListener('click',function(e){var b=e.target.closest('.feat-popup-btn');if(!b||b.textContent.indexOf('رفع')<0)return;e.stopPropagation();e.preventDefault();fi.accept=b.textContent.indexOf('صورة')>-1?'image/*':'.pdf,.txt,.md,.csv,.json,.js,.py,.html,.css,.xml,.log,.ts,.java,.c,.cpp,.sql';fi.click();closeFeatMenu()},true);
field.addEventListener('paste',function(e){var f=e.clipboardData&&e.clipboardData.files;if(f&&f.length){e.preventDefault();[].forEach.call(f,addFile)}});
/* ── Shortcuts ── */
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();sq.focus()}
else if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='o'){e.preventDefault();newChat()}
else if(e.key==='Escape'&&isTyping)currentAbortController.abort()});
/* ═══ v12 features ═══ */
var TEMP=false,mzMenu=null,CIK='modrek_ci',THK='modrek_theme',FSK='modrek_fs';
function ciGet(){try{return JSON.parse(localStorage.getItem(CIK)||'{}')}catch(e){return{}}}
function ciText(){var c=ciGet(),x='';if(c.about)x+='\n- عن المستخدم: '+String(c.about).slice(0,1500);if(c.style)x+='\n- أسلوب الرد المطلوب: '+String(c.style).slice(0,1500);return x?'\n[تعليمات المستخدم المخصصة — التزم بها ما لم تتعارض مع الصدق أو السلامة]'+x:''}
function dl(n,txt,ty){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:ty||'text/plain;charset=utf-8'}));a.download=n;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)}
function chatMD(c){return'# '+c.title+'\n\n'+c.msgs.map(function(m){return(m.role==='user'?'**أنت:**\n\n':'**مُدرِك:**\n\n')+tx(m)}).join('\n\n---\n\n')}
function slug(x){return(x||'chat').replace(/[\\\/:*?"<>|\s]+/g,'-').slice(0,40)}
function closeMz(){if(mzMenu){mzMenu.remove();mzMenu=null}}
function chatMenu(btn,c){closeMz();var m=document.createElement('div');m.className='mz-menu';
[[c.pin?'إلغاء التثبيت':'تثبيت',function(){c.pin=!c.pin;save();side()}],
['إعادة تسمية',function(){var v=prompt('اسم المحادثة',c.title);if(v&&v.trim()){c.title=v.trim().slice(0,60);save();side()}}],
['نسخ المحادثة',function(){navigator.clipboard.writeText(chatMD(c)).then(function(){showToast('اتنسخت المحادثة')})}],
['تصدير Markdown',function(){dl('modrek-'+slug(c.title)+'.md',chatMD(c),'text/markdown;charset=utf-8')}],
['حذف',function(){if(!confirm('حذف هذه المحادثة؟'))return;chats=chats.filter(function(x){return x!==c});if(window.__tomb)window.__tomb(c.id);save();if(cur===c)newChat();else side()},1]
].forEach(function(it){var b=document.createElement('button');b.textContent=it[0];if(it[2])b.className='bad';b.onclick=function(){closeMz();it[1]()};m.appendChild(b)});
document.body.appendChild(m);var r=btn.getBoundingClientRect();m.style.top=Math.max(8,Math.min(r.bottom+4,innerHeight-m.offsetHeight-8))+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';mzMenu=m}
document.addEventListener('click',function(e){if(mzMenu&&!e.target.closest('.mz-menu'))closeMz()},true);
document.addEventListener('scroll',closeMz,true);
/* read aloud */
var tts=window.speechSynthesis,ttsBtn=null;
function stopTTS2(){if(window.mzTTS)try{mzTTS.stop()}catch(e){}if(tts)try{tts.cancel()}catch(e){}if(ttsBtn){ttsBtn.classList.remove('on');ttsBtn=null}}
window.speakMsg=function(b){if(window.mzGate&&!mzGate('pro'))return
if(!tts&&!window.mzTTS){showToast('المتصفح بتاعك مش بيدعم القراءة بالصوت');return}if(ttsBtn===b){stopTTS2();return}stopTTS2();
var c=b.closest('.msg-group').querySelector('.msg-bubble-ai').cloneNode(true);c.querySelectorAll('.code-block,pre,table,.gpt-cursor,.gpt-img,.gpt-svg,.gpt-src,.gpt-fu').forEach(function(x){x.remove()});
var x=c.textContent.replace(/\s+/g,' ').trim();if(!x)return;
var ar=/[\u0600-\u06FF]/.test(x),vs=tts?tts.getVoices().filter(function(v){return ar?/^ar/i.test(v.lang):/^en/i.test(v.lang)}):[],v=vs.filter(function(v){return/EG/i.test(v.lang)})[0]||vs[0];
var parts=(x.match(/[^.!?؟…،]+[.!?؟…،]*\s*/g)||[x]).reduce(function(a,p){if(a.length&&(a[a.length-1]+p).length<170)a[a.length-1]+=p;else a.push(p);return a},[]);
ttsBtn=b;b.classList.add('on');var i=0;
function utterOld(p,cb){if(!tts){cb();return}var u=new SpeechSynthesisUtterance(p);if(v){u.voice=v;u.lang=v.lang}else u.lang=ar?'ar-SA':'en-US';u.onend=cb;u.onerror=cb;tts.speak(u)}
(function nx(){if(ttsBtn!==b)return;if(i>=parts.length){stopTTS2();return}
var p=parts[i++],par=/[\u0600-\u06FF]/.test(p);
if(window.mzTTS){mzTTS.speak(p,par,nx,function(done){utterOld(p,done)})}else utterOld(p,nx)})()};
window.copyMsg=function(b){var bub=b.closest('.msg-group').querySelector('.msg-bubble-ai');navigator.clipboard.writeText(bub?bub.innerText:'').then(function(){b.classList.add('ok');setTimeout(function(){b.classList.remove('ok')},1500);showToast('تم النسخ')})};
/* scroll-to-bottom */
var sd=document.createElement('button');sd.className='mz-sd';sd.title='إلى الأسفل';sd.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12l7 7 7-7"/></svg>';
sd.onclick=function(){chat.scrollTo({top:chat.scrollHeight,behavior:'smooth'})};$('.input-area').appendChild(sd);
chat.addEventListener('scroll',function(){sd.classList.toggle('show',chat.scrollHeight-chat.scrollTop-chat.clientHeight>240)},{passive:true});
/* temporary chat */
var tb=document.createElement('button');tb.className='icon-btn mz-temp-btn';tb.title='محادثة مؤقتة';
tb.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 3"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>';
$('.topbar-actions').insertBefore(tb,$('.topbar-actions').firstChild);
function setTemp(v){TEMP=!!v;tb.classList.toggle('on',TEMP);document.body.classList.toggle('mz-temp',TEMP)}
tb.onclick=function(){if(isTyping){showToast('استنى لما الرد الحالي يخلص');return}setTemp(!TEMP);newChat();showToast(TEMP?'محادثة مؤقتة: لن تُحفظ في السجل':'عدت إلى المحادثات المحفوظة')};
/* welcome: greeting + per-model suggestions + draft */
var SUG={'claude-sonnet-5-5':['اكتب لي بريداً رسمياً لطلب إجازة','اشرح لي التضخم بمثال من الحياة اليومية','جهّز لي خطة مذاكرة لمدة أسبوع','قارن بين شراء سيارة جديدة ومستعملة'],
'claude-opus-5-5':['حلّل مزايا وعيوب بدء مشروع صغير برأس مال محدود','قارن بين الذهب والعقار كوسيلة ادخار طويلة المدى','ساعدني أقيّم قراراً مهنياً صعباً: ','ضع إطاراً لاختيار التخصص الجامعي المناسب'],
'claude-haiku-5-5':['ما الفرق بين «إنّ» و«أنّ»؟','ترجم للإنجليزية: صباح الخير','اقترح عنواناً قصيراً لمنشور عن القهوة','كم دقيقة في 3.5 ساعة؟'],
'modrek-code':['اكتب API بسيط بـ Node.js وExpress مع JWT','ساعدني أصلح هذا الخطأ: ','صمّم قاعدة بيانات لمتجر إلكتروني','راجع هذا الكود وحسّنه: ']};
function greet(){var h=new Date().getHours(),n='';try{n=(JSON.parse(localStorage.getItem('modrek_session')||'{}').name||'').split(' ')[0].trim()}catch(e){}var hello=(h>=5&&h<12?'صباح الخير':'مساء الخير');if(window.__mzAdmin){var A=String.fromCharCode(0x2066),Z=String.fromCharCode(0x2069);return hello+(n?' يا '+A+n+Z:' يا مدير')+'، النظام تحت أمرك 👑'}if(!n)return hello+'… بماذا تفكّر اليوم؟';var ar=/[\u0600-\u06FF]/.test(n);var L=String.fromCharCode(0x2066),P=String.fromCharCode(0x2069);return hello+' '+L+n+P+'… بماذا تفكّر اليوم؟'}
function DK(){return'modrek_draft_'+model}
function decorate(){document.documentElement.style.setProperty('--mz-greet',JSON.stringify(TEMP?'محادثة مؤقتة':greet()));var w=$('#welcomeScreen');if(!w)return;

if(TEMP&&!w.querySelector('.mz-note')){var n=document.createElement('div');n.className='mz-note';n.textContent='لن تظهر هذه المحادثة في سجلك ولن تُحفظ على جهازك.';w.appendChild(n)}
if(!field.value){try{var dr=localStorage.getItem(DK());if(dr){field.value=dr;autoResize(field)}}catch(e){}}}
var _nc=window.newChat;window.newChat=function(){if(isTyping)return;stopTTS2();_nc();decorate()};
var _sm=window.sendMessage;window.sendMessage=function(){var r=_sm.apply(this,arguments);if(!field.value){try{localStorage.removeItem(DK())}catch(e){}}return r};
field.addEventListener('input',function(){try{if(field.value)localStorage.setItem(DK(),field.value);else localStorage.removeItem(DK())}catch(e){}});
/* drag & drop files */
var mn=$('.main');['dragenter','dragover'].forEach(function(ev){mn.addEventListener(ev,function(e){if(e.dataTransfer&&[].indexOf.call(e.dataTransfer.types||[],'Files')>-1){e.preventDefault();mn.classList.add('mz-drop')}})});
mn.addEventListener('dragleave',function(e){if(!mn.contains(e.relatedTarget))mn.classList.remove('mz-drop')});
mn.addEventListener('drop',function(e){mn.classList.remove('mz-drop');if(e.dataTransfer&&e.dataTransfer.files.length){e.preventDefault();[].forEach.call(e.dataTransfer.files,addFile)}});
/* settings */
function applyTheme(x){document.documentElement.dataset.theme=x==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):x}
try{matchMedia('(prefers-color-scheme: light)').addEventListener('change',function(){if((localStorage.getItem(THK)||'dark')==='system')applyTheme('system')})}catch(e){}
function allData(){save();var d={app:'modrek',v:20,ts:Date.now(),chats:{},ci:ciGet()};MODELS.forEach(function(m){try{d.chats[m[0]]=JSON.parse(localStorage.getItem(K+'_'+m[0])||'[]')}catch(e){d.chats[m[0]]=[]}});return d}
function importData(txt){if(isTyping){showToast('استنى لما الرد الحالي يخلص');return}var d;try{d=JSON.parse(txt)}catch(e){showToast('الملف ده مش صالح');return}if(!d||d.app!=='modrek'||!d.chats){showToast('الملف ده مش نسخة احتياطية من مُدرِك');return}save();var n=0;
MODELS.forEach(function(m){var inc=d.chats[m[0]];if(!Array.isArray(inc))return;var key=K+'_'+m[0],old=[];try{old=JSON.parse(localStorage.getItem(key)||'[]')}catch(e){}var ids={};old.forEach(function(c){ids[c.id]=1});
inc.forEach(function(c){if(c&&c.id&&Array.isArray(c.msgs)&&!ids[c.id]){old.push({id:''+c.id,title:''+(c.title||'محادثة').slice(0,60),ts:+c.ts||Date.now(),pin:!!c.pin||undefined,msgs:c.msgs.filter(function(x){return x&&(x.role==='user'||x.role==='assistant')&&typeof x.content==='string'}).map(function(x){return{role:x.role,content:x.content}})});n++}});
old.sort(function(a,b){return b.ts-a.ts});try{localStorage.setItem(key,JSON.stringify(old.slice(0,100)))}catch(e){}});
if(d.ci&&!localStorage.getItem(CIK))try{localStorage.setItem(CIK,JSON.stringify({about:String(d.ci.about||'').slice(0,1500),style:String(d.ci.style||'').slice(0,1500)}))}catch(e){}
loadChats();window.newChat();side();showToast(n?'تم استيراد '+n+' محادثة':'لا توجد محادثات جديدة للاستيراد')}
var SETHTML='<div class="mz-panel" role="dialog" aria-label="الإعدادات"><div class="mz-ph"><b>الإعدادات</b><button class="mz-x" title="إغلاق">×</button></div>'
+'<div class="mz-sec"><h4>المظهر</h4><div class="mz-seg" data-k="theme"><button data-v="system">تلقائي</button><button data-v="dark">داكن</button><button data-v="light">فاتح</button></div></div>'
+'<div class="mz-sec"><h4>حجم الخط</h4><div class="mz-seg" data-k="fs"><button data-v="15">صغير</button><button data-v="16">متوسط</button><button data-v="18">كبير</button></div></div>'
+'<div class="mz-sec"><h4>تعليمات مخصصة</h4><p>تُرسل مع كل محادثة جديدة وقديمة لتخصيص الردود.</p><label>ماذا تحب أن يعرف مُدرِك عنك؟</label><textarea id="mzAbout" maxlength="1500" rows="3" placeholder="مثال: أنا طالب هندسة في القاهرة وأحب الشرح بأمثلة عملية"></textarea><label>كيف تفضّل أن يكون الرد؟</label><textarea id="mzStyle" maxlength="1500" rows="3" placeholder="مثال: ردود مختصرة ومباشرة بالعامية المصرية"></textarea><button class="mz-btn" data-a="ci">حفظ التعليمات</button></div>'
+'<div class="mz-sec"><h4>البيانات</h4><div class="mz-row"><button class="mz-btn" data-a="exp">تصدير نسخة احتياطية</button><button class="mz-btn" data-a="imp">استيراد نسخة</button><button class="mz-btn bad" data-a="clr">حذف كل المحادثات</button></div><input type="file" accept="application/json,.json" hidden id="mzImp"></div>'
+'<div class="mz-sec"><h4>الحساب</h4><div class="mz-row"><button class="mz-btn" data-a="out">تسجيل الخروج</button><button class="mz-btn bad" data-a="outall">تسجيل الخروج من كل الأجهزة</button></div><p class="mz-kb">لو حسّيت إن حد تاني داخل حسابك، ده بيقفل كل الجلسات فورًا — على الموبايل والكمبيوتر وأي جهاز تاني.</p></div>'
+'<div class="mz-sec"><h4>اختصارات</h4><p class="mz-kb"><span>Ctrl+K</span> بحث في المحادثات &nbsp; <span>Ctrl+Shift+O</span> محادثة جديدة &nbsp; <span>Ctrl+,</span> الإعدادات &nbsp; <span>Esc</span> إيقاف الرد</p></div></div>';
function segMark(o){var th=localStorage.getItem(THK)||'dark',fs=localStorage.getItem(FSK)||'16';o.querySelectorAll('.mz-seg').forEach(function(g){var cur2=g.dataset.k==='theme'?th:fs;g.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.v===cur2)})})}
window.openSettings=function(){var o=$('#mzSet');if(!o){o=document.createElement('div');o.id='mzSet';o.className='mz-ov';o.innerHTML=SETHTML;document.body.appendChild(o);
o.addEventListener('click',function(e){if(e.target===o||e.target.closest('.mz-x')){o.classList.remove('open');return}
var sg=e.target.closest('.mz-seg button');if(sg){var k=sg.parentNode.dataset.k,v=sg.dataset.v;try{localStorage.setItem(k==='theme'?THK:FSK,v)}catch(x){}if(k==='theme')applyTheme(v);else document.documentElement.style.setProperty('--mz-fs',v+'px');segMark(o);return}
var ac=e.target.closest('[data-a]');if(!ac)return;var a=ac.dataset.a;
if(a==='ci'){try{localStorage.setItem(CIK,JSON.stringify({about:$('#mzAbout').value.trim(),style:$('#mzStyle').value.trim()}))}catch(x){}showToast('اتحفظت التعليمات')}
else if(a==='exp'){dl('modrek-backup-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(allData()),'application/json')}
else if(a==='imp')$('#mzImp').click();
else if(a==='clr'){if(isTyping){showToast('استنى لما الرد الحالي يخلص');return}if(!confirm('حذف كل المحادثات في جميع النماذج؟ لا يمكن التراجع.'))return;if(window.__tombAll)window.__tombAll();MODELS.forEach(function(m){localStorage.removeItem(K+'_'+m[0])});chats=[];window.newChat();side();showToast('اتمسحت المحادثات')}

else if(a==='out'){if(typeof modrekLogout==='function')modrekLogout()}
else if(a==='outall'){if(!confirm('تسجيل الخروج من كل الأجهزة؟ أي جلسة تانية هتتقفل فورًا.'))return;
 var tk='';try{tk=JSON.parse(localStorage.getItem('modrek_session')||'{}').token||''}catch(x){}
 var fin=function(){try{localStorage.removeItem('modrek_session')}catch(x){};location.reload()};
 if(!tk)return fin();
 fetch('https://modrek-ai.shenoudaemadofficialpage.workers.dev/account/logout-all',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tk},body:'{}'}).then(fin,fin)}});
$('#mzImp').addEventListener('change',function(e){var f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>8e6){showToast('الملف كبير أوي');return}var r=new FileReader();r.onload=function(){importData(String(r.result))};r.readAsText(f)})}
var c=ciGet();$('#mzAbout').value=c.about||'';$('#mzStyle').value=c.style||'';segMark(o);o.classList.add('open')};
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key===','){e.preventDefault();openSettings()}else if(e.key==='Escape'){var o=$('#mzSet');if(o&&o.classList.contains('open'))o.classList.remove('open');closeMz()}});
decorate();

side();
window.__loadChats=loadChats;window.__side=side;
})();
