// One shared queue limits concurrency across languages. Keep completed pieces across reloads.
const pieceSize=1024*1024;
const specs={
 fa:[35815700,'aaec798b1752cac92070a21f76ade1eb5773d118990345006f92891978a81514'],
 'en-ru-uk':[33400935,'5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53'],
 ar:[31288207,'5fe1ead077de58c3ad899b9ca8f25bf64797872ca8f8a380d41a8ed927e8cbb4']
};
const partStore='avanevis-pieces-1';
const pieceKey=(key,i)=>'./_parts/'+specs[key][1]+'/'+i;
const pieceCount=k=>Math.ceil(specs[k][0]/pieceSize);
const sizeAt=(k,i)=>Math.min(pieceSize,specs[k][0]-i*pieceSize);
const idsFor=k=>Array.from({length:pieceCount(k)},(_,i)=>i);
async function partialSize(k){
 const keys=await (await caches.open(partStore)).keys();
 const prefix=new URL(pieceKey(k,''),location.href).href;
 return keys.filter(r=>r.url.startsWith(prefix)).reduce((n,r)=>n+sizeAt(k,+r.url.slice(prefix.length)),0)
}
async function removePartial(k,cache){
 if(!cache)return;
 await Promise.all(idsFor(k).map(i=>cache.delete(pieceKey(k,i)))).catch(()=>{})
}
async function safeCache(name){try{return await caches.open(name)}catch{return null}}
let transfer=null;
async function downloadModel(lang){return (await downloadGroup([lang]))[0]}
async function downloadGroup(languages){
 const store=await safeCache(cachesName),cache=await safeCache(partStore);
 const keys=languages.map(modelKey),result=await Promise.all(keys.map(k=>store?.match(modelPath(k))));
 const jobs=keys.flatMap((key,index)=>result[index]?[]:[{key,index,size:specs[key][0],parts:[],progress:new Map()}]);
 if(!jobs.length)return result;
 if(canceled)throw Error('لغو شد');
 const control=aborter=new AbortController(),total=jobs.reduce((n,j)=>n+j.size,0);
 let paused=false,notice='',active,bytesRead=0,speed=0,last=0,lastAt=0,wake;
 const meg=n=>(n/1000000).toFixed(1),panel=$('transfer');
 function draw(){
  const now=performance.now(),dt=(now-lastAt)/1000;
  if(dt>=.6){
   const rate=(bytesRead-last)/dt;
   speed=speed?speed*.6+rate*.4:rate;
   last=bytesRead;lastAt=now
  }
  const count=jobs.reduce((n,j)=>n+[...j.progress.values()].reduce((a,b)=>a+b,0),0);
  const left=Math.ceil((total-count)/speed);
  $('dlTitle').textContent=paused?notice:count===total?'بررسی فایل مدل…':jobs.length>1?'دریافت مدل‌های فارسی و انگلیسی':'دریافت مدل '+models[jobs[0].key];
  $('dlBytes').textContent=meg(count)+' / '+meg(total)+' MB';
  $('dlPercent').textContent=fa(Math.floor(count/total*100))+'٪';
  $('dlFill').style.width=count/total*100+'%';
  $('dlRate').textContent=paused?'—':speed>=1e6?meg(speed)+' MB/s':speed>0?Math.ceil(speed/1000)+' KB/s':'…';
  $('dlTime').textContent=paused?(cache&&!jobs.some(j=>j.storageFailed)?'قطعه‌ها ذخیره شدند':'ادامه در همین صفحه'):speed>1000&&left>0?'حدود '+fmt(left)+' مانده':'در حال برآورد…';
  $('dlAction').textContent=paused?'ادامهٔ دانلود':'مکث';
  $('dlAction').disabled=count===total&&!paused
 }
 function pause(reason){
  paused=true;notice=reason;active?.abort();
  for(const j of jobs)for(const i of j.progress.keys())if(!j.parts[i])j.progress.delete(i);
  draw()
 }
 function resume(){
  paused=false;speed=0;last=bytesRead;lastAt=performance.now();wake?.();draw()
 }
 transfer={pause,resume};
 $('dlAction').onclick=()=>paused?resume():pause('دانلود متوقف است');
 $('dlCancel').onclick=()=>$('cancel').click();
 control.signal.onabort=()=>{active?.abort();wake?.()};
 const check=()=>{if(control.signal.aborted||canceled)throw Error('لغو شد')};
 async function savePiece(j,i,data){
  if(data.byteLength!==sizeAt(j.key,i))throw Error('اندازهٔ قطعه درست نیست');
  j.parts[i]=data;j.progress.set(i,data.byteLength);
  if(cache)try{await cache.put(pieceKey(j.key,i),new Response(data))}catch{j.storageFailed=true}
 }
 async function fetchPiece(j,i,signal,first=false){
  const start=i*pieceSize,end=start+sizeAt(j.key,i)-1;
  const res=await fetch(modelPath(j.key),{cache:'no-store',signal,headers:{Range:'bytes='+start+'-'+end}});
  const whole=res.status===200;
  if(whole&&!first||!whole&&(res.status!==206||res.headers.get('Content-Range')!=='bytes '+start+'-'+end+'/'+j.size))throw Error('پاسخ نامعتبر');
  const reader=res.body.getReader();
  let part=whole?0:i,offset=0,buf=new Uint8Array(sizeAt(j.key,part));
  for(;;){
   const {done,value}=await reader.read();if(signal.aborted)throw Error('توقف');if(done)break;
   bytesRead+=value.length;
   for(let p=0;p<value.length;){
    if(part>=pieceCount(j.key)||(!whole&&part!==i))throw Error('دادهٔ اضافی');
    const length=Math.min(buf.length-offset,value.length-p);
    buf.set(value.subarray(p,p+length),offset);offset+=length;p+=length;
    if(!j.parts[part])j.progress.set(part,offset);
    if(offset===buf.length){
     if(!j.parts[part])await savePiece(j,part,buf);
     part++;offset=0;
     if(whole&&part<pieceCount(j.key))buf=new Uint8Array(sizeAt(j.key,part))
    }
   }
  }
  if(offset||!j.parts[i]||whole&&part!==pieceCount(j.key))throw Error('دریافت ناقص')
 }
 async function run(){
  const ctl=active=new AbortController();
  let problem;
  const queue=[];
  for(const j of jobs){
   j.todo=idsFor(j.key).filter(i=>!j.parts[i]);
   for(const i of j.todo)j.progress.delete(i)
  }
  async function lane(work){
   try{await work()}catch(e){if(!ctl.signal.aborted){problem=e;ctl.abort()}}
  }
  await Promise.all(jobs.map(j=>lane(async()=>{
   if(j.todo.length)await fetchPiece(j,j.todo[0],ctl.signal,true)
  })));
  if(!ctl.signal.aborted){
   for(let i=0;i<Math.max(...jobs.map(j=>j.todo.length));i++)for(const j of jobs){
    const part=j.todo[i];if(part!==undefined&&!j.parts[part])queue.push([j,part])
   }
   await Promise.all(Array.from({length:4},()=>lane(async()=>{
    while(queue.length&&!ctl.signal.aborted){
     const [j,i]=queue.shift();await fetchPiece(j,i,ctl.signal)
    }
   })))
  }
  if(problem)throw problem
 }
 panel.hidden=false;$('studio').classList.add('downloading');lastAt=performance.now();draw();
 const timer=setInterval(draw,350);
 try{
  if(cache)for(const j of jobs)await Promise.all(idsFor(j.key).map(async i=>{
   const piece=await cache.match(pieceKey(j.key,i)).catch(()=>null);
   if(!piece)return;
   const buf=await piece.arrayBuffer();
   if(buf.byteLength===sizeAt(j.key,i)){j.parts[i]=buf;j.progress.set(i,buf.byteLength)}
  }));
  while(true){
   check();
   if(paused){await new Promise(ok=>wake=ok);wake=null;continue}
   try{await run()}catch(e){if(!control.signal.aborted)pause('ارتباط قطع شد. پس از اتصال ادامه دهید.')}
   check();
   if(!paused&&jobs.every(j=>idsFor(j.key).every(i=>j.parts[i])))break
  }
  draw();
  for(const j of jobs){
   const file=new Blob(j.parts,{type:'application/gzip'});
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
   if([...digest].map(v=>v.toString(16).padStart(2,'0')).join('')!==specs[j.key][1]){
    await removePartial(j.key,cache);throw Error('فایل مدل سالم نیست. دوباره دریافت کنید.')
   }
   check();result[j.index]=new Response(file);
   if(store)try{
    await store.put(modelPath(j.key),new Response(file));
    await removePartial(j.key,cache)
   }catch{notify('فضای ذخیرهٔ مدل کافی نیست. مدل موقتاً در حافظه اجرا می‌شود.')}
  }
  return result
 }finally{
  clearInterval(timer);transfer=null;panel.hidden=true;$('studio').classList.remove('downloading');control.signal.onabort=null
 }
}
