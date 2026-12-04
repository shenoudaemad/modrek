
(function(){
  var s=function(d){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';};
  var ICON={
    copy:s('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>'),
    up:s('<path d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3zM7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"/>'),
    down:s('<path d="M10 15v4a3 3 0 003 3l4-9V2H5.72a2 2 0 00-2 1.7l-1.38 9a2 2 0 002 2.3zm7-13h2.67A2.31 2.31 0 0122 4v7a2.31 2.31 0 01-2.33 2H17"/>'),
    regen:s('<path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/>')
  };
  var TIP={copy:'نسخ',up:'إجابة جيدة',down:'إجابة سيئة',regen:'إعادة التوليد'};
  function decorate(root){
    (root||document).querySelectorAll('.msg-act-btn:not(.gpt-ic)').forEach(function(b){
      var oc=b.getAttribute('onclick')||'',k=null;
      if(oc.indexOf('copyMsg')>-1)k='copy';
      else if(oc.indexOf('regenLast')>-1)k='regen';
      else if(oc.indexOf('\uD83D\uDC4D')>-1)k='up';
      else if(oc.indexOf('\uD83D\uDC4E')>-1)k='down';
      if(!k)return;
      b.innerHTML=ICON[k];b.title=TIP[k];b.classList.add('gpt-ic');
    });
  }
  var chat=document.getElementById('chatArea');
  if(chat){
    decorate(chat);
    new MutationObserver(function(){decorate(chat);}).observe(chat,{childList:true,subtree:true});
  }
  var f=document.getElementById('inputField');
  if(f)f.placeholder='اسأل أي شيء';
  var h=document.querySelector('.input-hint');
  if(h)h.textContent='مُدرِك قد يرتكب أخطاء. تحقّق من المعلومات المهمة.';
  var m=document.createElement('meta');m.name='theme-color';m.content='#212121';document.head.appendChild(m);
})();

(function(){
  var area=document.querySelector('.input-area'), box=document.querySelector('.input-box'), f=document.getElementById('inputField');
  if(!area||!box||!f||document.querySelector('.gpt-chips'))return;
  var ic=function(d){return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';};
  var items=[
    [ic('<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'),'اكتب كود','اكتب لي كود '],
    [ic('<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>'),'لخّص نص','لخّص لي النص التالي: '],
    [ic('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20"/>'),'ترجم','ترجم لي النص التالي: '],
    [ic('<path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0012 2z"/>'),'أفكار مشروع','اقترح عليّ أفكار مشاريع ']
  ];
  var wrap=document.createElement('div');wrap.className='gpt-chips';
  items.forEach(function(it){
    var b=document.createElement('button');b.type='button';b.className='gpt-chip';
    b.innerHTML=it[0]+'<span>'+it[1]+'</span>';
    b.addEventListener('click',function(){f.value=it[2];f.dispatchEvent(new Event('input',{bubbles:true}));f.focus();f.setSelectionRange(f.value.length,f.value.length);});
    wrap.appendChild(b);
  });
  box.insertAdjacentElement('afterend',wrap);
})();

(function(){
  var q=function(x){return document.querySelector(x);};
  // sidebar toggle inside sidebar header (like chatgpt)
  var hdr=q('.sidebar-header');
  if(hdr&&!hdr.querySelector('.gpt-side-toggle')){
    var tb=document.createElement('button');tb.type='button';tb.className='gpt-side-toggle';tb.title='إغلاق الشريط الجانبي';
    tb.innerHTML='<svg width="1" height="1"></svg>';
    tb.addEventListener('click',function(){if(typeof toggleSidebar==='function')toggleSidebar();});
    hdr.appendChild(tb);
  }
  // collapsible main-menu section
  var sec=q('.sidebar-section'),lab=sec&&sec.querySelector('.sidebar-label');
  if(sec&&lab){
    sec.classList.add('gpt-nav-collapsed');
    lab.addEventListener('click',function(){sec.classList.toggle('gpt-nav-collapsed');});
  }
  // voice button (shows when composer is empty, send shows when typing)
  var box=q('.input-box'),send=q('.send-btn');
  if(box&&send&&!q('.gpt-voice')){
    var v=document.createElement('button');v.type='button';v.className='gpt-voice';v.title='الإدخال الصوتي';
    v.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/></svg>';
    v.addEventListener('click',function(){if(typeof startVoice==='function')startVoice();});
    send.insertAdjacentElement('afterend',v);
  }
  // scroll-to-bottom button
  var chat=document.getElementById('chatArea'),area=q('.input-area');
  if(chat&&area&&!q('.gpt-down')){
    var d=document.createElement('button');d.type='button';d.className='gpt-down';d.title='الانتقال للأسفل';
    d.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5.5 12.5L12 19l6.5-6.5"/></svg>';
    d.addEventListener('click',function(){chat.scrollTo({top:chat.scrollHeight,behavior:'smooth'});});
    area.appendChild(d);
    var upd=function(){d.classList.toggle('show',chat.scrollHeight-chat.scrollTop-chat.clientHeight>160);};
    chat.addEventListener('scroll',upd,{passive:true});
    new MutationObserver(function(){requestAnimationFrame(upd);}).observe(chat,{childList:true,subtree:true});
  }
  // copy button in code blocks
  var CI='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/></svg>';
  var pending=false;
  function decCode(){
    pending=false;
    if(!chat)return;
    chat.querySelectorAll('.code-block:not(.gpt-cb)').forEach(function(cb){
      cb.classList.add('gpt-cb');
      var head=cb.querySelector('.code-lang');
      if(!head){head=document.createElement('div');head.className='code-lang';cb.insertBefore(head,cb.firstChild);}
      var b=document.createElement('button');b.type='button';b.className='gpt-copy';b.innerHTML=CI+'<span>نسخ</span>';
      b.addEventListener('click',function(){
        var c=cb.cloneNode(true),h=c.querySelector('.code-lang');if(h)h.remove();
        var t=c.textContent.replace(/^\n+|\n+$/g,''),lbl=b.querySelector('span');
        var done=function(){lbl.textContent='تم النسخ';setTimeout(function(){lbl.textContent='نسخ';},1800);};
        if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done).catch(function(){});
      });
      head.appendChild(b);
    });
  }
  if(chat){
    decCode();
    new MutationObserver(function(){if(!pending){pending=true;requestAnimationFrame(decCode);}}).observe(chat,{childList:true,subtree:true});
  }
})();

(function(){
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.typewriterEffect=function(bubbleId,fullText,chat){
    return new Promise(function(resolve){
      var bubble=document.getElementById(bubbleId);
      if(!bubble){resolve();return;}
      var formatted=formatResponse(fullText);
      bubble.innerHTML=formatted;
      if(reduce){chat.scrollTop=chat.scrollHeight;resolve();return;}
      // split text nodes into word spans
      var tw=document.createTreeWalker(bubble,NodeFilter.SHOW_TEXT,null),nodes=[],n;
      while((n=tw.nextNode()))nodes.push(n);
      nodes.forEach(function(t){
        var txt=t.nodeValue;if(!/\S/.test(txt))return;
        var frag=document.createDocumentFragment(),re=/\S+\s*/g,m,last=0;
        while((m=re.exec(txt))){
          if(m.index>last)frag.appendChild(document.createTextNode(txt.slice(last,m.index)));
          var sp=document.createElement('span');sp.className='gpt-w';sp.textContent=m[0];frag.appendChild(sp);
          last=m.index+m[0].length;
        }
        t.parentNode.replaceChild(frag,t);
      });
      var units=Array.prototype.slice.call(bubble.querySelectorAll('.gpt-w,br,hr'));
      Array.prototype.forEach.call(bubble.querySelectorAll('*'),function(e){e.setAttribute('data-gh','');});
      var cur=document.createElement('span');cur.className='gpt-cursor';
      bubble.appendChild(cur);
      bubble.classList.add('gpt-streaming');
      var total=units.length,wps=Math.max(34,total/6.5),acc=0,i=0,prev=performance.now();
      function reveal(u){
        u.removeAttribute('data-gh');
        for(var p=u.parentElement;p&&p!==bubble;p=p.parentElement)p.removeAttribute('data-gh');
        if(u.classList.contains('gpt-w'))u.classList.add('on');
      }
      function finish(){
        if(cur.parentNode)cur.parentNode.removeChild(cur);
        bubble.classList.remove('gpt-streaming');
        resolve();
        setTimeout(function(){
          if(bubble.isConnected){bubble.innerHTML=formatted;}
        },500);
      }
      function step(now){
        if(!bubble.isConnected){resolve();return;}
        var dt=Math.min(now-prev,100);prev=now;
        acc+=dt/1000*wps*(document.hidden?1000:1);
        var k=Math.floor(acc);
        if(k>0){
          acc-=k;
          var stick=chat.scrollHeight-chat.scrollTop-chat.clientHeight<140;
          for(;k>0&&i<total;k--)reveal(units[i++]);
          if(i>0)units[i-1].insertAdjacentElement('afterend',cur);
          if(stick)chat.scrollTop=chat.scrollHeight;
        }
        if(i<total)requestAnimationFrame(step);else finish();
      }
      requestAnimationFrame(step);
    });
  };
})();
