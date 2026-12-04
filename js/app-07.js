
// Project requests become real files in the project panel, a running preview and
// a ZIP, not a code block in the chat. The chat answer stays short.
(function(){
  var THING=/(موقع|سايت|صفحة|لاندنج|تطبيق|أبليكيشن|ابليكيشن|لعبة|سكريبت|برنامج|بورتيفوليو|لوحة|متجر|app|site|website|landing|game|script|dashboard)/i;
  var MAKE=/(اعمل|أعمل|اعملي|ابني|ابنِ|انشئ|أنشئ|انشاء|إنشاء|سوي|سوّي|جهز|جهّز|صمم|صمّم|build|create|make|generate)/i;
  window.mzBuildIntent=function(t){ t=String(t||''); return MAKE.test(t)&&THING.test(t) };
  function parseFiles(txt){
    var out=[], re=/<<<FILE:\s*([^\n>]+?)\s*>>>([\s\S]*?)(?:<<<END>>>|$)/g, m;
    while((m=re.exec(txt))){
      var name=m[1].trim().replace(/^\.?\//,'');
      var body=m[2].replace(/^\n/,'');
      if(name&&body.trim()) out.push({n:name,t:body});
    }
    return out;
  }
  function build(files,summary){
    var n=window.mzProjLoad?window.mzProjLoad(files,{open:true,preview:true}):0;
    return n;
  }
  function card(files,summary){
    var wrap=document.createElement('div');
    wrap.className='mz-build-card';
    wrap.style.cssText='border:1px solid rgba(201,168,106,.35);border-radius:14px;padding:12px;margin:8px 0;background:rgba(201,168,106,.06)';
    var h=document.createElement('div');
    h.style.cssText='font-weight:600;margin-bottom:6px;color:#f0d9a0';
    h.textContent='المشروع اتبنى: '+files.length+' ملف';
    wrap.appendChild(h);
    var ul=document.createElement('div');
    ul.style.cssText='font-size:12px;opacity:.8;direction:ltr;text-align:left;margin-bottom:10px';
    ul.textContent=files.map(function(f){return f.n}).join(' · ');
    wrap.appendChild(ul);
    if(summary){var p=document.createElement('div');p.style.cssText='font-size:13px;margin-bottom:10px';p.textContent=summary;wrap.appendChild(p)}
    var main=files.filter(function(f){return /\.html?$/i.test(f.n)})[0];
    if(main&&main.t.indexOf('</html>')<0){var wn=document.createElement('div');
      wn.style.cssText='font-size:12px;color:#e0b36a;margin-bottom:8px';
      wn.textContent='الملف ممكن يكون ناقص (الإجابة اتقطعت) — قولّي «كمّل» وأنا أكمله';
      wrap.appendChild(wn)}
    var row=document.createElement('div'); row.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
    function btn(label,fn){var b=document.createElement('button');b.textContent=label;
      b.style.cssText='padding:8px 14px;border-radius:10px;border:1px solid rgba(201,168,106,.5);background:transparent;color:#f0d9a0;font-family:inherit;cursor:pointer';
      b.onclick=fn;row.appendChild(b);return b}
    btn('فتح المشروع',function(){window.mzProjOpen&&window.mzProjOpen()});
    btn('المعاينة',function(){window.mzProjOpen&&window.mzProjOpen();setTimeout(function(){window.mzProjPreview&&window.mzProjPreview()},250)});
    btn('تحميل ZIP',function(){window.mzProjZip&&window.mzProjZip()});
    wrap.appendChild(row);
    return wrap;
  }
  function fromFences(txt){
    var out=[], re=/```([a-zA-Z0-9+\-]*)\n([\s\S]*?)```/g, m, used={};
    var map={html:'index.html',htm:'index.html',css:'style.css',js:'script.js',javascript:'script.js',json:'data.json',md:'README.md'};
    while((m=re.exec(txt))){
      var lang=(m[1]||'').toLowerCase(), code=m[2];
      var name=map[lang]||('file-'+(out.length+1)+'.txt');
      if(used[name]) name=name.replace(/\./, '-'+(out.length+1)+'.');
      used[name]=1; out.push({n:name,t:code});
    }
    return out;
  }
  var MEMO={}, CID=0;
  var ERR=[];
  window.mzAgentErrors=ERR;
  window.addEventListener('message',function(e){ try{ var d=e.data; if(d&&d.mz==='log'&&d.level==='error'&&d.text) ERR.push(String(d.text).slice(0,300)); }catch(x){} });
  var EDITRE=/(غير|غيّر|بدل|بدّل|زود|احذف|خلي|خلّي|كبر|صغر|عدل|عدّل|حول|رجّع|شيل|ضيف|update|change|replace|add|remove)/i;
  window.mzEditIntent=function(t){ try{ var fs=window.mzProjFiles?window.mzProjFiles():[]; return fs.length>0 && EDITRE.test(String(t||'')) }catch(e){return false} };
  var MSGURL='https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/messages';
  function tok(){ try{ return JSON.parse(localStorage.getItem('modrek_session')||'{}').token||'' }catch(e){return ''} }
  async function askBuild(prompt){
    var body={model:'modrek-lite',max_tokens:8000,stream:false,build:true,system:'',messages:[{role:'user',content:prompt}]};
    var r=await fetch(MSGURL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tok()},body:JSON.stringify(body)});
    if(!r.ok) return null;
    var j=await r.json().catch(function(){return null});
    var t=j&&j.content&&j.content.map(function(c){return c.text||''}).join('')||'';
    return parseFiles(t);
  }
  function fixRound(files,errs){
    var prompt='الملفات دي فيها أخطاء ظهرت في المعاينة:\n'+errs.join('\n')+'\nصلّح الأخطاء ورجّع كل الملفات كاملة بنفس الصيغة:\n<<<FILE:اسم>>>\nالمحتوى الكامل\n<<<END>>>\n\n'
      +files.map(function(f){return '<<<FILE:'+f.n+'>>>\n'+f.t+'\n<<<END>>>'}).join('\n');
    return askBuild(prompt);
  }
  function wire(b){
    var btns=b.querySelectorAll('.mz-build-card button');
    var acts=[function(){window.mzProjOpen&&window.mzProjOpen()},
              function(){window.mzProjOpen&&window.mzProjOpen();setTimeout(function(){window.mzProjPreview&&window.mzProjPreview()},250)},
              function(){window.mzProjZip&&window.mzProjZip()}];
    for(var k=0;k<btns.length&&k<acts.length;k++) btns[k].onclick=acts[k];
  }
  function sweep(){
    var bubbles=document.querySelectorAll('.msg-bubble-ai');
    for(var i=0;i<bubbles.length;i++){
      var b=bubbles[i];
      if(b.dataset.mzBuilt){
        // the chat re-renders by cloning nodes, which keeps data-* attributes but drops
        // JS properties, so the card is remembered in a page-level map keyed by data-mz-id
        var mid=b.dataset.mzId, rec=mid&&MEMO[mid];
        if(rec&&!b.querySelector('.mz-build-card')&&(b.innerText||'').indexOf('<<<FILE:')>=0){
          var c2=card(rec.files,rec.short);
          b.innerHTML=''; b.appendChild(c2); wire(b);
        }
        continue;
      }
      // wait until the reply has stopped changing before touching its markup,
      // otherwise the streaming renderer paints over the card we just put there
      var txt=b.innerText||b.textContent||'';
      var sig=txt.length+':'+(txt.slice(-40));
      if(b.dataset.mzSig!==sig){b.dataset.mzSig=sig;b.dataset.mzAt=String(Date.now());continue}
      if(Date.now()-Number(b.dataset.mzAt||0)<2600) continue;
      var files=parseFiles(txt);
      var fenced=false;
      if(!files.length){
        var pend=window.__mzBuildPending||0;
        if(!pend||Date.now()-pend>600000) continue;
        if(i!==bubbles.length-1) continue;
        files=fromFences(txt);
        if(!files.length) continue;
        if(!files.some(function(f){return /\.html?$/i.test(f.n)})) continue;
        fenced=true;
      }
      var mainF=files.filter(function(f){return /\.html?$/i.test(f.n)})[0];
      var rounds=Number(b.dataset.mzCont||0);
      if(mainF && mainF.t.indexOf('</html>')<0 && rounds<3 && window.mzContinue){
        b.dataset.mzCont=String(rounds+1);
        if(window.mzContinue()) continue;
      }
      b.dataset.mzBuilt='1';
      window.__mzBuildPending=0;
      build(files,'');
      (function(fs0,el){
        setTimeout(async function(){
          var errs=ERR.slice(0,5); ERR.length=0;
          if(!errs.length) return;
          var fixed=await fixRound(fs0,errs);
          if(!fixed||!fixed.length) return;
          window.mzProjLoad(fixed,{open:true,preview:true});
          el.dataset.mzBuilt='1';
          var rec=MEMO[el.dataset.mzId]; if(rec){ rec.files=fixed; }
          var c3=document.querySelector('.mz-build-card');
          if(c3){ var n=document.createElement('div'); n.style.cssText='font-size:12px;color:#8fc98f;margin-top:6px';
            n.textContent='صلّحت '+errs.length+' خطأ في المعاينة تلقائياً'; c3.appendChild(n); }
        },2600);
      })(files,b);
      var clean=(fenced?txt.replace(/```[a-zA-Z0-9+\-]*\n[\s\S]*?```/g,''):txt.replace(/<<<FILE:[\s\S]*?<<<END>>>/g,'').replace(/<<<FILE:[\s\S]*$/,'')).replace(/\n{3,}/g,'\n\n').trim();
      var short=clean.split('\n').filter(Boolean).slice(0,3).join('\n');
      var memo=card(files,short);
      if(!b.dataset.mzId) b.dataset.mzId='c'+(++CID);
      MEMO[b.dataset.mzId]={files:files,short:short};
      b.innerHTML='';
      b.appendChild(memo);
      wire(b);
      if(window.showToast) try{showToast('المشروع اتبنى في لوحة المشروع')}catch(e){}
    }
  }
  setInterval(sweep,1200);
})();
