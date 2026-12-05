/* Living welcome background: canvas aurora + star dust. No libraries. Pauses when hidden or when the welcome screen is gone. */
(function(){
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
var cv=null,cx=null; /* created lazily, only in Max mode */
function isMax(){return document.documentElement.hasAttribute('data-max')}
function make(){if(cv)return;cv=document.createElement('canvas');cv.id='mzAurora';cv.setAttribute('aria-hidden','true');cx=cv.getContext('2d')}
var W=0,H=0,S=0.28,run=false,last=0,boost=0,px=0,py=0,tx=0,ty=0;
var seed=Math.random()*1000;
function palette(){
  var h=new Date().getHours();
  if(h>=5&&h<10)return[[255,170,120],[240,120,160],[255,214,140],[150,140,255]];      /* morning: peach, rose, gold */
  if(h>=10&&h<16)return[[90,200,210],[120,160,255],[255,215,130],[160,120,255]];      /* day: teal, sky, gold */
  if(h>=16&&h<20)return[[255,150,90],[200,100,200],[255,205,120],[120,110,240]];      /* evening: amber, magenta */
  return[[124,92,219],[183,156,255],[217,184,102],[70,120,230]];                       /* night: violet, gold, indigo */
}
var P=palette();
var dust=[];for(var i=0;i<46;i++)dust.push({x:Math.random(),y:Math.random(),r:.6+Math.random()*1.6,v:.004+Math.random()*.012,p:Math.random()*6.28,z:.3+Math.random()*.7});
function size(){
  var w=innerWidth,h=innerHeight;W=Math.max(60,Math.round(w*S));H=Math.max(100,Math.round(h*S));
  cv.width=W;cv.height=H;
}
function ribbon(t,k,col,amp,base,speed,alpha){
  /* column by column: each column is a soft vertical gradient centred on the wave, so edges fade out with no hard outline */
  var step=1;
  var thick=H*(.17+.05*Math.sin(t*.21+k));
  var a=alpha*1.55*(1+boost*.6);
  var c0='rgba('+col+',0)';
  for(var x=0;x<W;x+=step){
    var u=x/W;
    var y=base*H
      +Math.sin(u*3.1+t*speed+k*1.7+seed)*amp*H
      +Math.sin(u*6.3-t*speed*.63+k*2.9)*amp*.42*H
      +Math.sin(u*1.4+t*speed*.31+k)*amp*.7*H
      +py*H*.03*(k+1)/4;
    var xo=x+px*W*.04*(k+1)/4;
    var env=.55+.45*Math.sin(u*5+t*.4+k*2.2);
    var g=cx.createLinearGradient(0,y-thick,0,y+thick);
    g.addColorStop(0,c0);g.addColorStop(.5,'rgba('+col+','+(a*env).toFixed(3)+')');g.addColorStop(1,c0);
    cx.fillStyle=g;cx.fillRect(Math.round(xo),y-thick,1,thick*2);
  }
}
function frame(t){
  cx.globalCompositeOperation='source-over';
  cx.clearRect(0,0,W,H);
  cx.globalCompositeOperation='lighter';
  var ts=t/1000;
  px+=(tx-px)*.04;py+=(ty-py)*.04;
  ribbon(ts,0,P[0].join(','),.09,.34,.20,.22);
  ribbon(ts,1,P[1].join(','),.08,.46,.16,.17);
  ribbon(ts,2,P[2].join(','),.07,.58,.13,.12);
  ribbon(ts,3,P[3].join(','),.10,.28,.11,.14);
  cx.globalCompositeOperation='source-over';
  for(var i=0;i<dust.length;i++){
    var d=dust[i];
    if(!RM){d.y-=d.v*d.z*.016*60/60;if(d.y<-.02){d.y=1.02;d.x=Math.random()}}
    var tw=.45+.55*Math.sin(ts*(.6+d.z)+d.p);
    var x=(d.x+px*.02*d.z)*W,y=d.y*H;
    cx.fillStyle='rgba(255,236,190,'+(.55*tw*d.z*(1+boost)).toFixed(3)+')';
    cx.beginPath();cx.arc(x,y,d.r*S*2.2*d.z+.4,0,6.283);cx.fill();
  }
  boost*=.96;
}
function mounted(){return isMax()&&!!document.getElementById('welcomeScreen')}
function loop(now){
  if(!run)return;
  requestAnimationFrame(loop);
  if(!cv)return;if(now-last<33)return;last=now;
  frame(now+seed*1000);
}
function start(){
  if(run||RM)return;
  run=true;requestAnimationFrame(loop);
}
function stop(){run=false}
function attach(){
  var on=mounted()&&!document.hidden;
  if(on){
    make();
    if(!cv.parentNode){size();P=palette();document.body.insertBefore(cv,document.body.firstChild)}
    cv.style.opacity='1';
    if(RM){frame(seed*1000+4000)}else start();
  }else{
    stop();
    if(cv&&cv.parentNode){cv.parentNode.removeChild(cv);cv=null;cx=null}
  }
}
addEventListener('resize',function(){if(cv&&cv.parentNode){size();if(RM)frame(seed*1000+4000)}});
document.addEventListener('visibilitychange',attach);
document.addEventListener('input',function(){boost=1},true);
addEventListener('pointermove',function(e){tx=e.clientX/innerWidth-.5;ty=e.clientY/innerHeight-.5},{passive:true});
addEventListener('deviceorientation',function(e){if(e.gamma==null)return;tx=Math.max(-.5,Math.min(.5,e.gamma/60));ty=Math.max(-.5,Math.min(.5,(e.beta-45)/90))},{passive:true});
setInterval(attach,700);
attach();
})();
