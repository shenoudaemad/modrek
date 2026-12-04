
(function(){
function max(){return document.documentElement.hasAttribute('data-max')}
setInterval(function(){
var w=document.getElementById('welcomeScreen');if(!max()||!w||w.querySelector('.mz-spark'))return;
for(var i=0;i<14;i++){var s=document.createElement('i');s.className='mz-spark';s.style.left=(6+Math.random()*88)+'%';s.style.animationDelay=(-Math.random()*6)+'s';s.style.animationDuration=(4+Math.random()*4)+'s';var z=3+Math.random()*5;s.style.width=s.style.height=z+'px';w.appendChild(s)}
},800);
})();
