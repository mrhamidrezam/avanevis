const shell='avanevis-shell-220';
const files=['./','index.html','style.css','engine.js','helper.js','lid.js','dual.js','tinyasr-mt.wasm','models/tinylid.bin.gz','ui.js','formats.js','fflate.js','lucide.js','mark.svg','Estedad.woff2','downloads.js','paper.svg','app.webmanifest','icon192.png','icon512.png','tinyasr.wasm','capture.js','speakers.js','models/tinypar.tpar.gz','models/silero_vad.onnx.gz'];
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
 const r=(await c.match(e.request,{ignoreSearch:true}))||await fetch(e.request);
 if(!['document','worker','sharedworker'].includes(e.request.destination)&&e.request.mode!=='navigate')return r;
 const headers=new Headers(r.headers);
 headers.set('Cross-Origin-Opener-Policy','same-origin');
 headers.set('Cross-Origin-Embedder-Policy','require-corp');
 return new Response(r.body,{status:r.status,statusText:r.statusText,headers})
 })())
}
