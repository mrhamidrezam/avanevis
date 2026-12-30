const icons={
help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.1',
git:'M9 22v-4c-4 1-4-2-6-2m12 6v-4q0-1-1-2c7-1 8-7 5-10l-.2-4-4 2q-3-1-6 0L5 2v4c-3 3-2 9 5 10l-1 2',
wave:'M2 10v4m5-9v14m5-17v20m5-15v10m5-7v4',
doc:'M14 2H6q-2 0-2 2v16q0 2 2 2h12q2 0 2-2V8l-6-6v6h6M8 12h8M8 16h6',
up:'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',
down:'M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5',
copy:'M8 8h13v13H8zM16 5V3H3v13h2',
trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 5v6m4-6v6',
lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3'
};
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i.dataset.i]+'"/></svg>');
const readText=()=>$('out').querySelector('.empty')?'':$('out').innerText.trim();
function syncText(){
 const t=readText();
 $('count').textContent=(t?t.split(/\s+/).length:0).toLocaleString('fa')+' واژه';
 $('txt').disabled=$('copy').disabled=!t;
 $('clear').disabled=!t&&!$('player').src||!!recording||$('file').disabled;
}
new MutationObserver(syncText).observe($('out'),{subtree:true,childList:true});
new MutationObserver(()=>{$('filebtn').disabled=$('file').disabled;syncText()}).observe($('file'),{attributes:true});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(readText());setMessage('متن کپی شد')}catch{setMessage('برای کپی، متن را انتخاب کنید.')}};
$('txt').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',readText()],{type:'text/plain;charset=utf-8'}));a.download='Avanevis.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
function clock(s){$('timer').textContent=[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')}
let level=0,started=0;
const cv=$('wave'),g=cv.getContext('2d');
function draw(t=0){
 const w=cv.width=1000,h=cv.height=280;
 const grad=g.createLinearGradient(0,0,w,0);
 ['#479dab22','#46c2ef','#78ffcc','#46f4d7','#649aff33'].forEach((c,i)=>grad.addColorStop(i/4,c));
 g.strokeStyle=grad;
 for(let j=0;j<38;j++){
  g.beginPath();g.globalAlpha=j===0?.96:.29;g.lineWidth=j===0?2.8:1.15;
  for(let x=0;x<=w;x+=3){
   const u=x/w,k=j/37,v=Math.sin(Math.PI*u),a=recording?Math.min(1.17,.2+level*4):.88;
   const y=140+a*v*(85*Math.sin(u*13+k*2.6+t)*Math.cos(u*6-k*1.7)+33*Math.sin(u*24+k*4-t));
   g.lineTo(x,y)
  }g.stroke()
 }
 if(recording){clock((performance.now()-started)/1000);level*=.91;setTimeout(()=>draw(t+.13),45)}
}
draw();
$('player').addEventListener('timeupdate',()=>{if(!recording)clock($('player').currentTime)});
$('player').addEventListener('loadedmetadata',()=>{if(!recording&&Number.isFinite($('player').duration))clock($('player').duration)});
$('clear').onclick=()=>{
 if(!confirm('متن و صدای این صفحه پاک شود؟'))return;
 const p=$('player');p.pause();URL.revokeObjectURL(p.src);p.removeAttribute('src');p.load();p.style.display='none';recAudio=[];$('save').hidden=true;clearText();clock(0);setMessage('آماده برای شروع')
};
syncText();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(console.warn);
boot().catch(()=>setMessage('بارگذاری ناموفق بود. اتصال را بررسی و صفحه را تازه کنید.'));

