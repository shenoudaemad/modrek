
(function(){
  var API='https://modrek-ai.shenoudaemadofficialpage.workers.dev';
  function tok(){
    try{
      var raw=localStorage.getItem('modrek_session')||'';
      var o=JSON.parse(raw||'{}');
      var keys=['token','jwt','session','id_token','access_token'];
      for(var i=0;i<keys.length;i++){if(typeof o[keys[i]]==='string'&&o[keys[i]])return o[keys[i]]}
      for(var k in o){if(typeof o[k]==='string'&&/^eyJ[\w-]+\./.test(o[k]))return o[k]}
      var m=raw.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/);
      return m?m[0]:'';
    }catch(e){return ''}
  }
  function card(text,sub){
    try{
      var old=document.getElementById('mzRemCard');if(old)old.remove();
      var f=document.createElement('div');f.id='mzRemCard';
      f.style.cssText='position:fixed;left:16px;bottom:110px;z-index:99999;max-width:330px;background:#1b1a24;border:1px solid rgba(217,184,102,.6);border-radius:14px;padding:14px 16px;box-shadow:0 14px 40px rgba(0,0,0,.5);color:#eee;font-family:inherit;direction:rtl';
      var h=document.createElement('div');h.style.cssText='font-size:12px;color:#d9b866;font-weight:700;margin-bottom:6px';
      h.textContent='⏰ تذكير'+(sub?' · '+sub:'');
      var b=document.createElement('div');b.style.cssText='font-size:16px;line-height:1.7';b.textContent=text;
      var x=document.createElement('button');x.textContent='✕';x.style.cssText='position:absolute;right:10px;top:8px;background:none;border:none;color:#888;font-size:15px;cursor:pointer';
      x.onclick=function(){f.remove()};
      f.appendChild(h);f.appendChild(b);f.appendChild(x);document.body.appendChild(f);
    }catch(e){}
    try{var c=document.getElementById('chatArea');if(c){var d=document.createElement('div');d.className='msg-group';
      d.innerHTML='<div class="msg-bubble-ai" style="border:1px solid rgba(217,184,102,.45);border-radius:14px;padding:12px 14px;margin:10px 0;background:rgba(217,184,102,.07)"><div style="font-size:12px;color:#d9b866;font-weight:700;margin-bottom:4px">⏰ تذكير</div><div style="font-size:15px;line-height:1.7"></div></div>';
      var last=d.lastElementChild.lastElementChild;if(last)last.textContent=text;c.appendChild(d);c.scrollTop=c.scrollHeight}}catch(e){}
  }
  var busy=false;
  async function poll(){
    if(busy)return;var t=tok();if(!t)return;busy=true;
    try{
      var r=await fetch(API+'/reminders/due',{headers:{'Authorization':'Bearer '+t}});
      if(r.ok){var j=await r.json();(j.due||[]).forEach(function(x){card(x.text,x.due_local)})}
      else{console.log('mz-reminders: HTTP '+r.status)}
    }catch(e){console.log('mz-reminders: '+e)}
    busy=false;
  }
  async function renderList(){
    var box=document.getElementById('mzRemList');if(!box)return;
    var t=tok();if(!t){box.innerHTML='<div style="opacity:.6;font-size:13px">سجّل دخول الأول عشان تشوف تذكيراتك.</div>';return}
    box.innerHTML='<div style="opacity:.6;font-size:13px">جاري التحميل…</div>';
    try{
      var r=await fetch(API+'/reminders',{headers:{'Authorization':'Bearer '+t}});var j=await r.json();
      var list=j.reminders||[];
      if(!list.length){box.innerHTML='<div style="opacity:.6;font-size:13px">مفيش تذكيرات. قول لمُدرِك: «فكرني بكرة الساعة ٥».</div>';return}
      box.innerHTML='';
      list.forEach(function(x){
        var row=document.createElement('div');
        row.style.cssText='display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.07);font-size:14px';
        var s=document.createElement('span');s.textContent=x.text+' — '+x.due_local;
        var b=document.createElement('button');b.textContent='مسح';
        b.style.cssText='background:none;border:1px solid rgba(255,255,255,.2);color:inherit;border-radius:8px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer';
        b.onclick=async function(){b.disabled=true;try{await fetch(API+'/reminders/delete',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+t},body:JSON.stringify({id:x.id})})}catch(e){};renderList()};
        row.appendChild(s);row.appendChild(b);box.appendChild(row);
      });
    }catch(e){box.innerHTML='<div style="opacity:.6;font-size:13px">مش قادر أجيب التذكيرات دلوقتي.</div>'}
  }
  function section(){
    if(document.getElementById('mzRem'))return;
    var first=document.querySelector('.mz-sec');if(!first)return;
    var d=document.createElement('div');d.className='mz-sec';d.id='mzRem';
    d.innerHTML='<h4>التذكيرات</h4><div id="mzRemList"></div>';
    first.parentNode.insertBefore(d,first);
    renderList();
  }
  if(typeof window.openSettings==='function'){var o=window.openSettings;window.openSettings=function(){o.apply(this,arguments);setTimeout(section,80)}}
  setTimeout(poll,3000);
  setInterval(poll,30000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)poll()});
})();
