
// Code Studio: syntax highlighting plus word completion. No external libraries.
(function(){
  var KW={
    js:'break case catch class const continue default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while yield async await of null true false undefined',
    py:'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield None True False self',
    html:'html head body div span a p ul ol li table tr form input button select textarea script style link meta title img section header footer nav main',
    css:'color background border margin padding display position width height font flex grid gap align-items justify-content transform transition opacity z-index overflow radius box-shadow'
  };
  function langOf(name){
    if(/\.py$/i.test(name))return 'py';
    if(/\.html?$/i.test(name))return 'html';
    if(/\.css$/i.test(name))return 'css';
    return 'js';
  }
  function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
  function paint(code,L){
    var kw=(KW[L]||KW.js).split(' '), out='', i=0, n=code.length;
    while(i<n){
      var c=code[i], nx=code[i+1];
      if((c==='/'&&nx==='/')||(L==='py'&&c==='#')){
        var e=code.indexOf('\n',i); if(e<0)e=n;
        out+='<span class="mz-tok-c">'+esc(code.slice(i,e))+'</span>'; i=e; continue;
      }
      if(c==='/'&&nx==='*'){
        var e2=code.indexOf('*/',i+2); e2=(e2<0?n:e2+2);
        out+='<span class="mz-tok-c">'+esc(code.slice(i,e2))+'</span>'; i=e2; continue;
      }
      if(c==='"'||c==="'"||c==='`'){
        var j=i+1; while(j<n&&code[j]!==c){ if(code[j]==='\\')j++; j++; }
        j=Math.min(j+1,n);
        out+='<span class="mz-tok-s">'+esc(code.slice(i,j))+'</span>'; i=j; continue;
      }
      if(/[0-9]/.test(c)&&!/[A-Za-z0-9_$]/.test(code[i-1]||'')){
        var k=i; while(k<n&&/[0-9a-fx._]/i.test(code[k]))k++;
        out+='<span class="mz-tok-n">'+esc(code.slice(i,k))+'</span>'; i=k; continue;
      }
      if(/[A-Za-z_$]/.test(c)){
        var m=i; while(m<n&&/[A-Za-z0-9_$]/.test(code[m]))m++;
        var w=code.slice(i,m);
        if(kw.indexOf(w)>=0) out+='<span class="mz-tok-k">'+esc(w)+'</span>';
        else if(code[m]==='(') out+='<span class="mz-tok-f">'+esc(w)+'</span>';
        else out+=esc(w);
        i=m; continue;
      }
      out+=esc(c); i++;
    }
    return out+'\n';
  }
  function enhance(ed,getName){
    if(!ed) return;
    var wrap=ed.closest? ed.closest('.mz-proj-wrap') : null;
    if(wrap) return;
    wrap=document.createElement('div'); wrap.className='mz-proj-wrap';
    ed.parentNode.insertBefore(wrap,ed); wrap.appendChild(ed);
    var hl=document.createElement('pre'); hl.className='mz-proj-hl'; hl.setAttribute('aria-hidden','true');
    wrap.insertBefore(hl,ed);
    var ac=null, items=[], idx=0;
    function fit(){
      var cs=getComputedStyle(ed);
      hl.style.font=cs.font; hl.style.lineHeight=cs.lineHeight; hl.style.padding=cs.padding;
      hl.style.letterSpacing=cs.letterSpacing; hl.style.width=ed.clientWidth+'px'; hl.style.height=ed.clientHeight+'px';
      hl.style.top=ed.offsetTop+'px'; hl.style.left=ed.offsetLeft+'px';
    }
    function draw(){ fit(); hl.innerHTML=paint(ed.value,langOf(getName())); hl.scrollTop=ed.scrollTop; hl.scrollLeft=ed.scrollLeft; }
    function pool(){
      var seen={}, out=[];
      var L0=langOf(getName());
      var kws=(KW[L0]||KW.js).split(' ');
      if(L0==='html') kws=kws.concat(KW.js.split(' '),KW.css.split(' '));
      if(L0==='css') kws=kws.concat(KW.js.split(' '));
      kws.forEach(function(w){ if(w&&!seen[w]){seen[w]=1;out.push(w)} });
      (ed.value.match(/[A-Za-z_$][A-Za-z0-9_$]{2,}/g)||[]).forEach(function(w){ if(!seen[w]){seen[w]=1;out.push(w)} });
      return out;
    }
    function hide(){ if(ac){ac.remove();ac=null;items=[]} }
    function mark(){ if(!ac)return; [].forEach.call(ac.children,function(d,ix){d.className=(ix===idx?'on':'')}); if(ac.children[idx])ac.children[idx].scrollIntoView({block:'nearest'}) }
    function insert(w){
      var st=ed.selectionStart, v=ed.value, m=/([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(v.slice(0,st));
      var from=m?st-m[1].length:st;
      ed.value=v.slice(0,from)+w+v.slice(st);
      ed.selectionStart=ed.selectionEnd=from+w.length;
      hide(); draw(); ed.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function show(prefix){
      var list=pool().filter(function(w){return w.toLowerCase().indexOf(prefix.toLowerCase())===0&&w!==prefix});
      if(!prefix||!list.length){hide();return}
      items=list.slice(0,8); idx=0;
      if(!ac){ac=document.createElement('div'); ac.className='mz-ac'; wrap.appendChild(ac)}
      ac.innerHTML='';
      items.forEach(function(w,ix){var d=document.createElement('div'); d.textContent=w; d.className=(ix===0?'on':'');
        d.addEventListener('mousedown',function(ev){ev.preventDefault(); insert(w)}); ac.appendChild(d)});
      var before=ed.value.slice(0,ed.selectionStart), line=before.split('\n').length-1;
      var lh=parseFloat(getComputedStyle(ed).lineHeight)||18;
      ac.style.top=Math.max(0,(line+1)*lh-ed.scrollTop)+'px'; ac.style.left='14px';
    }
    ed.addEventListener('input',function(){
      draw();
      var m=/([A-Za-z_$][A-Za-z0-9_$]{1,})$/.exec(ed.value.slice(0,ed.selectionStart));
      if(m) show(m[1]); else hide();
    });
    ed.addEventListener('scroll',function(){ hl.scrollTop=ed.scrollTop; hl.scrollLeft=ed.scrollLeft; hide() });
    ed.addEventListener('blur',hide);
    ed.addEventListener('keydown',function(ev){
      if(ac){
        if(ev.key==='ArrowDown'){ev.preventDefault(); idx=(idx+1)%items.length; mark(); return}
        if(ev.key==='ArrowUp'){ev.preventDefault(); idx=(idx-1+items.length)%items.length; mark(); return}
        if(ev.key==='Enter'||ev.key==='Tab'){ev.preventDefault(); insert(items[idx]); return}
        if(ev.key==='Escape'){ev.preventDefault(); hide(); return}
      }
      if(ev.key==='Tab'){
        ev.preventDefault();
        var st=ed.selectionStart;
        ed.value=ed.value.slice(0,st)+'  '+ed.value.slice(ed.selectionEnd);
        ed.selectionStart=ed.selectionEnd=st+2; draw(); ed.dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
    ed.addEventListener('input',draw);
    draw(); setTimeout(draw,150);
    ed.__mzEnhanced=1;
  }
  window.mzEnhanceEditor=enhance;
  function sweep(){
    var list=document.querySelectorAll('textarea.mz-proj-e');
    for(var i=0;i<list.length;i++){
      var t=list[i];
      if(t.closest('.mz-proj-wrap')) continue;
      enhance(t,(function(el){return function(){var r=el.closest('.mz-proj');var on=r&&r.querySelector('.mz-proj-r.on .mz-proj-n');return on?on.textContent:'a.js'}})(t));
    }
  }

  // Autocomplete that does not depend on the editor closure: one shared popup,
  // driven from the document, so any code area gets it.
  var AC=null, ACI=[], ACX=0, ACT=null;
  function acPool(t){
    var name='a.js';
    try{ var r=t.closest('.mz-proj'); var on=r&&r.querySelector('.mz-proj-r.on .mz-proj-n'); if(on) name=on.textContent||name; }catch(e){}
    var L=langOf(name), seen={}, out=[];
    var kws=(KW[L]||KW.js).split(' ');
    if(L==='html') kws=kws.concat(KW.js.split(' '),KW.css.split(' '));
    if(L==='css') kws=kws.concat(KW.js.split(' '));
    kws.forEach(function(w){ if(w&&!seen[w]){seen[w]=1;out.push(w)} });
    (t.value.match(/[A-Za-z_$][A-Za-z0-9_$]{2,}/g)||[]).forEach(function(w){ if(!seen[w]){seen[w]=1;out.push(w)} });
    return out;
  }
  function acHide(){ if(AC){AC.remove();AC=null;ACI=[];ACT=null} }
  function acShow(t,prefix){
    var list=acPool(t).filter(function(w){return w.toLowerCase().indexOf(prefix.toLowerCase())===0 && w!==prefix});
    if(!prefix||!list.length){acHide();return}
    ACI=list.slice(0,8); ACX=0; ACT=t;
    if(!AC){AC=document.createElement('div'); AC.className='mz-ac'; document.body.appendChild(AC)}
    AC.innerHTML='';
    ACI.forEach(function(w,ix){ var d=document.createElement('div'); d.textContent=w; d.className=ix===0?'on':'';
      d.addEventListener('mousedown',function(ev){ev.preventDefault(); acInsert(w)}); AC.appendChild(d) });
    var r=t.getBoundingClientRect();
    var before=t.value.slice(0,t.selectionStart), line=before.split('\n').length-1;
    var lh=parseFloat(getComputedStyle(t).lineHeight)||18;
    AC.style.position='fixed';
    AC.style.top=Math.min(window.innerHeight-180, r.top+ (line+1)*lh - t.scrollTop)+'px';
    AC.style.left=(r.left+12)+'px';
  }
  function acInsert(w){
    var t=ACT; if(!t) return;
    var st=t.selectionStart, v=t.value, m=/([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(v.slice(0,st));
    var from=m?st-m[1].length:st;
    t.value=v.slice(0,from)+w+v.slice(st);
    t.selectionStart=t.selectionEnd=from+w.length;
    t.dispatchEvent(new Event('input',{bubbles:true}));
    acHide();
  }
  document.addEventListener('input',function(ev){
    var t=ev.target;
    if(!t||!t.classList||!t.classList.contains('mz-proj-e')) return;
    var m=/([A-Za-z_$][A-Za-z0-9_$]{1,})$/.exec(t.value.slice(0,t.selectionStart));
    if(m) acShow(t,m[1]); else acHide();
  },true);
  document.addEventListener('keydown',function(ev){
    if(!AC||!ACT||ev.target!==ACT) return;
    if(ev.key==='ArrowDown'){ev.preventDefault(); ACX=(ACX+1)%ACI.length; [].forEach.call(AC.children,function(d,ix){d.className=ix===ACX?'on':''}); return}
    if(ev.key==='ArrowUp'){ev.preventDefault(); ACX=(ACX-1+ACI.length)%ACI.length; [].forEach.call(AC.children,function(d,ix){d.className=ix===ACX?'on':''}); return}
    if(ev.key==='Enter'||ev.key==='Tab'){ev.preventDefault(); ev.stopPropagation(); acInsert(ACI[ACX]); return}
    if(ev.key==='Escape'){ev.preventDefault(); acHide()}
  },true);
  document.addEventListener('blur',acHide,true);
  setInterval(sweep,700);
  sweep();
})();
