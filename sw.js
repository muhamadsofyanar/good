// Retire the offline shell from previous releases on this origin.
self.oninstall=()=>self.skipWaiting();
self.onactivate=e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key==='lutug-shell-27a')await caches.delete(key);
 await self.clients.claim();
})());
