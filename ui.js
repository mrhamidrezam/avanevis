'use strict';
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)],on=(id,f)=>$(id).onclick=f,
 esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
 icon=n=>'<i data-lucide="'+n+'"></i>',icons=()=>lucide.createIcons(),fa=n=>Number(n).toLocaleString('fa'),
 stamp=s=>timecode(s,true).slice(s>=3600?0:3,-1),
 fmt=s=>[Math.floor((s||0)/60),Math.floor((s||0)%60)].map(x=>String(x).padStart(2,'0')).join(':'),
 fresh=()=>({id:crypto.randomUUID(),name:'پروژهٔ جدید',folder:'',rows:[],duration:0,updated:Date.now()}),
 player=$('player'),modal=document.querySelector('dialog'),modelKey=l=>['en','ru','uk'].includes(l)?'en-ru-uk':l,
 modelPath=l=>'models/'+modelKey(l)+'.tzf.gz',models={fa:'فارسی','en-ru-uk':'انگلیسی، روسی و اوکراینی',ar:'عربی'},
 cachesName='avanevis-models-v2',bytes=n=>(n/1048576).toFixed(1)+' MB';
let doc=fresh(),docs=[],blob=null,curURL='',db,mode='mic',busy=false,recording=null,sub=false,undo=[],redo=[],timer,noteTimer,peaks=[],batch=[],lastPlay=-1,serviceReady=false,installEvent;
const opt={lang:'fa',noise:true,keep:false,quick:false,beam:1,dict:'',context:true,folderList:[],font:24,color:'#ffffff',word:false,fontStyle:'v',...JSON.parse(localStorage.avaPrefs||'{}')};
function prefs(){localStorage.avaPrefs=JSON.stringify(opt)}
function notify(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('toast').hidden=true,4500)}
function show(title,body){modal.querySelector('h2').textContent=title;$('modal').innerHTML=body;if(!modal.open)modal.showModal();icons()}
on('close',()=>modal.close());
function toggleSide(v){document.body.classList.toggle('open',v);$('shade').hidden=!v}
on('menu',()=>toggleSide(true));on('shade',()=>toggleSide(false));on('closeSide',()=>toggleSide(false));
on('theme',()=>{const d=document.documentElement.dataset;d.theme=localStorage.avaTheme=d.theme==='dark'?'light':'dark';themeIcon()});
function themeIcon(){$('theme').innerHTML=icon(document.documentElement.dataset.theme==='dark'?'sun':'moon');icons()}
function request(store,action,...args){
 return new Promise((ok,no)=>{
 const tx=db.transaction(store,action.startsWith('get')?'readonly':'readwrite'),r=tx.objectStore(store)[action](...args);
 tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error);tx.onerror=()=>no(tx.error)
 })
}
async function init(){
 try{
 const open=indexedDB.open('avanevis-studio',1);
 open.onupgradeneeded=()=>{open.result.createObjectStore('docs',{keyPath:'id'});open.result.createObjectStore('audio')};
 db=await new Promise((ok,no)=>{open.onsuccess=()=>ok(open.result);open.onerror=()=>no(open.error)});
 docs=await request('docs','getAll');
 const recent=docs.find(d=>d.id===localStorage.avaCurrent);
 if(recent&&!busy&&!doc.rows.length)await openDoc(recent)
 }catch{notify('ذخیرهٔ محلی در این مرورگر در دسترس نیست. خروجی بگیرید.')}
 historyList()
}
function text(d=doc){return d.rows.map(r=>(r.speaker?r.speaker+' — ':'')+r.text).join('\n')}
function stats(){
 const s=text().trim();$('stats').textContent=fa(s?s.split(/\s+/).length:0)+' واژه';
 $('empty').hidden=!!(doc.rows.length||$('live').textContent||busy);
 $('review').hidden=busy||!doc.baseRows;$('copy').disabled=!s;$('undo').disabled=busy||!undo.length;$('redo').disabled=busy||!redo.length;
 $('title').textContent=doc.name;
}
function historyList(){
 const q=$('find').value.trim().toLowerCase(),ds=[...docs].sort((a,b)=>b.updated-a.updated);
 if(!ds.some(d=>d.id===doc.id))ds.unshift(doc);
 const filtered=ds.filter(d=>!q||(d.name+' '+text(d)).toLowerCase().includes(q));
 const entry=d=>'<div class="project '+(d.id===doc.id?'selected':'')+'"><button data-open="'+d.id+'">'+icon('audio-lines')+'<span>'+esc(d.name)+'<small>'+fmt(d.duration)+' · '+new Date(d.updated).toLocaleDateString('fa-IR')+'</small></span></button><button title="مدیریت پروژه" data-edit="'+d.id+'">'+icon('ellipsis')+'</button></div>';
 $('history').innerHTML=filtered.filter(d=>!d.folder).map(entry).join('')+opt.folderList.map((n,i)=>'<details open><summary data-folder="'+i+'">'+esc(n)+'</summary>'+filtered.filter(d=>d.folder===n).map(entry).join('')+'</details>').join('')||'نتیجه‌ای پیدا نشد';
 icons()
}
$('find').oninput=historyList;
function save(later=false){
 clearTimeout(timer);stats();$('saved').textContent='…';
 if(later){timer=setTimeout(()=>save(),420);return}
 doc.updated=Date.now();const d=doc;
 docs=[doc,...docs.filter(p=>p.id!==doc.id)];historyList();
 if(!db){$('saved').textContent='ذخیره نشد';return}
 localStorage.avaCurrent=d.id;
 return request('docs','put',d).then(()=>{if(d===doc)$('saved').textContent='ذخیره شد'}).catch(()=>{notify('فضای ذخیره کافی نیست. خروجی بگیرید.');$('saved').textContent='ذخیره نشد'})
}
function flush(){if($('saved').textContent==='…')save()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
function media(file){
 player.pause();player.removeAttribute('src');player.load();if(curURL)URL.revokeObjectURL(curURL);curURL='';blob=file||null;lastPlay=-1;
 $('media').hidden=!file;$('preview').hidden=true;peaks=[];
 if(file){player.src=curURL=URL.createObjectURL(file);player.playbackRate=+$('rate').value}
 $('duration').textContent=fmt(doc.duration);$('clock').textContent=fmt(doc.duration);$('pos').textContent='00:00'
}
async function remember(file){
 media(file);if(doc.hasMedia&&db)await request('audio','delete',doc.id);doc.hasMedia=false;
 if(opt.keep&&db)try{await request('audio','put',file,doc.id);doc.hasMedia=true}catch{notify('ذخیرهٔ فایل ممکن نشد. فقط متن ذخیره می‌شود.')}
}
async function openDoc(d){
 $('queue').hidden=true;
 flush();doc=d;undo=[];redo=[];$('live').textContent=$('speed').textContent=$('saved').textContent='';$('query').value='';$('replacebar').hidden=true;
 localStorage.avaCurrent=d.id;media(null);render();historyList();toggleSide(false);setMode('mic');
 if(d.hasMedia&&db){const file=await request('audio','get',d.id);if(doc===d&&file){media(file);decode(file).then(x=>{if(doc===d)waveData(x)}).catch(()=>{})}}
}
on('new',()=>{if(!busy)openDoc(fresh())});
function manage(d){
 show('مدیریت پروژه','<input id="name" type="text" maxlength="110" value="'+esc(d.name)+'"><label>پوشه<select id="where"><option value="">بدون پوشه</option>'+opt.folderList.map(n=>'<option '+(d.folder===n?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label><button class="primary" id="apply">ذخیره</button><button class="danger" id="remove">حذف پروژه</button>');
 on('apply',async()=>{d.name=$('name').value.trim()||d.name;d.folder=$('where').value;modal.close();if(d===doc)save();else{if(db)await request('docs','put',d);historyList()}});
 on('remove',async()=>{if(!confirm('متن و فایل ذخیره‌شدهٔ این پروژه حذف شود؟'))return;modal.close();if(d===doc){clearTimeout(timer);$('saved').textContent=''}docs=docs.filter(x=>x.id!==d.id);if(db){await request('docs','delete',d.id);await request('audio','delete',d.id)}if(d===doc)openDoc(fresh());else historyList()})
}
on('rename',()=>manage(doc));on('folder',()=>{const n=prompt('نام پوشه')?.trim();if(n&&!opt.folderList.includes(n)){opt.folderList.push(n);prefs();historyList()}});
on('history',e=>{if(busy)return;const b=e.target.closest('button');if(!b)return;const d=docs.find(d=>d.id===(b.dataset.open||b.dataset.edit))||doc;if(d===doc&&b.dataset.open){toggleSide(false);return}if(b.dataset.edit)manage(d);else openDoc(d)});
function snapshot(){undo.push(structuredClone(doc.rows));if(undo.length>40)undo.shift();redo=[]}
function restore(a,b){if(!a.length||busy)return;b.push(doc.rows);doc.rows=a.pop();render();save()}
on('undo',()=>restore(undo,redo));on('redo',()=>restore(redo,undo));
function wordsHTML(r){
 if(!r.words?.length)return esc(r.text);
 return r.words.map((w,i)=>(i&&!w.join?' ':'')+'<span class="'+(w.dual?'enhanced':'')+'" data-t="'+w.start+'">'+esc(w.text)+'</span>').join('')
}
function render(){
 stats();lastPlay=-1;
 $('rows').innerHTML=doc.rows.map((r,i)=>(r.speaker?'<div class="speaker">'+esc(r.speaker)+'</div>':'')+'<div class="seg" data-idx="'+i+'"><button class="stamp" title="پخش از این بخش">'+(sub?stamp(r.start)+' – '+stamp(r.end):fmt(r.start))+'</button><div dir="'+(/[آ-ی]/.test(r.text)?'rtl':'auto')+'" role="textbox" contenteditable="'+(busy?'false':'plaintext-only')+'">'+wordsHTML(r)+'</div><button title="ابزار بخش" class="editseg" '+(busy?'disabled':'')+'>'+icon('ellipsis')+'</button></div>').join('');
 icons();sync()
}
function switchTab(v){sub=v;$('subtools').hidden=!v;$('subTab').classList.toggle('active',v);$('textTab').classList.toggle('active',!v);render()}
on('subTab',()=>switchTab(true));on('textTab',()=>switchTab(false));
$('rows').onfocusin=e=>{if(e.target.isContentEditable)e.target.dataset.editing=''};
$('rows').oninput=e=>{
 const t=e.target;if(!t.isContentEditable)return;
 if(!t.dataset.editing){snapshot();t.dataset.editing='1'}
 const r=doc.rows[+t.parentElement.dataset.idx];r.text=t.innerText;delete r.words;save(true);sync()
};
$('rows').onfocusout=e=>{if(e.target.isContentEditable){const r=doc.rows[+e.target.parentElement.dataset.idx];if(r&&!r.words)e.target.textContent=r.text;flush()}};
on('rows',e=>{
 const seg=e.target.closest('.seg');if(!seg||busy)return;const i=+seg.dataset.idx;
 if(e.target.closest('.editseg'))editSegment(i);
 else if(e.target.closest('.stamp')||e.target.dataset.t){if(!blob)return notify('برای پخش، فایل اصلی را از منوی ابزارها پیوست کنید.');player.currentTime=+(e.target.dataset.t??doc.rows[i].start);player.play().catch(()=>notify('پخش ممکن نشد.'))}
});
on('paste',()=>{$('query').value='';snapshot();const start=doc.rows.at(-1)?.end||0;doc.rows.push({text:'',start,end:start+3});render();save();$('rows').lastElementChild.children[1].focus()});
on('copy',async()=>{try{await navigator.clipboard.writeText(text());notify('متن کپی شد')}catch{notify('اجازهٔ دسترسی به کلیپ‌بورد را بررسی کنید.')}});
on('expand',()=>document.body.classList.toggle('focus'));
on('search',()=>{$('replacebar').hidden=!$('replacebar').hidden;$('query').focus()});
on('closeSearch',()=>{$('replacebar').hidden=true;$('query').value='';$('query').oninput()});
$('query').oninput=()=>all('.seg').forEach((s,i)=>s.hidden=!doc.rows[i].text.toLowerCase().includes($('query').value.toLowerCase()));
function transform(fn){snapshot();doc.rows.forEach(r=>{const t=fn(r.text);if(t!==r.text){r.text=t;delete r.words}});render();save()}
on('replace',()=>{const q=$('query').value;if(q){transform(t=>t.replaceAll(q,$('by').value));$('closeSearch').click()}});
let worker,engineLang,waiting,task=null,canceled=false,aborter,amplitude=0;
function state(t){$('state').textContent=t}
function progress(t,p){state(t);$('progress').hidden=false;if(p==null)$('progress').removeAttribute('value');else $('progress').value=p}
async function unpack(res){
 if(!res.ok)throw Error('دریافت فایل موتور ممکن نشد.');
 const b=await res.arrayBuffer(),v=new Uint8Array(b);
 if(v[0]!==31||v[1]!==139)return b;
 return new Response(new Blob([v]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
let actual=0,profile;
function resetEngine(){dropDual();actual=0;profile=null;worker?.terminate();worker=null;engineLang=null;waiting?.reject(Error('وقفه در پردازش'));waiting=null}
function ask(type,body,transfer=[]){return new Promise((resolve,reject)=>{waiting={resolve,reject,type};worker.postMessage(body,transfer)})}
async function engine(){
 const l=opt.lang,key=[l,dualMode(),maxThreads(),opt.strategy].join('|');if(profile===key&&worker)return;
 resetEngine();state('آماده‌سازی موتور…');
 const [model,enModel]=await downloadGroup(dualMode()?[l,'en']:[l]);if(canceled)throw Error('لغو شد');
 progress('بارگذاری مدل…');
 const split=dualMode()&&opt.strategy==='parallel',n=split?Math.ceil(maxThreads()/2):maxThreads();
 const [rt,buf]=await Promise.all([runtime(n),unpack(model)]);
 if(canceled)throw Error('لغو شد');
 worker=new Worker('engine.js');worker.onmessage=({data:m})=>{
  if(m.type==='error'){console.error(m.text);resetEngine();if(recording)finish();return}
  if(m.type==='events')events(m.ev);
  if(m.type==='progress'&&task){
   let ratio=m.done,eta=ratio>0?(performance.now()-task.t)/1000*(1-ratio)/ratio:0;
   progress('تبدیل '+fa(Math.round(ratio*100))+'٪'+(eta>1?' · حدود '+fmt(eta)+' مانده':''),ratio)
  }
  if(waiting?.type===m.type){const a=waiting;waiting=null;a.resolve(m)}
 };
 worker.onerror=()=>{resetEngine();if(recording)finish()};
 actual=(await ask('ready',{type:'init',...rt})).threads;
 await ask('loaded',{type:'model',file:lKey(),buf},[buf]);engineLang=modelKey(l);
 if(dualMode()){
  try{await prepareDual(split?Math.max(1,maxThreads()-n):n,enModel)}
  catch(e){dropDual();if(canceled)throw e;notify('مدل کمکی در دسترس نیست. تبدیل فقط با فارسی انجام می‌شود.')}
 }
 if(canceled)throw Error('لغو شد');
 if(!dualMode()||english)profile=key;
 updateBadge();$('progress').hidden=true
}
const lKey=()=>modelKey(opt.lang),params=()=>({lang:opt.lang,file:lKey(),beam:+opt.beam,context:!dualMode()&&opt.context?opt.dict.trim():''});
function chunks(words,base){
 const a=[];let g=[];
 function emit(){if(!g.length)return;a.push({words:g,start:g[0].start,end:Math.max(g[0].start+.05,g.at(-1).end),text:g.map((w,i)=>(i&&!w.join?' ':'')+w.text).join('')});g=[]}
 for(const w of words){
  if(!w.text.trim()){emit();continue}
  if(g.length&&(w.start+base-g.at(-1).end>.75||g.length>=9||w.end+base-g[0].start>5))emit();
  g.push({...w,start:Math.max(0,w.start+base),end:Math.max(0,w.end+base)});
  if(/[.؟!。?]$/.test(w.text))emit()
 }
 emit();return a
}
function events(list){
 if(!task)return;
 for(const e of list){
  if(e.type==='commit'||e.type==='replace'){if(e.type==='replace')task.words=[];task.words.push(...e.words);task.partial=''}
  if(e.type==='partial')task.partial=[...e.open,...e.tail].map(w=>w.text).join(' ')
 }
 $('live').textContent=task.words.slice(-75).map(w=>w.text).join(' ')+' '+task.partial;
 $('editor').scrollTop=$('editor').scrollHeight
}
function lock(flag){
 for(const id of ['play','track','rate','skip'])$(id).style.pointerEvents=flag?'none':'';
 busy=flag;all('#dual,#compute,#new,#rename,#settings,#quick,#lang,#modes button,#paste,#more,#backup,#export,#replace,#burn,#history button,#substyle,#folder').forEach(el=>el.disabled=flag);
 $('cancel').hidden=!flag;$('record').disabled=flag;$('hint').hidden=flag;$('progress').hidden=true;
 if(flag){if(!$('guide').hidden)endGuide();document.body.classList.remove('focus');toggleSide(false);canceled=false;player.pause();flush();$('speed').textContent='';$('replacebar').hidden=true}
 else{$('enPreview').textContent='';task=null;$('live').textContent='';$('pause').hidden=true;$('studio').classList.remove('recording');setMode(mode);$('clock').textContent=fmt(doc.duration)}
 render()
}
function setMode(v){
 mode=v;all('#modes button').forEach(b=>b.classList.toggle('active',b.dataset.mode===v));
 const [ic,label,info]={mic:['mic','شروع ضبط','آمادهٔ ضبط'],file:['upload','انتخاب فایل‌ها','صدا و ویدیو · تکی یا گروهی'],screen:['monitor','اشتراک صدا','هنگام اشتراک، صدای تب را فعال کنید']}[mode];
 $('record').innerHTML=icon(ic)+label;state(info);icons();drawWave()
}
all('#modes button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
async function decode(file){
 const ctx=new AudioContext({sampleRate:16000});
 try{
  const a=await ctx.decodeAudioData(await file.arrayBuffer());
  if(a.numberOfChannels===1&&a.sampleRate===16000)return a.getChannelData(0).slice();
  const off=new OfflineAudioContext(1,Math.ceil(a.duration*16000),16000),s=off.createBufferSource();s.buffer=a;s.connect(off.destination);s.start();
  return (await off.startRendering()).getChannelData(0).slice()
 }finally{await ctx.close()}
}
async function recognize(x,base=0){
 if(canceled)throw Error('لغو شد');
 task={words:[],partial:'',t:performance.now()};
 progress('در حال تبدیل…',0);
 const dual=dualReady(),seconds=x.length/16000;
 const second=dual&&opt.strategy==='parallel'?englishPass(x.slice()).catch(()=>null):null;
 const scoring=dual?scan(x).catch(()=>null):null;
 await ask('filedone',{type:'file',...params(),x},dual?[]:[x.buffer]);
 let words=task.words;
 if(dual){
  task.baseRows=chunks(words,base);
  words=await blend(words,x,scoring,second)
 }
 if(canceled)throw Error('لغو شد');
 $('speed').textContent=(seconds*1000/(performance.now()-task.t)).toFixed(1)+'× سرعت واقعی';
 return chunks(words,base)
}
function failure(e){console.warn(e);if(!canceled)notify(e.name==='NotAllowedError'?'اجازهٔ ضبط داده نشد. دسترسی مرورگر را بررسی کنید.':e.name==='EncodingError'?'مرورگر این فرمت را نخواند. MP3 یا WAV امتحان کنید.':/[آ-ی]/.test(e.message)?e.message:'پردازش ناموفق بود. اتصال، حافظه و پشتیبانی مرورگر را بررسی کنید.')}
async function processFiles(list){
 if(!list.length||busy)return;
 lock(true);batch=[];$('queue').hidden=list.length<2;
 let errors=0;
 try{
  await engine();
  for(const [i,f] of list.entries()){
   if(canceled)break;
   $('queue').textContent='فایل '+fa(i+1)+' از '+fa(list.length)+' · '+f.name;
   try{
    state('خواندن فایل…');const x=await decode(f);if(canceled)break;
    const duration=x.length/16000,trace=samplePeaks(x);
    $('clock').textContent=fmt(duration);
    const rows=await recognize(x);if(canceled)break;
    if(!rows.length)throw Error('در این فایل گفتاری پیدا نشد.');
    const current=doc;doc={...fresh(),name:f.name.replace(/\.[^.]+$/,'')||f.name,rows,duration,folder:current.folder};
    undo=[];redo=[];keepBase(rows);await remember(f);peaks=trace;drawTrack();$('live').textContent='';render();await save();batch.push(doc)
   }catch(e){errors++;failure(e);if(!worker)break}
  }
 }catch(e){failure(e)}
 finally{
  lock(false);
  if(list.length>1){$('queue').innerHTML=fa(batch.length)+' فایل تبدیل شد · '+fa(errors)+' خطا '+(batch.length?'<button id="zipBatch">دانلود گروهی ZIP</button>':'');if(batch.length)on('zipBatch',()=>zipTexts(batch))}
  if(batch.length)state('تبدیل انجام شد')
 }
}
$('files').onchange=()=>{const files=[...$('files').files];$('files').value='';processFiles(files)};
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();if(!busy&&!modal.open)processFiles([...e.dataTransfer.files])};
function makeWav(parts){
 const size=parts.reduce((a,c)=>a+c.length,0)*2,h=new DataView(new ArrayBuffer(44)),put=(i,t)=>[...t].forEach((c,j)=>h.setUint8(i+j,c.charCodeAt(0)));
 put(0,'RIFF');put(8,'WAVEfmt ');put(36,'data');
 for(const [i,v] of [[4,size+36],[16,16],[24,16000],[28,32000],[40,size]])h.setUint32(i,v,true);
 for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]])h.setUint16(i,v,true);
 return new Blob([h,...parts.map(c=>Int16Array.from(c,v=>Math.max(-32768,Math.min(32767,v*32767))))],{type:'audio/wav'})
}
async function start(){
 if(busy)return;if(!quickDown)releaseQuick=false;lock(true);$('queue').hidden=true;let stream,ctx;
 try{
  state('اجازهٔ دسترسی به صدا…');
  if(mode==='screen'&&!navigator.mediaDevices?.getDisplayMedia)throw Error('ضبط صدای سیستم در این مرورگر پشتیبانی نمی‌شود.');
  stream=mode==='screen'?await navigator.mediaDevices.getDisplayMedia({audio:true,video:true}):await navigator.mediaDevices.getUserMedia({audio:{noiseSuppression:opt.noise,echoCancellation:opt.noise,autoGainControl:opt.noise}});
  if(!stream.getAudioTracks().length)throw Error('گزینهٔ اشتراک صدای تب را هم فعال کنید.');
  ctx=new AudioContext();await ctx.resume();await ctx.audioWorklet.addModule('capture.js');
  if(canceled)throw Error('لغو شد');await engine();if(canceled||!stream.active)throw Error('ضبط لغو شد.');
  const node=new AudioWorkletNode(ctx,'p',{numberOfInputs:1,numberOfOutputs:0,channelCount:1,channelCountMode:'explicit'});
  const r=recording={stream,ctx,node,parts:[],samples:0,paused:false};
  task={words:[],partial:''};
  worker.postMessage({type:'start',...params()});
  if(dualReady()&&opt.strategy==='parallel')r.extra=liveEnglish();
  node.port.onmessage=({data:x})=>{
   if(recording!==r||r.paused)return;
   r.extra?.push(x);r.parts.push(x.slice());r.samples+=x.length;
   amplitude=Math.max(amplitude,Math.max(...x)*3);
   $('clock').textContent=fmt(r.samples/16000);
   worker.postMessage({type:'audio',x},[x.buffer])
  };
  ctx.createMediaStreamSource(stream).connect(node);stream.getTracks().forEach(t=>t.onended=()=>{if(recording===r)finish()});
  $('studio').classList.add('recording');$('record').disabled=false;$('record').innerHTML=icon('square')+' پایان ضبط';
  $('pause').hidden=false;$('pause').innerHTML=icon('pause');$('clock').textContent='00:00';icons();state('در حال ضبط');drawWave();
  if(releaseQuick){releaseQuick=false;finish()}
 }catch(e){stream?.getTracks().forEach(t=>t.stop());ctx?.close();recording=null;lock(false);failure(e)}
}
async function finish(){
 const r=recording;if(!r)return;recording=null;
 r.stream.getTracks().forEach(t=>t.stop());r.ctx.close();$('pause').hidden=true;$('record').disabled=true;
 try{
  if(canceled){resetEngine();return}
  if(!worker)throw Error('موتور متوقف شد.');
  const second=r.extra?.finish().catch(()=>null);await ask('stopped',{type:'stop'});
  if(!r.samples||canceled)return;
  let finalWords=task.words;
  if(dualReady()){
   const x=new Float32Array(r.samples);let offset=0;
   for(const p of r.parts){x.set(p,offset);offset+=p.length}
   task.baseRows=chunks(finalWords,0);
   finalWords=await blend(finalWords,x,scan(x).catch(()=>null),second)
  }
  if(canceled)return;
  const rows=chunks(finalWords,0),duration=r.samples/16000;
  const empty=!doc.rows.length&&!blob;
  doc={...fresh(),...(empty?{id:doc.id}:{}),folder:doc.folder,name:empty&&doc.name!=='پروژهٔ جدید'?doc.name:'ضبط '+new Date().toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}),rows,duration};
  undo=[];redo=[];keepBase(rows);await remember(makeWav(r.parts));waveData(Float32Array.from(r.parts.map(x=>Math.max(...x))));await save();
  if(!rows.length)notify('گفتاری پیدا نشد. صدای ضبط‌شده برای پخش آماده است.')
 }catch(e){failure(e)}finally{lock(false)}
}
on('record',()=>recording?finish():mode==='file'?$('files').click():start());
on('cancel',()=>{if(recording&&!confirm('ضبط فعلی دور ریخته شود؟'))return;canceled=true;aborter?.abort();if(recording)finish();else resetEngine()});
on('pause',()=>{if(!recording)return;recording.paused=!recording.paused;$('pause').innerHTML=icon(recording.paused?'play':'pause');state(recording.paused?'ضبط متوقف است':'در حال ضبط');icons()});
let quickDown=false,releaseQuick=false;
document.addEventListener('keydown',e=>{
 if(e.target.isContentEditable||e.target.matches('input,select,textarea')||modal.open)return;
 if(e.key==='Escape')document.body.classList.remove('focus');
 if(e.code==='Space'&&!e.repeat&&!e.target.closest('button')){
  e.preventDefault();
  if(opt.quick&&mode==='mic'&&!busy){quickDown=true;releaseQuick=false;start()}
  else if(!busy&&blob)$('play').click()
 }
});
function release(){if(!quickDown)return;quickDown=false;releaseQuick=true;if(recording){releaseQuick=false;finish()}}
window.addEventListener('keyup',e=>{if(e.code==='Space')release()});window.addEventListener('blur',release);

function drawWave(t=0){
 const c=$('wave'),g=c.getContext('2d');c.width=1800;c.height=350;
 const grad=g.createLinearGradient(0,0,c.width,0);
 ['#9484ff22','#74e1ff','#b393ff','#c398ff','#ff98c6','#987cff44'].forEach((color,i)=>grad.addColorStop(i/5,color));
 g.strokeStyle=grad;g.fillStyle=grad;
 for(let i=0;i<190;i++){
  const u=i/190;g.globalAlpha=.5;g.fillRect(u*c.width,173,2,3)
 }
 const a=recording?Math.min(1.3,.13+amplitude):1;
 for(let j=0;j<53;j++){
  const k=j/52;g.lineWidth=j%17===0?2.4:1.25;g.globalAlpha=.18+.45*Math.pow(k,5);g.beginPath();
  for(let x=0;x<=1800;x+=4){
   const u=x/1800,env=Math.pow(Math.sin(u*Math.PI),.68);
   const y=175+a*env*(82*Math.sin(17*u+k*3+t)*Math.cos(9*u-k*2.5)+65*Math.sin(26*u+k*3.6-t)*Math.sin(9*u+k*1.8));
   g.lineTo(x,y)
  }g.stroke()
 }
 if(recording){amplitude*=.8;setTimeout(()=>drawWave(t+.16),55)}
}
function samplePeaks(x){
 const a=new Array(260).fill(0);
 for(let i=0;i<x.length;i+=Math.max(1,Math.floor(x.length/150000))) {let k=Math.floor(i*260/x.length);a[k]=Math.max(a[k],Math.abs(x[i]))}
 return a
}
function waveData(x){peaks=samplePeaks(x);drawTrack()}
function drawTrack(){
 const c=$('track'),g=c.getContext('2d'),p=player.currentTime/(player.duration||1);
 c.width=1040;c.height=90;const mx=Math.max(.025,...peaks);
 peaks.forEach((v,i)=>{g.fillStyle=i/260<=p?'#7753f8':'#b2adcd';const h=4+82*Math.sqrt(v/mx);g.fillRect(i*4,45-h/2,2.9,h)});
 c.setAttribute('aria-valuenow',Math.round(p*100))
}
function segmentAt(t){return doc.rows.findIndex(r=>r.start<=t&&t<r.end)}
function capText(t){
 const r=doc.rows[segmentAt(t)];if(!r)return '';
 return opt.word&&r.words?.length?r.words.find(w=>t>=w.start&&t<w.end)?.text||'':r.text
}
function sync(){
 if(!blob)return;
 const t=player.currentTime;
 $('pos').textContent=fmt(t);drawTrack();
 const i=segmentAt(t);
 if(i!==lastPlay){$('rows').querySelector('[data-idx="'+lastPlay+'"]')?.classList.remove('playing');const el=$('rows').querySelector('[data-idx="'+i+'"]');el?.classList.add('playing');
 if(el&&!player.paused&&!document.activeElement?.isContentEditable){const ed=$('editor');if(el.offsetTop<ed.scrollTop||el.offsetTop+el.offsetHeight>ed.scrollTop+ed.clientHeight)ed.scrollTop=el.offsetTop-20}
 lastPlay=i}
 const curr=$('rows').querySelector('[data-idx="'+i+'"]'),w=doc.rows[i]?.words;
 document.querySelector('.now')?.classList.remove('now');
 if(w&&curr){const k=w.findIndex(v=>v.start<=t&&v.end>t);if(k>=0)curr.children[1].querySelectorAll('[data-t]')[k]?.classList.add('now')}
 if(!$('preview').hidden){
  const cap=capText(t);$('captions').innerHTML=cap?'<span>'+esc(cap)+'</span>':'';
  Object.assign($('captions').style,{fontSize:opt.font+'px',fontFamily:opt.fontStyle,color:opt.color})
 }
 if(!player.paused&&i<0&&$('skip').classList.contains('active')&&!burning){
  const next=doc.rows.find(r=>r.start>t);if(next&&next.start-t>1.25)player.currentTime=next.start-.1
 }
}
let raf;
function frame(){sync();if(!player.paused)raf=requestAnimationFrame(frame)}
player.onplay=()=>{$('play').innerHTML=icon('pause');icons();cancelAnimationFrame(raf);frame()};
player.onpause=()=>{$('play').innerHTML=icon('play');icons();sync()};
player.onseeked=sync;
player.onloadedmetadata=()=>{$('preview').hidden=!player.videoWidth;$('duration').textContent=fmt(player.duration);drawTrack()};
on('play',()=>player.paused?player.play().catch(()=>notify('فرمت پخش پشتیبانی نمی‌شود.')):player.pause());
on('track',e=>{if(isFinite(player.duration))player.currentTime=player.duration*e.offsetX/$('track').clientWidth});
$('track').onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key))player.currentTime+=e.key==='ArrowRight'?5:-5};
$('rate').onchange=()=>player.playbackRate=+$('rate').value;
on('skip',()=>{$('skip').classList.toggle('active');notify($('skip').classList.contains('active')?'پرش از فاصله‌های بدون متن فعال شد.':'پخش عادی')});
function editSegment(i){
 const r=doc.rows[i];player.pause();
 show('ویرایش بخش','<textarea id="sentence" rows="4" dir="auto">'+esc(r.text)+'</textarea><input id="speaker" placeholder="نام گوینده (اختیاری)" value="'+esc(r.speaker)+'"><div class="grid"><div>آغاز (ثانیه)<input id="from" style="width:100%" type="number" step=".01" min="0" value="'+r.start.toFixed(2)+'"></div><div>پایان (ثانیه)<input id="to" style="width:100%" type="number" step=".01" value="'+r.end.toFixed(2)+'"></div></div><p id="warning">پس از تغییر، زمان پخش در سطح همین بخش حفظ می‌شود.</p><button class="primary" id="apply">ثبت تغییرات</button><button id="retry">تشخیص دوبارهٔ این بازه</button><button id="split">تقسیم متن در محل نشانگر</button><button id="del" class="danger">حذف بخش</button>');
 const update=rows=>{snapshot();doc.rows.splice(i,1,...rows);modal.close();save();render()};
 const times=()=>{let a=+$('from').value,b=+$('to').value;if(!(a>=0&&b>a&&a>=(doc.rows[i-1]?.end||0)-.01&&b<=(doc.rows[i+1]?.start??Infinity)+.01)){$('warning').textContent='زمان نامعتبر یا هم‌پوشانی با بخش دیگر';return}return {start:a,end:b,text:$('sentence').value,speaker:$('speaker').value.trim()}};
 on('apply',()=>{const v=times();if(v)update([v])});
 on('del',()=>update([]));
 on('split',()=>{const v=times(),k=$('sentence').selectionStart;if(!v||k<1||k>=v.text.length){$('warning').textContent='محل تقسیم را بین کلمات انتخاب کنید.';return}
 const mid=v.start+(v.end-v.start)*k/v.text.length;update([{...v,end:mid,text:v.text.slice(0,k).trim()},{...v,start:mid,text:v.text.slice(k).trim()}])});
 $('retry').disabled=!blob;
 on('retry',async()=>{const v=times();if(!v)return;modal.close();lock(true);
 try{await engine();const x=(await decode(blob)).slice(Math.round(v.start*16000),Math.round(v.end*16000));if(!x.length)throw Error('این بازه خارج از فایل است.');
 const rows=await recognize(x,v.start);if(rows.length&&!canceled)update(rows);else notify('متن قبلی حفظ شد.')}catch(e){failure(e)}finally{lock(false)}})
}
on('substyle',()=>{
 show('ظاهر زیرنویس','<label>اندازه<input type="range" id="size" min="12" max="42" value="'+opt.font+'"></label><label>رنگ<input type="color" id="color" value="'+opt.color+'"></label><label>فونت<select id="fontStyle"><option value="v">استعداد</option><option value="Tahoma">Tahoma</option><option value="serif">Serif</option></select></label><label>واژه‌به‌واژه<input id="word" type="checkbox"></label><p>در بخش‌های ویرایش‌شده متن کامل بخش نمایش داده می‌شود.</p><button id="apply" class="primary">تأیید</button>');
 $('word').checked=opt.word;$('fontStyle').value=opt.fontStyle;
 on('apply',()=>{Object.assign(opt,{font:+$('size').value,color:$('color').value,word:$('word').checked,fontStyle:$('fontStyle').value});prefs();modal.close();sync()})
});
on('more',()=>{show('ابزار متن','<input id="attach" type="file" accept="audio/*,video/*" hidden><button id="linkaudio">پیوست فایل اصلی برای پخش</button><button id="voices">گروه‌بندی گویندگان · آزمایشی</button><button id="nums">تبدیل عددهای گفتاری به رقم</button><button id="cleanup">مرتب‌سازی فاصله و نشانه‌ها</button><button id="gloss">واژه‌نامه و تنظیمات تشخیص</button><p>تبدیل عددها قاعده‌محور است. متن را بازبینی کنید یا از واگرد استفاده کنید.</p>');
 on('voices',speakers);on('gloss',settings);on('linkaudio',()=>$('attach').click());
 $('attach').onchange=async e=>{const f=e.target.files[0];if(!f)return;modal.close();lock(true);try{const x=await decode(f);if(canceled)return;await remember(f);doc.duration=x.length/16000;waveData(x);save()}catch(e){failure(e)}finally{lock(false)}};
 on('nums',()=>{modal.close();transform(toDigits)});on('cleanup',()=>{modal.close();transform(t=>t.trim().replace(/ +/g,' ').replace(/ +([،.؟!])/g,'$1').replace(/([،؟!])(?=\S)/g,'$1 '))})
});
function toDigits(t){
 const dict={};['صفر یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده','بیست سی چهل پنجاه شصت هفتاد هشتاد نود','صد دویست سیصد چهارصد پانصد ششصد هفتصد هشتصد نهصد'].forEach((s,j)=>s.split(' ').forEach((w,i)=>dict[w]=j===0?i:j===1?(i+2)*10:(i+1)*100));
 const words=Object.keys(dict).join('|'),re=new RegExp('(?<![\\p{L}‌])(?:'+words+')(?: و (?:'+words+'))*(?![\\p{L}‌])','gu');
 return t.replace(re,s=>{const v=s.split(' و ').map(w=>dict[w]);return v.every((n,i)=>!i||v[i-1]>=20&&n<(v[i-1]>=100?100:10))?fa(v.reduce((a,b)=>a+b)):v.map(fa).join(' و ')})
}
$('lang').value=opt.lang;
$('lang').onchange=()=>{opt.lang=$('lang').value;resetEngine();prefs();updateBadge();notify('مدل در اولین استفاده دریافت می‌شود.')};
async function settings(){
 const options=[['threaded','پردازش چندرشته‌ای خودکار'],['noise','کاهش نویز میکروفون'],['keep','ذخیرهٔ فایل ضبط و ورودی‌های بعدی'],['quick','ضبط با نگه‌داشتن Space'],['context','تقویت واژه‌های تخصصی']];
 show('تنظیمات استودیو','<div class="engineInfo"><b>پردازش روی دستگاه</b><p>'+(self.crossOriginIsolated&&self.SharedArrayBuffer?'تا '+fa(cores())+' رشته در این مرورگر':'فعلاً تک‌رشته‌ای؛ یک بار صفحه را تازه کنید.')+'</p><label>روش دوزبانه<select id="strategy"><option value="selective">بازبینی انتخابی</option><option value="parallel">پردازش موازی</option></select></label><p>دکمهٔ «دوزبانه» را کنار فارسی روشن کنید. در حالت انتخابی، پس از ضبط فقط بخش‌های احتمالی انگلیسی بازبینی می‌شوند. در حالت موازی هر دو مدل کل صدا را می‌شنوند. متن نهایی پس از توقف آماده می‌شود. هیچ‌کدام به واژه‌نامه نیاز ندارد.</p></div><label>تشخیص گفتار<select id="beam"><option value="1">سریع</option><option value="4">جستجوی گسترده‌تر</option></select></label>'+options.map(([k,t])=>'<label>'+t+'<input type="checkbox" id="opt'+k+'" '+(opt[k]?'checked':'')+'></label>').join('')+'<textarea id="dict" rows="3" placeholder="واژه‌نامهٔ شخصی، مثلاً GitHub، Detection و TinyASR" dir="auto">'+esc(opt.dict)+'</textarea><p>حداکثر ۳۲ عبارت مهم را پیشنهاد کنید. نگارش انگلیسی تضمین نمی‌شود. تغییرات برای تبدیل بعدی است.</p><button id="apply" class="primary">ذخیره تنظیمات</button><b>مدل‌های آفلاین</b><p id="cacheInfo"></p><div id="downloads"></div><button id="install2">نصب برنامه</button><button id="help2">راهنمای کار</button>');
 $('strategy').value=opt.strategy;$('beam').value=opt.beam;
 on('apply',()=>{for(const [k] of options)opt[k]=$('opt'+k).checked;opt.beam=+$('beam').value;opt.strategy=$('strategy').value;resetEngine();updateBadge();opt.dict=$('dict').value.slice(0,1500);prefs();modal.close();notify('تنظیمات ذخیره شد')});
 on('install2',install);on('help2',help);
 if(!window.caches){$('cacheInfo').textContent='ذخیرهٔ آفلاین پشتیبانی نمی‌شود.';return}
 const cache=await caches.open(cachesName);if(!$('downloads'))return;
 $('cacheInfo').textContent=serviceReady?'صفحه برای اجرای آفلاین ذخیره شده است. مدل زبان موردنظر را هم دریافت کنید.':'ذخیرهٔ صفحهٔ آفلاین هنوز تأیید نشده است.';
 for(const [l,label] of Object.entries(models)){
  const r=await cache.match(modelPath(l)),received=r?0:await partialSize(l).catch(()=>0);if(!$('downloads'))return;
  const row=document.createElement('div');row.className='row between';row.style.margin='10px 0';
  row.innerHTML='<span>'+label+(received?'<small class=partial>'+fa(Math.floor(received/specs[l][0]*100))+'٪ ذخیره شده</small>':'')+'</span><button>'+(r?'حذف':received?'ادامه':'دریافت')+' · '+({fa:36,ar:31,'en-ru-uk':33})[l]+' MB</button>';
  row.lastElementChild.onclick=async()=>{
   if(r){await cache.delete(modelPath(l));await removePartial(l,await safeCache(partStore));resetEngine();updateBadge();settings();return}
   modal.close();lock(true);
   try{await downloadModel(l);if(await cache.match(modelPath(l)))notify('مدل ذخیره شد')}catch(e){failure(e)}finally{lock(false)}
  };
  $('downloads').append(row)
 }
}
on('settings',settings);on('quick',settings);
function help(){show('راهنمای آوانویس','<button class="primary" id="showGuide">مرور راهنمای شروع</button><p>۱. زبان را انتخاب کنید. برای اولین استفاده حدود ۳۶ مگابایت مدل فارسی دانلود می‌شود. هر ضبط یا فایل یک پروژهٔ جداگانه می‌سازد.</p><p>۲. در حالت صدای سیستم، تب مرورگر و گزینهٔ اشتراک صدای آن را انتخاب کنید. ویدیوی صفحه ضبط نمی‌شود.</p><p>۳. روی واژه بزنید تا از همان لحظه پخش شود. برای ویرایش مستقیم در متن تایپ کنید. با تغییر متن، زمان کل بخش حفظ می‌شود و زمان تک‌واژه‌ها کنار می‌رود. از منوی سه‌نقطهٔ هر بخش می‌توان آن را دوباره تشخیص داد.</p><p>۴. پروژه‌ها فقط در این مرورگرند. ذخیرهٔ فایل اصلی را از تنظیمات روشن کنید. پیش از پاک کردن داده‌های مرورگر، پشتیبان بگیرید. خروجی PDF از پنجرهٔ چاپ گرفته می‌شود.</p><p>با Space پخش را کنترل کنید یا ضبط سریع را در تنظیمات فعال کنید. برای خروج از نمای تمرکز Esc بزنید.</p><a href="https://github.com/mrhamidrezam/avanevis">کد و مجوزها ↗</a>');on('showGuide',()=>{modal.close();toggleSide(false);guide(0,true)})}
on('help',help);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false});
async function install(){if(installEvent){await installEvent.prompt();installEvent=null;$('install').hidden=true}else show('نصب آوانویس','<p>در Chrome یا Edge گزینهٔ Install را از منوی مرورگر انتخاب کنید. در Safari آیفون، در منوی اشتراک‌گذاری Add to Home Screen را بزنید.</p>')}
on('install',install);
async function offline(){
 if(!navigator.serviceWorker)return;
 try{
  await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'});await navigator.serviceWorker.ready;
  serviceReady=await caches.has('avanevis-shell-220')&&!!(await (await caches.open('avanevis-shell-220')).match('index.html'));
  if(serviceReady&&!crossOriginIsolated&&navigator.serviceWorker.controller&&!sessionStorage.avaIsolated&&!busy&&!doc.rows.length&&!modal.open&&document.visibilityState==='visible'){
    sessionStorage.avaIsolated='1';location.reload();return
  }
  if(serviceReady)$('offline').textContent='صفحه آمادهٔ استفادهٔ آفلاین'
 }catch(e){console.warn(e)}
}
let burning=false;
opt.threaded??=true;setupDual();themeIcon();setMode('mic');render();historyList();init();offline();if(!localStorage.avaGuide22)guide(0);
async function speakers(){
 show('گروه‌بندی گویندگان · آزمایشی','<p>بخش‌ها بر اساس زیر و بمی و ویژگی‌های صوتی گروه‌بندی می‌شوند. این تخمین برای صدای هم‌زمان، نویز و جمله‌های کوتاه خطا دارد. تعداد گویندگان را خودتان انتخاب و برچسب هر بخش را بازبینی کنید.</p><label>تعداد گویندگان<select id="num"><option>2</option><option>3</option><option>4</option></select></label><button class="primary" id="group">گروه‌بندی روی دستگاه</button><button id="ungroup">حذف برچسب‌ها</button><p id="reason"></p>');
 if(!blob||doc.rows.length<2){$('group').disabled=true;$('reason').textContent='برای تحلیل، فایل صدا و دست‌کم دو بخش متن لازم است.'}
 on('ungroup',()=>{snapshot();doc.rows.forEach(r=>delete r.speaker);modal.close();render();save()});
 on('group',async()=>{
  const k=+$('num').value;if(doc.rows.length<k){$('reason').textContent='تعداد بخش‌ها کافی نیست.';return}
  modal.close();lock(true);state('در حال بررسی بخش‌های صوتی…');const w=new Worker('speakers.js');
  try{
   const x=await decode(blob);if(canceled)return;
   const groups=await new Promise((ok,no)=>{w.onmessage=e=>ok(e.data);w.onerror=()=>no(Error('گروه‌بندی ممکن نشد.'));w.postMessage({x,rows:doc.rows,k},[x.buffer])});
   if(!canceled){snapshot();doc.rows.forEach((r,i)=>r.speaker='گوینده '+fa(groups[i]+1));save();notify('برچسب‌های تقریبی را از منوی هر بخش ویرایش کنید.')}
  }catch(e){failure(e)}finally{w.terminate();lock(false)}
 })
}

function endGuide(){
 $('guide').hidden=true;
 localStorage.avaGuide22='1';
}
function guide(i,inModal=false){
 const steps=[
  ['mic','از صدای خودتان شروع کنید','«شروع ضبط» را بزنید یا از بخش «فایل» صدا و ویدیو انتخاب کنید.'],
  ['cloud-download','یک بار دانلود، بعد آفلاین','مدل فارسی حدود ۳۶ مگابایت است. اگر دانلود قطع شد، از تنظیمات ادامه دهید.'],
  ['audio-lines','بشنوید، ویرایش کنید و خروجی بگیرید','برای پخش روی واژه بزنید. متن را همان‌جا ویرایش کنید و از «خروجی» فایل بگیرید.']
 ];
 const [glyph,title,info]=steps[i];
 const body='<div class="walk"><span class="guideIcon">'+icon(glyph)+'</span><b>'+title+'</b><span>'+info+'</span><div class="row center guideNav">'+
  '<button id="skipGuide">'+(i?'قبلی':'رد کردن')+'</button><div aria-label="مرحله '+fa(i+1)+' از ۳">'+steps.map((_,j)=>'<i class="'+(i===j?'here':'')+'"></i>').join('')+
  '</div><button id="nextGuide">'+(i===2?'تمام':'بعدی')+icon('arrow-left')+'</button></div></div>';
 if(inModal){endGuide();show('شروع کار با آوانویس',body)}
 else{$('guide').hidden=false;$('guide').innerHTML=body;icons()}
 on('nextGuide',()=>{if(i===2){endGuide();if(inModal)modal.close()}else guide(i+1,inModal)});
 on('skipGuide',()=>{if(i)guide(i-1,inModal);else{endGuide();if(inModal)modal.close()}})
}
