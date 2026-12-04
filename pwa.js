/* Modrek PWA: service worker registration only. The install prompt was removed on the owner's request. */
(function(){
  if('serviceWorker' in navigator){
    addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){})});
  }
})();
