const key='lutug-shell-27a'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(['./','./index.html','./192.png','./512.png','./manifest.webmanifest'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).then(async r=>{if(r.ok&&e.request.mode==='navigate')await (await caches.open(key)).put('./',r.clone());return r}).catch(()=>caches.match(e.request.mode==='navigate'?'./':e.request)))}
