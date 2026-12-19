(() => {
 const el=id=>document.getElementById(id);
 let buffer=null, start=0, end=0, peaks=[], source=null, gain=null, audioCtx=null, drag=null, loadId=0;
 const canvas=el('wave');
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 const status=s=>el('audio-status').textContent=s;
 const duration=()=>buffer?buffer.duration:0;
 const minimum=()=>Math.min(.25,duration());
 function stop(){
  if(source){try{source.stop()}catch{} source.disconnect();source=null}
  if(gain){gain.disconnect();gain=null}
  el('audio-stop').disabled=true;
 }
 function setMode(mode){
  stop(); window.pixelToneStopNotes?.();
  el('notes-view').hidden=mode!=='notes';el('audio-view').hidden=mode!=='audio';
  ['notes','audio'].forEach(m=>{el('tab-'+m).classList.toggle('active',m===mode);el('tab-'+m).setAttribute('aria-pressed',m===mode)});
  if(mode==='audio')requestAnimationFrame(draw);
 }
 el('tab-notes').onclick=()=>setMode('notes');
 el('tab-audio').onclick=()=>setMode('audio');
 function update(){
  const d=duration();
  el('clip-start').max=d||1;el('clip-end').max=d||1;
  el('clip-start').value=start;el('clip-end').value=end;
  el('start-value').textContent=start.toFixed(2)+' s';el('end-value').textContent=end.toFixed(2)+' s';
  el('clip-length').textContent='Clip length '+(end-start).toFixed(2)+' s';
  ['fade-in','fade-out'].forEach(id=>el(id+'-value').textContent=(+el(id).value).toFixed(1)+' s');
  ['clip-start','clip-end','audio-preview','clip-wav','clip-mp3'].forEach(id=>el(id).disabled=!buffer);
  draw();
 }
 function setStart(v){
  if(!buffer)return;
  start=clamp(v,0,duration()-minimum());
  end=clamp(end,start+minimum(),Math.min(duration(),start+30));update();
 }
 function setEnd(v){
  if(!buffer)return;
  end=clamp(v,minimum(),duration());
  start=clamp(start,Math.max(0,end-30),end-minimum());update();
 }
 function buildPeaks(){
  const count=1600, channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  peaks=Array.from({length:count},(_,i)=>{
   let lo=Math.floor(i*buffer.length/count), hi=Math.max(lo+1,Math.floor((i+1)*buffer.length/count)), peak=0;
   for(const ch of channels)for(let j=lo;j<hi;j++)peak=Math.max(peak,Math.abs(ch[j]||0));
   return peak;
  });
 }
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const dpr=window.devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const c=canvas.getContext('2d');c.scale(dpr,dpr);
  c.fillStyle='#bbce83';c.fillRect(0,0,w,h);
  c.strokeStyle='#91a761';c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
  if(!buffer){c.fillStyle='#41542c';c.font='14px system-ui';c.textAlign='center';c.fillText('Import audio to see the waveform',w/2,h/2-10);return}
  c.fillStyle='#536b34';
  for(let x=0;x<w;x+=2){
   let p=peaks[Math.min(peaks.length-1,Math.floor(x/w*peaks.length))]||0;
   let a=Math.max(1,p*(h-24)/2);c.fillRect(x,h/2-a,1.5,a*2);
  }
  const a=start/duration()*w,b=end/duration()*w;
  c.fillStyle='rgba(35,55,25,.29)';c.fillRect(0,0,a,h);c.fillRect(b,0,w-b,h);
  c.fillStyle='rgba(230,246,173,.28)';c.fillRect(a,0,b-a,h);
  c.fillStyle='#304820';
  [a,b].forEach(x=>{c.fillRect(x-1,0,2,h);c.fillRect(x-4,0,8,19)});
 }
 function pointerTime(e){
  const r=canvas.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)*duration();
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!buffer)return;stop();const t=pointerTime(e);
  drag=Math.abs(t-start)<=Math.abs(t-end)?'start':'end';
  canvas.setPointerCapture(e.pointerId);
  if(drag==='start')setStart(t);else setEnd(t);
 });
 canvas.addEventListener('pointermove',e=>{if(drag==='start')setStart(pointerTime(e));else if(drag==='end')setEnd(pointerTime(e))});
 ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>canvas.addEventListener(ev,()=>drag=null));
 el('clip-start').oninput=e=>{stop();setStart(+e.target.value)};
 el('clip-end').oninput=e=>{stop();setEnd(+e.target.value)};
 ['fade-in','fade-out'].forEach(id=>el(id).oninput=()=>{stop();update()});
 function getCtx(){audioCtx=audioCtx||new AudioContext();return audioCtx}
 el('audio-file').onchange=async()=>{
  const f=el('audio-file').files[0];if(!f)return;
  const id=++loadId;stop();buffer=null;start=end=0;peaks=[];update();status('Decoding audio…');
  try{
   const decoded=await getCtx().decodeAudioData(await f.arrayBuffer());
   if(id!==loadId)return;
   if(!decoded.duration)throw Error('Empty audio');
   buffer=decoded;end=Math.min(20,buffer.duration);
   el('audio-name').value=f.name.replace(/\.[^.]+$/,'').slice(0,60)||'Audio ringtone';
   buildPeaks();update();status('Loaded '+f.name+' · '+duration().toFixed(2)+' s');
  }catch(e){if(id===loadId)status('Could not decode this file. Try an MP3 or WAV file.')}
 };
 function envelope(param,t,len){
  let fi=+el('fade-in').value,fo=+el('fade-out').value;
  if(fi+fo>len){const scale=len/(fi+fo);fi*=scale;fo*=scale}
  param.setValueAtTime(fi?0:1,t);
  if(fi)param.linearRampToValueAtTime(1,t+fi);
  if(fo){param.setValueAtTime(1,t+len-fo);param.linearRampToValueAtTime(0,t+len)}
 }
 el('audio-preview').onclick=async()=>{
  if(!buffer)return;stop();
  try{
   const c=getCtx();await c.resume();if(!buffer)return;
   const s=c.createBufferSource(),g=c.createGain(),len=end-start,t=c.currentTime+.03;
   source=s;gain=g;s.buffer=buffer;s.connect(g);g.connect(c.destination);envelope(g.gain,t,len);
   s.onended=()=>{if(source===s)stop()};
   s.start(t,start,len);el('audio-stop').disabled=false;status('Playing selected clip.');
  }catch(e){stop();status('Preview failed: '+e.message)}
 };
 el('audio-stop').onclick=()=>{stop();status('Preview stopped.')};
 async function renderClip(){
  const len=end-start,rate=44100,off=new OfflineAudioContext(1,Math.max(1,Math.ceil(len*rate)),rate);
  const s=off.createBufferSource(),g=off.createGain();s.buffer=buffer;s.connect(g);g.connect(off.destination);
  envelope(g.gain,0,len);s.start(0,start,len);return await off.startRendering();
 }
 async function exportClip(format){
  if(!buffer)return;
  const name=el('audio-name').value;
  ['clip-wav','clip-mp3'].forEach(id=>el(id).disabled=true);
  status('Preparing '+format.toUpperCase()+'…');
  try{
   const b=await renderClip();
   download(format==='wav'?wavBlob(b):mp3Blob(b),format,name);
   status(format.toUpperCase()+' exported.');
  }catch(e){status('Export failed: '+e.message)}
  finally{['clip-wav','clip-mp3'].forEach(id=>el(id).disabled=!buffer)}
 }
 el('clip-wav').onclick=()=>exportClip('wav');el('clip-mp3').onclick=()=>exportClip('mp3');
 const link=el('song-link');
 try{link.value=localStorage.getItem('pixeltone-song-link')||''}catch{}
 link.onchange=()=>{
  let valid=true;
  if(link.value.trim()){
   try{const u=new URL(link.value);valid=u.protocol==='https:'&&['open.spotify.com','youtube.com','www.youtube.com','music.youtube.com','youtu.be'].includes(u.hostname)}catch{valid=false}
  }
  link.setCustomValidity(valid?'':'Enter a Spotify or YouTube HTTPS link.');
  if(!valid){link.reportValidity();return}
  try{localStorage.setItem('pixeltone-song-link',link.value.trim())}catch{}
 };
 new ResizeObserver(draw).observe(canvas);update();
})();
