const NAME='queuekit-static-v1';
const ASSETS=['/','/index.html','/styles.css','/app.js','/model.js','/manifest.webmanifest','/assets/mark.svg','/assets/icon-192.png','/assets/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const {request}=event,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 if(request.mode==='navigate'){event.respondWith(fetch(request).catch(()=>caches.match('/index.html')));return;}
 if(!ASSETS.includes(url.pathname))return;
 event.respondWith(caches.match(url.pathname).then(cached=>cached||fetch(request)));
});
