const shell='avanevis-shell-201';
const files=['./','index.html','style.css','engine.js','ui.js','formats.js','fflate.js','lucide.js','mark.svg','vazir.woff2','paper.svg','app.webmanifest','icon192.png','icon512.png','tinyasr.wasm','capture.js','speakers.js','models/tinypar.tpar.gz','models/silero_vad.onnx.gz'];
self.oninstall=e=>e.waitUntil((async()=>{
 const c=await caches.open(shell);await c.addAll(files.map(f=>new Request(f,{cache:'reload'})));await self.skipWaiting()
})());
self.onactivate=e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if((k==='avanevis-01'||k.startsWith('avanevis-shell-'))&&k!==shell)await caches.delete(k);
 await clients.claim()
})());
self.onfetch=e=>{
 const u=new URL(e.request.url);
 if(!u.href.startsWith(self.registration.scope)||e.request.method!=='GET'||u.pathname.endsWith('.tzf.gz'))return;
 e.respondWith((async()=>{
 const c=await caches.open(shell);
 return (await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)
 })())
}
