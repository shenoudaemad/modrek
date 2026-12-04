
/* A small multi-file project panel: files live on the device, run as HTML/JS, and download as one ZIP. */
(function(){
  var K='modrek_project_v1';
  var DEF={files:[{n:'index.html',t:'<!doctype html>\n<h1>أهلاً</h1>'}]};
  function norm(p){
    if(!p||!Array.isArray(p.files)||!p.files.length) return {files:DEF.files.slice()};
    var out=[];
    p.files.forEach(function(f,i){
      if(!f||typeof f!=='object') return;
      var n=f.n||f.name||('file'+(i+1)+'.html');
      var t=(f.t!=null)?f.t:(f.content!=null?f.content:'');
      out.push({n:String(n),t:String(t)});
    });
    return out.length?{files:out}:{files:DEF.files.slice()};
  }
  function load(){try{return norm(JSON.parse(localStorage.getItem(K)||'null'))}catch(e){return {files:DEF.files.slice()}}}
  function save(p){try{localStorage.setItem(K,JSON.stringify(p))}catch(e){}}
  var P=load(), cur=0, box=null, ed=null, list=null, pv=null, cs=null;
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function build(){
    if(box) return box;
    box=el('div','mz-proj'); box.id='mzProj';
    var head=el('div','mz-proj-h'); head.appendChild(el('b',null,'مشروع'));
    var x=el('button','mz-proj-x','×'); x.onclick=close; head.appendChild(x); box.appendChild(head);
    var body=el('div','mz-proj-b'); list=el('div','mz-proj-f'); ed=el('textarea','mz-proj-e'); ed.spellcheck=false;
    if(window.mzEnhanceEditor) try{window.mzEnhanceEditor(ed,function(){return (P.files[cur]&&P.files[cur].n)||''})}catch(e){}
    ed.oninput=function(){P.files[cur].t=ed.value; save(P)};
    body.appendChild(list); body.appendChild(ed); box.appendChild(body);
    var foot=el('div','mz-proj-fo');
    var a=el('button',null,'+ ملف'); a.onclick=function(){var n=prompt('اسم الملف','file'+(P.files.length+1)+'.html');if(!n)return;P.files.push({n:n,t:''});cur=P.files.length-1;save(P);draw()};
    var p=el('button',null,'معاينة'); p.onclick=preview;
    var z=el('button',null,'تنزيل ZIP'); z.onclick=zipAll;
    var c=el('button',null,'الكونسول'); c.onclick=function(){if(cs.hidden){cs.hidden=false}else{cs.hidden=true;cs.innerHTML=''}};
    foot.appendChild(a);foot.appendChild(p);foot.appendChild(c);foot.appendChild(z); box.appendChild(foot);
    pv=el('iframe','mz-proj-p'); pv.setAttribute('sandbox','allow-scripts allow-forms'); pv.hidden=true; box.appendChild(pv);
    cs=el('div','mz-proj-c'); cs.hidden=true; box.appendChild(cs);
    window.addEventListener('message',function(ev){
      try{
        if(!pv||ev.source!==pv.contentWindow) return;
        var d=ev.data||{}; if(d.mz!=='log') return;
        if(cs.hidden){cs.hidden=false}
        var line=el('div','mz-proj-cl '+(d.level||'log'),'› '+String(d.text||'').slice(0,400));
        cs.appendChild(line); while(cs.children.length>80) cs.removeChild(cs.firstChild);
        cs.scrollTop=cs.scrollHeight;
      }catch(e){}
    });
    document.body.appendChild(box); return box;
  }
  function draw(){
    build(); list.innerHTML='';
    P.files.forEach(function(f,i){
      var r=el('div','mz-proj-r'+(i===cur?' on':'')); var nm=el('span','mz-proj-n',f.n);
      nm.ondblclick=function(ev){ev.stopPropagation();var v=prompt('اسم الملف',f.n);if(!v)return;f.n=v;save(P);draw()};
      r.appendChild(nm);
      var d=el('button','mz-proj-d','×'); d.onclick=function(ev){ev.stopPropagation();if(P.files.length<2)return;P.files.splice(i,1);cur=0;save(P);draw()};
      r.appendChild(d); r.onclick=function(){cur=i;draw()}; list.appendChild(r);
    });
    ed.value=P.files[cur]?P.files[cur].t:''; pv.hidden=true;
  }
  function open(){build(); draw();
    try{ if(window.mzEnhanceEditor&&ed&&!ed.dataset.mzHl) window.mzEnhanceEditor(ed,function(){return (P.files[cur]&&P.files[cur].n)||''}); }catch(e){}
    box.classList.add('on')}
  function close(){if(box)box.classList.remove('on')}
  function preview(){
    var html=P.files.filter(function(f){return /\.html?$/i.test(f.n)})[0];
    if(!html){alert('محتاج ملف .html عشان تعاين');return}
    var css=P.files.filter(function(f){return /\.css$/i.test(f.n)}).map(function(f){return '<style>'+f.t+'</style>'}).join('');
    var js=P.files.filter(function(f){return /\.js$/i.test(f.n)}).map(function(f){return '<script>'+f.t+'<\/script>'}).join('');
    var shim='<script>(function(){function P(l,a){try{var t=Array.prototype.map.call(a,function(x){try{return typeof x==="string"?x:JSON.stringify(x)}catch(e){return String(x)}}).join(" ");parent.postMessage({mz:"log",level:l,text:t},"*")}catch(e){}}'
      +'["log","warn","error","info"].forEach(function(k){var o=console[k];console[k]=function(){P(k,arguments);try{o.apply(console,arguments)}catch(e){}}});'
      +'window.onerror=function(m,src,ln){P("error",[m+" (سطر "+(ln||"?")+")"]);};'
      +'window.addEventListener("unhandledrejection",function(e){P("error",["Promise: "+((e.reason&&e.reason.message)||e.reason)])});'
      +'})();<\/script>';
    pv.hidden=false; cs.hidden=true; cs.innerHTML='';
    pv.srcdoc=html.t.replace(/<\/head>/i, css+shim+'</head>').replace(/<head[^>]*>/i,function(m){return m}) + (html.t.indexOf('</head>')>-1?'':shim) + js;
  }
  var CT=(function(){var t=[],c,i,k;for(i=0;i<256;i++){c=i;for(k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
  function crc(d){var c=0xFFFFFFFF;for(var i=0;i<d.length;i++)c=CT[(c^d[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
  function zipAll(){
    var en=new TextEncoder(),parts=[],cd=[],off=0,csz=0;
    P.files.forEach(function(f){
      var n=en.encode(f.n),d=en.encode(f.t),c=crc(d),h=new DataView(new ArrayBuffer(30));
      h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,n.length,true);
      parts.push(h.buffer,n,d);
      var g=new DataView(new ArrayBuffer(46));g.setUint32(0,0x02014b50,true);g.setUint16(4,20,true);g.setUint16(6,20,true);g.setUint16(8,0x0800,true);g.setUint16(14,0x21,true);g.setUint32(16,c,true);g.setUint32(20,d.length,true);g.setUint32(24,d.length,true);g.setUint16(28,n.length,true);g.setUint32(42,off,true);
      cd.push(g.buffer,n); off+=30+n.length+d.length; csz+=46+n.length;
    });
    var e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,P.files.length,true);e.setUint16(10,P.files.length,true);e.setUint32(12,csz,true);e.setUint32(16,off,true);
    var b=new Blob(parts.concat(cd,[e.buffer]),{type:'application/zip'});
    var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='modrek-project.zip';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},800);
  }
  window.mzProjOpen=open;
  window.mzProjLoad=function(files,opts){
    build();
    P.files=(files&&files.length?files:[{n:'index.html',t:''}]);
    cur=0; save(P); draw();
    if(!opts||opts.open!==false) box.classList.add('on');
    if(!opts||opts.preview!==false) try{preview()}catch(e){}
    return P.files.length;
  };
  window.mzProjZip=function(){ try{zipAll()}catch(e){} };
  window.mzProjFiles=function(){ try{ return P.files.map(function(f){return {n:f.n,t:f.t}}) }catch(e){ return [] } };
  window.mzProjPreview=function(){ try{preview()}catch(e){} };
  var st=document.createElement('style');
  st.textContent='.mz-proj{position:fixed;inset:0;z-index:900;background:rgba(10,10,12,.96);display:none;flex-direction:column;padding:12px;gap:10px}'
   +'.mz-proj.on{display:flex}.mz-proj-h{display:flex;justify-content:space-between;align-items:center;color:#f0d9a0;font-size:15px}'
   +'.mz-proj-x{background:none;border:0;color:#f0d9a0;font-size:22px;cursor:pointer}'
   +'.mz-proj-b{flex:1;display:flex;gap:10px;min-height:0}.mz-proj-f{width:34%;overflow:auto;border:1px solid #2a2a30;border-radius:10px;padding:6px}'
   +'.mz-proj-r{display:flex;justify-content:space-between;align-items:center;padding:8px;border-radius:8px;color:#ddd;font-size:13px;cursor:pointer}'
   +'.mz-proj-r.on{background:#1e1e24;color:#f0d9a0}.mz-proj-d{background:none;border:0;color:#888;cursor:pointer}'
   +'.mz-proj-e{flex:1;background:#111114;color:#eee;border:1px solid #2a2a30;border-radius:10px;padding:10px;font:13px/1.6 ui-monospace,monospace;direction:ltr;text-align:left;resize:none}'
   +'.mz-proj-fo{display:flex;gap:8px}.mz-proj-fo button{flex:1;padding:10px;border-radius:10px;border:1px solid #3a3a44;background:#191920;color:#f0d9a0;font-family:inherit;font-size:13px;cursor:pointer}'
   +'.mz-proj-p{height:38%;border:1px solid #2a2a30;border-radius:10px;background:#fff;width:100%}'
   +'.mz-proj-c{height:120px;overflow:auto;background:#0b0b0e;border:1px solid #2a2a30;border-radius:10px;padding:8px;font:12px/1.6 ui-monospace,monospace;direction:ltr;text-align:left}'
   +'.mz-proj-cl{white-space:pre-wrap;word-break:break-word;color:#c9c9cf}.mz-proj-cl.error{color:#ff8f88}.mz-proj-cl.warn{color:#f0d9a0}'
   +'.mz-proj-n{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:ltr;text-align:left}'
   +'@media (max-width:640px){.mz-proj{padding:10px;gap:8px}.mz-proj-b{flex-direction:column;gap:8px}'
   +'.mz-proj-f{width:auto;max-height:112px;flex:0 0 auto;display:flex;flex-direction:row;flex-wrap:nowrap;gap:6px;overflow-x:auto;overflow-y:hidden;padding:6px}'
   +'.mz-proj-r{flex:0 0 auto;gap:8px;border:1px solid #2a2a30;max-width:56vw}.mz-proj-r.on{border-color:#f0d9a0}'
   +'.mz-proj-e{min-height:0}.mz-proj-p{height:34%}.mz-proj-fo button{padding:11px 6px;font-size:12px}}';
  document.head.appendChild(st);
})();
