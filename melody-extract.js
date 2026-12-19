(() => {
 const RATE=11025,N=2048,HOP=256;
 function fft(re,im){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){
   let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
   if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}
  }
  for(let size=2;size<=n;size<<=1){
   const angle=-2*Math.PI/size,wr0=Math.cos(angle),wi0=Math.sin(angle);
   for(let i=0;i<n;i+=size){
    let wr=1,wi=0;
    for(let j=0;j<size/2;j++){
     const a=i+j,b=a+size/2,tr=wr*re[b]-wi*im[b],ti=wr*im[b]+wi*re[b];
     re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;
     const next=wr*wr0-wi*wi0;wi=wr*wi0+wi*wr0;wr=next;
    }
   }
  }
 }
 const yieldFrame=()=>new Promise(r=>setTimeout(r,0));
 // Spectral harmonic salience estimates one dominant pitch per frame.
 // Mixed recordings can contain competing instruments and harmonics.
 window.pixelToneExtract=async function(buffer,start,end,progress=()=>{},cancel=()=>false){
  const length=end-start, count=Math.ceil(length*RATE), mono=new Float32Array(count);
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  const ratio=buffer.sampleRate/RATE,offset=start*buffer.sampleRate;
  for(let i=0;i<count;i++){
   const a=Math.floor(offset+i*ratio),b=Math.min(buffer.length,Math.max(a+1,Math.floor(offset+(i+1)*ratio)));
   let sum=0,n=0;
   for(const ch of channels)for(let j=a;j<b&&j<ch.length;j++){sum+=ch[j];n++}
   mono[i]=n?sum/n:0;
  }
  const windowing=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
  const re=new Float64Array(N),im=new Float64Array(N),mag=new Float64Array(N/2),white=new Float64Array(N/2);
  const frames=[],weights=[1,.65,.45,.30,.20,.14];
  const frameCount=Math.max(1,Math.ceil(count/HOP));
  for(let f=0;f<frameCount;f++){
   if(f%12===0){if(cancel())throw Error('Cancelled');progress(f/frameCount);await yieldFrame()}
   let energy=0;
   for(let i=0;i<N;i++){const v=mono[f*HOP+i-N/2]||0;energy+=v*v;re[i]=v*windowing[i];im[i]=0}
   fft(re,im);
   for(let i=0;i<mag.length;i++)mag[i]=Math.hypot(re[i],im[i]);
   // Local spectral whitening reduces the influence of broad timbral differences.
   const prefix=new Float64Array(mag.length+1);
   for(let i=0;i<mag.length;i++)prefix[i+1]=prefix[i]+mag[i];
   for(let i=1;i<mag.length;i++){
    const lo=Math.max(1,i-10),hi=Math.min(mag.length,i+11),mean=(prefix[hi]-prefix[lo])/(hi-lo);
    white[i]=Math.max(0,mag[i]-.8*mean);
   }
   function peak(bin){
    const k=Math.round(bin);if(k<2||k>=white.length-1)return 0;
    return Math.max(white[k-1],white[k],white[k+1]);
   }
   let best=0,note=null;
   for(let midi=48;midi<=96;midi++){
    const bin=440*Math.pow(2,(midi-69)/12)*N/RATE, fundamental=peak(bin);
    let score=0;
    for(let h=1;h<=weights.length;h++)score+=weights[h-1]*peak(bin*h);
    // Require evidence at the fundamental to avoid selecting subharmonics.
    score*=Math.min(1,fundamental/(score*.18+1e-9));
    if(score>best){best=score;note=midi}
   }
   frames.push({note,energy:Math.sqrt(energy/N),score:best});
  }
  const maxEnergy=frames.reduce((m,f)=>Math.max(m,f.energy),0);
  const maxScore=frames.reduce((m,f)=>Math.max(m,f.score),0);
  const raw=frames.map(f=>f.energy>maxEnergy*.045&&f.score>maxScore*.035?f.note:null);
  // A five-frame majority filter suppresses isolated pitch errors.
  const stable=raw.map((n,i)=>{
   const votes=new Map();
   for(let j=Math.max(0,i-2);j<=Math.min(raw.length-1,i+2);j++)votes.set(raw[j],(votes.get(raw[j])||0)+1);
   let best=n,score=votes.get(n)||0;
   for(const [k,v] of votes)if(v>score){best=k;score=v}
   return best;
  });
  const events=[];
  for(let i=0;i<stable.length;){
   let j=i+1;while(j<stable.length&&stable[j]===stable[i])j++;
   let midi=stable[i],a=i*HOP/RATE,b=Math.min(length,j*HOP/RATE);
   if(midi!==null&&b-a>=.09){
    while(midi<60)midi+=12;while(midi>84)midi-=12;
    const prev=events[events.length-1];
    if(prev&&prev.note===midi&&a-prev.end<.09)prev.end=b;
    else events.push({note:midi,start:a,end:b});
   }
   i=j;
  }
  progress(1);return events;
 };
})();
