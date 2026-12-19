/* Offline app shell only — never prefetch or persist third-party map tiles or GPS requests. */
const VERSION='pixelmaps-shell-v104';
const FILES=['./','./index.html','./map-ui-v5.css?v=104','./map-ui-v6.css','./map-ui-v7.css','./map-ui-v8.css?v=81','./navigation-voice.js?v=101','./guide-city.js?v=81','./pixel-plus.js?v=101','./app.js?v=104','./transit-routing.js?v=103','./route-ui-v10.css?v=101','./map-motion-v9.css?v=92','./map-motion.js?v=92','./map-engine-v104.css','./map-engine-v104.js','./vendor/leaflet/leaflet.js','./vendor/leaflet/leaflet.css','./vendor/leaflet/images/layers.png','./vendor/leaflet/images/layers-2x.png','./vendor/leaflet/images/marker-icon.png','./vendor/leaflet/images/marker-icon-2x.png','./vendor/leaflet/images/marker-shadow.png','./icon.svg','./manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pixelmaps-shell-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}
 const allowed=FILES.some(f=>new URL(f,self.registration.scope).href===url.href);if(!allowed)return;
 e.respondWith(caches.open(VERSION).then(async c=>{try{const res=await fetch(e.request);if(res.ok)c.put(e.request,res.clone());return res}catch{return await c.match(e.request)||Response.error()}}));
});
