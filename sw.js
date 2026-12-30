const version='avanevis-01';
self.oninstall=()=>self.skipWaiting();
self.onactivate=e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('avanevis-')&&k!==version)await caches.delete(k);
 await clients.claim()
})());
self.onfetch=e=>{
 if(!e.request.url.startsWith(self.registration.scope)||e.request.method!=='GET')return;
 e.respondWith((async()=>{
 const c=await caches.open(version),r=await c.match(e.request);
 if(r)return r;
 const res=await fetch(e.request);
 if(res.ok&&res.status===200)await c.put(e.request,res.clone()).catch(()=>{});
 return res
 })())
}
