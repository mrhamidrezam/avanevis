function fileName(s){return s.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,110)||'avanevis'}
function download(content,name,mime='text/plain;charset=utf-8'){
 const a=document.createElement('a');a.href=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type:mime}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),45000)
}
function timecode(t,vtt){
 const ms=Math.round(t*1000),pad=n=>String(n).padStart(2,'0');
 return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(pad).join(':')+(vtt?'.':',')+String(ms%1000).padStart(3,'0')
}
function subtitles(d,vtt){
 return (vtt?'WEBVTT\n\n':'')+d.rows.filter(r=>r.text.trim()).map((r,i)=>(i+1)+'\n'+timecode(r.start,vtt)+' --> '+timecode(r.end,vtt)+'\n'+(r.speaker?esc(r.speaker)+' — ':'')+(vtt?esc(r.text):r.text).trim().replace(/\n+/g,'\n')).join('\n\n')+'\n'
}
function wordFile(d){
 const parts={
 '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+[d.name,...text(d).split('\n')].map((s,i)=>'<w:p><w:pPr>'+(/[آ-ی]/.test(s)?'<w:bidi/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:cs="Arial"/>'+(i?'':'<w:b/><w:bCs/>')+'<w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr><w:t xml:space="preserve">'+esc(s.replace(/[\x00-\x08\x0b-\x1f]/g,''))+'</w:t></w:r></w:p>').join('')+'</w:body></w:document>'
 };
 return fflate.zipSync(Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,fflate.strToU8(v)])))
}
function zipTexts(ds){
 const items={};for(const [i,d] of ds.entries()){const name=(i+1)+'-'+fileName(d.name);items[name+'.txt']=fflate.strToU8(text(d));items[name+'.srt']=fflate.strToU8(subtitles(d,false))}
 download(fflate.zipSync(items),'Avanevis.zip','application/zip')
}
document.addEventListener('DOMContentLoaded',()=>{
 on('export',()=>{
  show('خروجی پروژه','<div class="grid">'+['TXT','DOCX','PDF','SRT','VTT','JSON','MD'].map(n=>'<button data-format="'+n+'">'+n+(n==='PDF'?' · چاپ':'')+'</button>').join('')+'</div><button id="original">دانلود فایل اصلی</button><button id="zipAll">همهٔ پروژه‌ها · ZIP</button><p>برای PDF گزینهٔ Save as PDF را در پنجرهٔ چاپ انتخاب کنید. پروژه‌ها شامل متن و زیرنویس هستند.</p>');
  all('[data-format]').forEach(b=>{b.disabled=!text().trim();b.onclick=()=>{
   const f=b.dataset.format.toLowerCase();modal.close();if(f==='pdf'){$('closeSearch').click();window.print();return}
   const content={txt:()=>text(),docx:()=>wordFile(doc),md:()=>'# '+doc.name+'\n\n'+text().replaceAll('\n','\n\n'),srt:()=>subtitles(doc,false),vtt:()=>subtitles(doc,true),json:()=>JSON.stringify(doc,null,2)};
   download(content[f](),fileName(doc.name)+'.'+f,f==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':undefined)
  }});
  $('original').disabled=!blob;on('original',()=>download(blob,fileName(blob.name||doc.name+'.wav')));
  $('zipAll').disabled=!docs.length;on('zipAll',()=>zipTexts(docs))
 });
 on('backup',()=>{
  show('پشتیبان‌گیری و بازیابی','<p>پشتیبان شامل متن، پوشه‌ها و زمان‌بندی است. فایل‌های صوتی و ویدیویی را جداگانه ذخیره کنید. بازیابی پروژه‌های تازه می‌سازد و موارد قبلی را نگه می‌دارد.</p><button id="back" class="primary">دانلود پشتیبان JSON</button><input type="file" id="restore" accept=".json" hidden><button id="read">بازیابی از فایل</button>');
  on('back',()=>download(JSON.stringify({avanevis:2,docs,folders:opt.folderList}),'Avanevis-backup.json','application/json'));
  on('read',()=>$('restore').click());
  $('restore').onchange=async e=>{
   try{
    const data=JSON.parse(await e.target.files[0].text());
    const list=(data.avanevis===2?data.docs:[data]).map(d=>{
     if(typeof d.name!=='string'||!Array.isArray(d.rows)||!Number.isFinite(d.duration)||d.duration<0)throw Error();
     return {...fresh(),name:d.name.slice(0,110),folder:typeof d.folder==='string'?d.folder:'',duration:d.duration,rows:d.rows.map(r=>{
      if(!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end<r.start||typeof r.text!=='string')throw Error();
      const v={text:r.text,start:r.start,end:r.end,speaker:typeof r.speaker==='string'?r.speaker:''};
      if(Array.isArray(r.words)&&r.words.every(w=>typeof w.text==='string'&&Number.isFinite(w.start)&&Number.isFinite(w.end)))v.words=r.words.map(w=>({start:w.start,end:w.end,text:w.text,join:!!w.join}));return v
     })}
    });
    const names=Array.isArray(data.folders)?data.folders.filter(v=>typeof v==='string'):[];
    opt.folderList=[...new Set([...opt.folderList,...names,...list.map(d=>d.folder).filter(Boolean)])];prefs();
    for(const d of list){await request('docs','put',d);docs.push(d)}
    historyList();modal.close();notify(fa(list.length)+' پروژه بازیابی شد')
   }catch{modal.close();notify('فایل معتبر نیست یا فضای کافی موجود نیست.')}
  }
 });
 on('burn',burnVideo)
});
async function burnVideo(){
 if(!player.videoWidth||!doc.rows.length)return notify('ویدیوی دارای متن را باز کنید.');
 if(!window.MediaRecorder||!player.captureStream||!HTMLCanvasElement.prototype.captureStream)return notify('این قابلیت به Chrome یا Edge دسکتاپ نیاز دارد.');
 if(!confirm('ویدیو از ابتدا در زمان واقعی ساخته می‌شود. تب را تا پایان باز و فعال نگه دارید.'))return;
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d'),scale=Math.min(1,1280/player.videoWidth),pos=player.currentTime,rate=player.playbackRate;
 canvas.width=Math.round(player.videoWidth*scale/2)*2;canvas.height=Math.round(player.videoHeight*scale/2)*2;
 let anim,rec,out,tracks,parts=[];
 lock(true);burning=true;state('ساخت ویدیوی زیرنویس‌دار…');
 const finish=()=>{if(rec?.state==='recording')rec.stop()};
 try{
  player.currentTime=0;player.playbackRate=1;
  await player.play();tracks=player.captureStream();
  out=canvas.captureStream(25);for(const t of tracks.getAudioTracks())out.addTrack(t);
  if(!out.getAudioTracks().length)throw Error('دسترسی به صدای ویدیو ممکن نیست.');
  rec=new MediaRecorder(out,{mimeType:'video/webm'});
  rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
  const done=new Promise((ok,no)=>{rec.onstop=ok;rec.onerror=no});
  player.addEventListener('ended',finish);rec.start(1000);
  function frame(){
   if(canceled||player.ended){finish();return}
   const w=canvas.width,h=canvas.height,t=player.currentTime;
   g.drawImage(player,0,0,w,h);
   const txt=capText(t);
   if(txt){
    const size=Math.max(12,opt.font*w/720);g.font='bold '+size+'px '+opt.fontStyle;g.textAlign='center';g.direction='rtl';
    const lines=[''];for(const word of txt.split(/\s+/)){if(g.measureText(lines.at(-1)+' '+word).width>w*.88&&lines.at(-1))lines.push(word);else lines[lines.length-1]+=' '+word}
    lines.forEach((line,i)=>{const y=h*.9-size*1.5*(lines.length-1-i),len=Math.min(w*.91,g.measureText(line).width+size);
     g.fillStyle='#100e1dbb';g.fillRect((w-len)/2,y-size,len,size*1.45);g.fillStyle=opt.color;g.fillText(line,w/2,y,w*.9)})
   }
   progress('ساخت ویدیو · '+fmt(t),t/player.duration);anim=requestAnimationFrame(frame)
  }
  frame();await done;
  if(!canceled&&parts.length)download(new Blob(parts,{type:'video/webm'}),fileName(doc.name)+'.webm')
 }catch(e){failure(e)}finally{
  cancelAnimationFrame(anim);player.removeEventListener('ended',finish);finish();
  for(const s of [tracks,out])s?.getTracks().forEach(t=>t.stop());
  player.pause();player.currentTime=pos;player.playbackRate=rate;burning=false;lock(false)
 }
}
