// Independent, timed recognizers. Secondary passes never use the personal glossary.
const dualMode=()=>opt.lang==='fa'&&!!opt.dual;
const cores=()=>Math.min(4,navigator.hardwareConcurrency||2);
function maxThreads(){return self.crossOriginIsolated&&self.SharedArrayBuffer&&opt.threaded!==false?cores():1}
async function runtime(threadCount){
 const read=async name=>{const r=await fetch(name);if(!r.ok)throw Error('دریافت موتور ناموفق بود');return r.arrayBuffer()};
 const [wasm,vad,para,mt,helper]=await Promise.all([read('tinyasr.wasm'),...['silero_vad.onnx','tinypar.tpar'].map(k=>fetch('models/'+k+'.gz').then(unpack)),threadCount>1?read('tinyasr-mt.wasm').catch(()=>null):null,threadCount>1?fetch('helper.js').then(r=>r.text()).catch(()=>''):null]);
 return {wasm,vad,para,mt,helper,threads:mt&&helper?threadCount:1}
}
function channel(script){
 const w=new Worker(script);let pending,dead=false;
 function close(){
  dead=true;w.terminate();pending?.reject(Error('توقف موتور کمکی'));pending=null
 }
 w.onerror=close;
 w.onmessage=({data:m})=>{
  if(m.type==='error'){console.warn(m.text);close();return}
  if(m.type==='events'&&client.preview)client.preview(m.ev);
  if(m.type==='events'&&pending)for(const e of m.ev)if(e.type==='commit')pending.words.push(...e.words);
  if(m.type===pending?.type){const q=pending;pending=null;q.resolve({...m,words:q.words})}
 };
 const client={close,send:(m,t=[])=>w.postMessage(m,t),request:(type,msg,transfer=[])=>new Promise((resolve,reject)=>{
  if(dead||pending)return reject(Error('موتور در دسترس نیست.'));
  pending={type,resolve,reject,words:[]};w.postMessage(msg,transfer)
 })};return client
}
let english,lid,langIDs,auxCount=0;
function dropDual(){english?.close();lid?.close();english=lid=null;auxCount=0}
async function prepareDual(n){
 const en=english=channel('engine.js'),det=lid=channel('lid.js');
 const [rt,model]=await Promise.all([runtime(n),fetch('models/tinylid.bin.gz').then(unpack)]);
 const info=await det.request('ready',{type:'init',wasm:rt.wasm,threads:1,model});
 langIDs=['en','fa'].map(l=>info.langs.indexOf(l));
 if(langIDs.includes(-1))throw Error('زبان پیدا نشد');
 auxCount=(await en.request('ready',{type:'init',...rt})).threads;
 const buf=await unpack(await downloadModel('en'));
 await en.request('loaded',{type:'model',file:'en-ru-uk',buf},[buf])
}
async function englishPass(x){
 return (await english.request('filedone',{type:'file',file:'en-ru-uk',lang:'en',x,beam:4,context:''},[x.buffer])).words
}
async function scan(x){
 const out=[];
 for(let start=0;start<x.length;start+=9600){
  const end=Math.min(x.length,start+19200);
  if(end-start<4000)break;
  const part=x.slice(start,end);
  const {probs:p}=await lid.request('probs',{type:'predict',x:part},[part.buffer]);
  if(p)out.push({at:(start+end)/32000,en:p[langIDs[0]],fa:p[langIDs[1]]});
  if(end===x.length)break
 }
 return out
}
function updateBadge(){
 const d=dualMode();$('dual').hidden=opt.lang!=='fa';$('dual').setAttribute('aria-pressed',String(d));
 const total=actual?(opt.strategy==='parallel'?actual+auxCount:actual):maxThreads();
 $('threads').textContent=(actual?'':'تا ')+fa(total)+' رشته'+(english&&d?' · FA + EN':'');
}
function setupDual(){
 opt.strategy=opt.strategy||'selective';
 updateBadge();on('review',review);
 on('dual',()=>{if(busy)return;opt.dual=!opt.dual;resetEngine();prefs();updateBadge();notify(opt.dual?'فارسی + انگلیسی · بدون واژه‌نامه · دریافت اولیهٔ مدل دوم ۳۳ مگابایت':'فقط مدل فارسی')});
 on('compute',()=>{if(!busy)settings()})
}
// Smooth neighbouring language votes and snap tentative cuts to low-energy gaps.
function spansOf(x,scores){
 const dur=x.length/16000, cuts=[0];let quiet=0,peak=0;
 for(let i=0;i<x.length;i+=5)peak=Math.max(peak,Math.abs(x[i]));
 for(let i=0;i<x.length;i+=320){
  let sq=0;for(let j=i;j<i+320&&j<x.length;j+=4)sq+=x[j]*x[j];
  if(sq<80*(peak*.014)**2)quiet+=.02;
  else{if(quiet>=.13)cuts.push(i/16000-quiet/2);quiet=0}
 }
 cuts.push(dur);
 const spans=[];
 for(const s of scores){
  if(s.en<.085||s.en<2.2*s.fa)continue;
  const near=v=>{
   let lo=0,hi=cuts.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(cuts[mid]<v)lo=mid+1;else hi=mid}
   return v-(cuts[lo-1]??-Infinity)<(cuts[lo]??Infinity)-v?cuts[lo-1]:cuts[lo]??v
  };
  const snap=v=>{const t=near(v);return Math.abs(t-v)<.426?t:v};
  let a=Math.max(0,snap(s.at-.52)),b=Math.min(dur,snap(s.at+.52));
  if(b-a<.3)continue;
  const last=spans.at(-1);
  if(last&&last.b>=a-.085){last.b=Math.max(last.b,b);last.score=Math.max(last.score,s.en)}
  else spans.push({a,b,score:s.en})
 }
 return spans
}
async function selective(x,spans){
 const words=[];
 for(const {a,b} of spans){
  if(canceled)throw Error('لغو شد');
  const raw=x.subarray(a*16000,b*16000);
  const padded=new Float32Array(raw.length+11200);padded.set(raw,3200);
  for(const w of await englishPass(padded))words.push({...w,start:Math.max(a,w.start+a-.2),end:Math.min(b,w.end+a-.2)})
 }
 return words
}
function fuse(primary,secondary,spans){
 const out=primary.map(w=>({...w}));
 for(const {a,b,score} of spans){
  const inside=w=>{const mid=(w.start+w.end)/2;return mid>=a&&mid<b};
  const candidates=secondary.filter(w=>inside(w)&&w.start<w.end&&/[a-z]/i.test(w.text));
  if(!candidates.length)continue;
  const from=Math.max(a-.2,candidates[0].start-.22),to=Math.min(b,candidates.at(-1).end+.08);
  const first=out.findIndex(w=>(w.start+w.end)/2>=from);
  const at=first===-1?out.length:first;
  let n=0;
  while(out[at+n]&&(out[at+n].start+out[at+n].end)/2<=to)n++;
  const original=out.slice(at,at+n);
  if(original.some(w=>/[a-z]/i.test(w.text)) && (score<.5||original.some(w=>candidates.some(c=>c.text.toLowerCase()===w.text.toLowerCase()))))continue;
  if(n>candidates.length*2+1)continue;
  if(score<.16&&candidates.length<2)continue;
  const terms=candidates.map(w=>({...w,text:w.text.replace(/[.!?,]+$/,'')||w.text,dual:true}));
  const suffix=original.at(-1)?.text.match(/[.،؟!?]+$/)?.[0];
  if(suffix)terms.at(-1).text+=suffix;
  out.splice(at,n,...terms)
 }
 return out
}
function dualReady(){return dualMode()&&english&&lid}
async function blend(primary,x,scoring,second){
 try{
  progress('بازبینی عبارت‌های انگلیسی…');
  const scores=await scoring;if(!scores)throw Error('language');
  const spans=spansOf(x,scores);
  const other=second?await second:await selective(x,spans);
  if(!other)throw Error('decoder');
  const result=fuse(primary,other,spans);
  return result
 }catch(e){
  if(canceled)throw e;
  console.warn(e);dropDual();profile=null;updateBadge();notify('بازبینی انگلیسی ممکن نشد. متن پایه حفظ شد.');return primary
 }
}
function keepBase(rows){
 if(task?.baseRows&&rows.some(r=>r.words?.some(w=>w.dual)))doc.baseRows=task.baseRows;
}
function review(){
 if(!doc.baseRows)return;
 const rows=doc.baseRows;
 show('بازبینی دوزبانه','<p>کلمه‌های رنگی را مدل انگلیسی پیشنهاد داده است. زمان‌بندی و متن را پیش از خروجی بررسی کنید.</p><b>نتیجهٔ کنونی</b><div class="compare">'+doc.rows.map(r=>wordsHTML(r)).join(' ')+'</div><b>خروجی اولیهٔ مدل فارسی</b><div class="compare">'+esc(rows.map(r=>r.text).join(' '))+'</div><button id="originalFa">استفاده از متن اولیه</button><button class="primary" id="keepMix">ادامهٔ ویرایش</button>');
 on('originalFa',()=>{snapshot();doc.rows=structuredClone(rows);modal.close();render();save();notify('متن اولیه بازیابی شد. با واگرد می‌توانید برگردید.')});
 on('keepMix',()=>modal.close())
}
function liveEnglish(){
 const channel=english;
 let complete=[],part='';
 channel.preview=ev=>{
  for(const e of ev){
   if(e.type==='replace')complete=[];
   if(e.type==='commit'||e.type==='replace'){complete.push(...e.words);part=''}
   if(e.type==='partial')part=[...e.open,...e.tail].map(w=>w.text).join(' ')
  }
  $('enPreview').textContent=[...complete.slice(-9).map(w=>w.text),part].join(' ').trim()
 };
 channel.send({type:'start',file:'en-ru-uk',lang:'en',beam:4,context:''});
 return {push(x){const y=x.slice();channel.send({type:'audio',x:y},[y.buffer])},
  async finish(){await channel.request('stopped',{type:'stop'});channel.preview=null;return complete}}
}
