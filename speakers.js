// Approximate, local grouping by pitch and spectral shape, with a user-specified group count.
onmessage=({data:{x,rows,k}})=>{
 const N=400,bins=Array.from({length:22},(_,i)=>2*Math.cos(2*Math.PI*(100*Math.pow(1.21,i))/16000));
 const win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
 const tmp=new Float32Array(N);
 function feature({start,end}){
  const pitch=[],frames=[];
  const from=Math.max(0,Math.floor(start*16000)),to=Math.min(x.length,Math.ceil(end*16000));
  for(let j=from;j+N<=to;j+=Math.max(800,Math.floor((to-from)/55))){
   let energy=0;
   for(let n=0;n<N;n++){tmp[n]=x[j+n]*win[n];energy+=tmp[n]**2}
   if(energy<.003)continue;
   let best=.38,period=0;
   for(let lag=48;lag<=238;lag+=2){
    let a=0,b=0,d=0;
    for(let n=0;n<160;n+=2){const u=x[j+n],v=x[j+n+lag];a+=u*v;b+=u*u;d+=v*v}
    const corr=a/Math.sqrt(b*d+1e-12)-lag*.00038;
    if(corr>best){best=corr;period=lag}
   }
   if(period)pitch.push(Math.log(16000/period));
   const logs=bins.map(c=>{let a=0,b=0;for(const z of tmp){const v=z+c*a-b;b=a;a=v}return Math.log(1e-7+a*a+b*b-c*a*b)});
   frames.push(Array.from({length:10},(_,n)=>logs.reduce((s,v,i)=>s+v*Math.cos(Math.PI*(i+.5)*(n+1)/logs.length),0)/logs.length))
  }
  pitch.sort((a,b)=>a-b);
  return [pitch[Math.floor(pitch.length/2)]??null,...Array.from({length:10},(_,i)=>frames.length?frames.reduce((s,f)=>s+f[i],0)/frames.length:null)]
 }
 const raw=rows.map(feature);
 const norm=raw[0].map((_,i)=>{
  const a=raw.map(r=>r[i]).filter(x=>x!==null),m=a.reduce((s,v)=>s+v,0)/(a.length||1);
  return [m,Math.max(.05,Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length||1)))]
 });
 const data=raw.map(f=>f.map((v,i)=>v===null?0:(v-norm[i][0])/norm[i][1]*(i?1:2.6)));
 const dist=(a,b)=>a.reduce((s,v,i)=>s+(v-b[i])**2,0);
 let centers=[data[0]],groups=[];
 while(centers.length<k){
  const scores=data.map(f=>Math.min(...centers.map(c=>dist(f,c))));
  centers.push(data[scores.indexOf(Math.max(...scores))])
 }
 for(let n=0;n<12;n++){
  groups=data.map(f=>{const scores=centers.map(c=>dist(f,c));return scores.indexOf(Math.min(...scores))});
  centers=centers.map((c,i)=>{const a=data.filter((_,j)=>groups[j]===i);return a.length?c.map((_,j)=>a.reduce((s,v)=>s+v[j],0)/a.length):c})
 }
 postMessage(groups)
}
