
window.mzTTS=(function(){
var EP='https://modrek-ai.shenoudaemadofficialpage.workers.dev/v1/tts';
var q=[],playing=false,cur=null,ac=null,fails=0,off=false;
function stop(){q.length=0;if(ac){try{ac.abort()}catch(e){}ac=null}if(cur){var c=cur;cur=null;try{c.pause()}catch(e){}}playing=false}
function authHdr(){try{var t=JSON.parse(localStorage.getItem('modrek_session')||'{}').token;return t?{'Content-Type':'application/json',Authorization:'Bearer '+t}:{'Content-Type':'application/json'}}catch(e){return{'Content-Type':'application/json'}}}
function locked(){q.length=0;playing=false;if(window.mzPaywall)mzPaywall()}
function next(){if(playing)return;var it=q.shift();if(!it)return;playing=true;
if(off||!window.Audio)return legacy(it);
var my=ac=new AbortController();
fetch(EP,{method:'POST',headers:authHdr(),body:JSON.stringify({text:it.t,lang:it.ar?'ar':'en'}),signal:ac.signal})
.then(function(r){if(r.status===402){locked();return null}if(!r.ok)throw new Error('tts '+r.status);return r.blob()})
.then(function(b){if(!b)return;if(ac!==my)return;ac=null;
if(!b||b.size<300){bad(it);return}
var u=URL.createObjectURL(b),a=new Audio(u);cur=a;
a.onended=function(){if(cur===a){cur=null;try{URL.revokeObjectURL(u)}catch(e){}}fails=0;fin(it)};
a.onerror=function(){if(cur===a){cur=null;try{URL.revokeObjectURL(u)}catch(e){}}bad(it)};
var pr=a.play();if(pr&&pr.catch)pr.catch(function(){if(cur===a){cur=null;try{URL.revokeObjectURL(u)}catch(e){}bad(it)}})})
.catch(function(){if(ac!==my)return;ac=null;bad(it)});
function bad(x){fails++;if(fails>=2)off=true;legacy(x)}
function legacy(x){playing=false;if(x.fb)x.fb(function(){fin(x)});else fin(x)}
function fin(x){playing=false;if(x.cb)x.cb();next()}}
return{
speak:function(t,ar,cb,fallback){q.push({t:t,ar:ar,cb:cb,fb:fallback});next()},
stop:stop,
active:function(){return playing||q.length>0}
}})();
