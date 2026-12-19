(() => {
 const el=id=>document.getElementById(id);
 const canvas=el('wave'),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 let buffer=null,start=0,end=0,peaks=[],zoom=1,viewStart=0,drag=null;
 let source=null,gain=null,audioCtx=null,loadId=0,revision=0,events=[],converting=false,playId=0;
 const status=s=>el('audio-status').textContent=s;
 const message=s=>el('convert-status').textContent=s;
 const duration=()=>buffer?buffer.duration:0;
 const minimum=()=>Math.min(.25,duration());
 const span=()=>duration()/zoom;
 const getCtx=()=>audioCtx=audioCtx||new AudioContext();
 function stop(){
  ++playId;
  if(source){try{source.stop()}catch{}source.disconnect();source=null}
  if(gain){gain.disconnect();gain=null}
  el('audio-stop').disabled=true;
 }
 function invalidate(){
  ++revision;events=[];converting=false;stop();
  el('detected-notes').replaceChildren();
  message(buffer?'Select a clip, then convert its melody.':'Import audio and select a clip first.');
 }
 function setMode(mode){
  stop();window.pixelToneStopNotes?.();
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
  ['clip-start','clip-end','convert','zoom-in','zoom-out','zoom-selection','wave-pan'].forEach(id=>el(id).disabled=!buffer);
  el('convert').disabled=!buffer||converting;
  ['audio-preview','clip-wav','clip-mp3'].forEach(id=>el(id).disabled=!events.length);
  updateZoom();draw();
 }
 function setStart(v){
  if(!buffer)return;
  start=clamp(v,0,duration()-minimum());
  end=clamp(end,start+minimum(),Math.min(duration(),start+30));
  invalidate();update();
 }
 function setEnd(v){
  if(!buffer)return;
  end=clamp(v,minimum(),duration());
  start=clamp(start,Math.max(0,end-30),end-minimum());
  invalidate();update();
 }
 function buildPeaks(){
  const count=Math.min(65536,buffer.length);
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  peaks=new Float32Array(count);
  for(let i=0;i<count;i++){
   const lo=Math.floor(i*buffer.length/count),hi=Math.floor((i+1)*buffer.length/count);
   let p=0;for(const ch of channels)for(let j=lo;j<hi;j++)p=Math.max(p,Math.abs(ch[j]));
   peaks[i]=p;
  }
 }
 function updateZoom(){
  viewStart=clamp(viewStart,0,Math.max(0,duration()-span()));
  el('zoom-value').textContent=Number(zoom.toFixed(1))+'×';
  el('wave-pan').max=Math.max(.01,duration()-span());el('wave-pan').value=viewStart;
  el('wave-pan').disabled=!buffer||zoom===1;
  el('wave-window').textContent=viewStart.toFixed(2)+'–'+(viewStart+span()).toFixed(2)+' s';
  el('zoom-out').disabled=!buffer||zoom<=1;
  el('zoom-in').disabled=!buffer||zoom>=128;
 }
 function changeZoom(z,center){
  if(!buffer)return;
  zoom=clamp(z,1,128);viewStart=center-span()/2;updateZoom();draw();
 }
 el('zoom-in').onclick=()=>changeZoom(zoom*2,viewStart+span()/2);
 el('zoom-out').onclick=()=>changeZoom(zoom/2,viewStart+span()/2);
 el('zoom-selection').onclick=()=>changeZoom(duration()/(end-start),(start+end)/2);
 el('wave-pan').oninput=e=>{viewStart=+e.target.value;updateZoom();draw()};
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const dpr=window.devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const c=canvas.getContext('2d');c.scale(dpr,dpr);
  c.fillStyle='#bbce83';c.fillRect(0,0,w,h);
  c.strokeStyle='#91a761';c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
  if(!buffer){c.fillStyle='#41542c';c.font='14px system-ui';c.textAlign='center';c.fillText('Import audio to see the waveform',w/2,h/2-10);return}
  c.fillStyle='#536b34';
  const d=duration(),s=span(),count=peaks.length;
  for(let x=0;x<w;x+=2){
   let lo=clamp(Math.floor((viewStart+x/w*s)/d*count),0,count-1);
   let hi=clamp(Math.ceil((viewStart+(x+2)/w*s)/d*count),lo+1,count),p=0;
   for(let j=lo;j<hi;j++)p=Math.max(p,peaks[j]);
   let a=Math.max(1,p*(h-24)/2);c.fillRect(x,h/2-a,1.5,a*2);
  }
  const a=(start-viewStart)/s*w,b=(end-viewStart)/s*w;
  c.fillStyle='rgba(35,55,25,.29)';c.fillRect(0,0,clamp(a,0,w),h);c.fillRect(clamp(b,0,w),0,w-clamp(b,0,w),h);
  c.fillStyle='rgba(230,246,173,.28)';c.fillRect(clamp(a,0,w),0,clamp(b,0,w)-clamp(a,0,w),h);
  c.fillStyle='#304820';
  [a,b].filter(x=>x>=0&&x<=w).forEach(x=>{c.fillRect(x-1,0,2,h);c.fillRect(x-4,0,8,19)});
 }
 function pointerTime(e){
  const r=canvas.getBoundingClientRect();return viewStart+clamp((e.clientX-r.left)/r.width,0,1)*span();
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!buffer)return;stop();const t=pointerTime(e);
  drag=Math.abs(t-start)<=Math.abs(t-end)?'start':'end';canvas.setPointerCapture(e.pointerId);
  if(drag==='start')setStart(t);else setEnd(t);
 });
 canvas.addEventListener('pointermove',e=>{if(drag==='start')setStart(pointerTime(e));else if(drag==='end')setEnd(pointerTime(e))});
 ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>canvas.addEventListener(ev,()=>drag=null));
 el('clip-start').oninput=e=>setStart(+e.target.value);
 el('clip-end').oninput=e=>setEnd(+e.target.value);
 ['fade-in','fade-out'].forEach(id=>el(id).oninput=()=>{stop();update()});
 el('audio-file').onchange=async()=>{
  const f=el('audio-file').files[0];if(!f)return;
  const id=++loadId;buffer=null;start=end=0;peaks=[];zoom=1;viewStart=0;invalidate();update();status('Decoding audio…');
  try{
   const decoded=await getCtx().decodeAudioData(await f.arrayBuffer());if(id!==loadId)return;
   if(!decoded.duration)throw Error('Empty audio');
   buffer=decoded;end=Math.min(20,buffer.duration);
   el('audio-name').value=f.name.replace(/\.[^.]+$/,'').slice(0,60)||'Audio ringtone';
   buildPeaks();invalidate();update();status('Loaded '+f.name+' · '+duration().toFixed(2)+' s');
  }catch(e){if(id===loadId)status('Could not decode this file. Try an MP3 or WAV file.')}
 };
 function showNotes(){
  const box=el('detected-notes');box.replaceChildren();
  events.forEach((ev,i)=>{
   const item=document.createElement('label');item.className='detected-note';
   const time=document.createElement('span');time.textContent=(i+1)+' · '+ev.start.toFixed(2)+' s';
   const select=document.createElement('select');select.setAttribute('aria-label','Pitch for note '+(i+1));
   for(let n=60;n<=84;n++){const opt=document.createElement('option');opt.value=n;opt.textContent=label(n);select.append(opt)}
   select.value=ev.note;select.onchange=()=>{stop();ev.note=+select.value};
   item.append(time,select);box.append(item);
  });
 }
 el('convert').onclick=async()=>{
  if(!buffer)return;
  const rev=++revision;stop();events=[];converting=true;el('detected-notes').replaceChildren();update();
  message('Analyzing melody…');
  try{
   const found=await pixelToneExtract(buffer,start,end,p=>{if(rev===revision)message('Analyzing melody… '+Math.round(p*100)+'%')},()=>rev!==revision);
   if(rev!==revision)return;
   events=found;showNotes();
   message(events.length?'Detected '+events.length+' notes. Adjust pitches if needed, then preview.':'No clear melody detected. Try a different clip.');
  }catch(e){if(rev===revision)message('Conversion failed: '+e.message)}
  finally{if(rev===revision){converting=false;update()}}
 };
 function envelope(param,t,len){
  let fi=+el('fade-in').value,fo=+el('fade-out').value;
  if(fi+fo>len){const scale=len/(fi+fo);fi*=scale;fo*=scale}
  param.setValueAtTime(fi?0:1,t);
  if(fi)param.linearRampToValueAtTime(1,t+fi);
  if(fo){param.setValueAtTime(1,t+len-fo);param.linearRampToValueAtTime(0,t+len)}
 }
 async function renderClassic(){
  const len=end-start,rate=44100,off=new OfflineAudioContext(1,Math.max(1,Math.ceil(len*rate)),rate);
  const master=off.createGain();master.connect(off.destination);envelope(master.gain,0,len);
  for(const ev of events){
   const d=ev.end-ev.start;if(d<.01)continue;
   const osc=off.createOscillator(),g=off.createGain(),t=ev.start,release=Math.min(.025,d*.25),offTime=t+d*.93;
   osc.type='square';osc.frequency.value=440*Math.pow(2,(ev.note-69)/12);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+Math.min(.006,d*.15));
   g.gain.setValueAtTime(.16,Math.max(t+Math.min(.006,d*.15),offTime-release));
   g.gain.linearRampToValueAtTime(0,offTime);
   osc.connect(g);g.connect(master);osc.start(t);osc.stop(offTime);
  }
  return await off.startRendering();
 }
 el('audio-preview').onclick=async()=>{
  if(!events.length)return;stop();const id=playId;
  try{
   const c=getCtx();await c.resume();const rendered=await renderClassic();
   if(id!==playId)return;
   const s=c.createBufferSource(),g=c.createGain();source=s;gain=g;s.buffer=rendered;s.connect(g);g.connect(c.destination);
   s.onended=()=>{if(source===s)stop()};s.start();el('audio-stop').disabled=false;status('Playing classic ringtone.');
  }catch(e){stop();status('Preview failed: '+e.message)}
 };
 el('audio-stop').onclick=()=>{stop();status('Preview stopped.')};
 async function exportClassic(format){
  if(!events.length)return;
  const name=el('audio-name').value;
  ['clip-wav','clip-mp3'].forEach(id=>el(id).disabled=true);status('Preparing '+format.toUpperCase()+'…');
  try{
   const b=await renderClassic();download(format==='wav'?wavBlob(b):mp3Blob(b),format,name);status(format.toUpperCase()+' exported.');
  }catch(e){status('Export failed: '+e.message)}
  finally{['clip-wav','clip-mp3'].forEach(id=>el(id).disabled=!events.length)}
 }
 el('clip-wav').onclick=()=>exportClassic('wav');el('clip-mp3').onclick=()=>exportClassic('mp3');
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
