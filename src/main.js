import './style.css';
import { handBox,gestureLabel } from './logic.js';
const $=id=>document.getElementById(id);
const video=$('video'),photo=$('photo'),canvas=$('overlay'),ctx=canvas.getContext('2d');
const worker=new Worker(new URL('./engine.worker.js',import.meta.url),{type:'module'});
let seq=0,requests=new Map(),ready=false,busy=false,stream=null,session=0,latest=null,photoUrl=null,mode=null,lastVideo=-1,lastStamp=0,frames=[],history=[],threshold=.5,activeDelegate=null;
const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
worker.onmessage=({data})=>{const p=requests.get(data.id);if(!p)return;requests.delete(data.id);clearTimeout(p.timer);data.error?p.reject(new Error(data.error)):p.resolve(data.result);};
worker.onerror=e=>{for(const p of requests.values()){clearTimeout(p.timer);p.reject(new Error(e.message||'Worker failed'));}requests.clear();ready=false;controls();};
function rpc(action,payload,transfer=[]){return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{requests.delete(id);reject(new Error('Engine request timed out; reload the page.'));},120000);requests.set(id,{resolve,reject,timer});try{worker.postMessage({id,action,payload},transfer);}catch(e){clearTimeout(timer);requests.delete(id);reject(e);}});}
const asset=path=>new URL(import.meta.env.BASE_URL+path,document.baseURI).href;
function controls(){ $('camera').disabled=busy||!ready;$('image').disabled=busy||!ready;$('apply').disabled=busy;$('export').disabled=!latest; }
function error(e){$('error').textContent=e?.message||String(e);}
function status(s){$('status').textContent=s;}
function clear(){latest=null;ctx.clearRect(0,0,canvas.width,canvas.height);$('results').textContent='No results';$('count').textContent='—';$('fps').textContent='—';$('latency').textContent='—';frames=[];history=[];plot();controls();}
function stop(){session++;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;video.hidden=true;$('camera').textContent='Enable webcam';lastVideo=-1;mode=null;clear();$('placeholder').hidden=false;}
function settings(){return {delegate:$('delegate').value,hands:+$('hands').value,detection:+$('detection').value,presence:+$('presence').value,tracking:+$('tracking').value,objects:$('objects').checked,wasm:asset('wasm'),gestureModel:asset('models/gesture_recognizer.task'),objectModel:asset('models/efficientdet_lite0.tflite')};}
async function configure(){if(busy)return;busy=true;ready=false;controls();status('Loading models…');$('error').textContent='';const wasCamera=!!stream;session++;try{
 const p=settings();threshold=+$('confidence').value;const file=$('model').files[0];if(file)p.custom=await file.arrayBuffer();
 const result=await rpc('init',p);activeDelegate=result.delegate;$('active').textContent=result.delegate;ready=true;clear();status(result.fallback?'CPU fallback active':'Engine ready');
 }catch(e){error(e);activeDelegate=null;$('active').textContent='—';stop();status('Engine unavailable');}finally{busy=false;controls();}
 if(ready&&wasCamera&&stream){mode='VIDEO';lastVideo=-1;run(session);}
 else if(ready&&mode==='IMAGE'&&photo.complete&&photo.naturalWidth){await imageDetect();}
}
function textBox(label,score){const el=document.createElement('div');el.className='result';const title=document.createElement('strong');title.textContent=label;el.append(title);if(Number.isFinite(score)){const p=document.createElement('progress');p.max=1;p.value=score;const s=document.createElement('span');s.textContent=' '+(score*100).toFixed(1)+'%';el.append(document.createElement('br'),p,s);}return el;}
function draw(){if(!latest)return;const r=latest;canvas.width=r.width;canvas.height=r.height;ctx.clearRect(0,0,r.width,r.height);ctx.lineWidth=Math.max(2,r.width/350);ctx.font=Math.max(12,r.width/45)+'px system-ui';
 const g=r.gestures;const results=$('results');results.replaceChildren();
 function box(b,label,color){if(!b||!$('boxes').checked)return;ctx.strokeStyle=color;ctx.strokeRect(b.x,b.y,b.width,b.height);const tw=ctx.measureText(label).width+10;const y=Math.max(0,b.y-22);ctx.fillStyle='#091724';ctx.fillRect(b.x,y,tw,22);ctx.fillStyle=color;ctx.fillText(label,b.x+5,y+16);}
 (g.landmarks||[]).forEach((points,i)=>{const top=g.gestures?.[i]?.[0];const side=g.handedness?.[i]?.[0]?.categoryName||'Hand '+(i+1);const label=gestureLabel(g.gestures?.[i],threshold);const color=i%2?'#ffbe6b':'#64f3cc';
 if($('skeleton').checked){ctx.strokeStyle=color;for(const [a,b] of edges){if(!points[a]||!points[b])continue;ctx.beginPath();ctx.moveTo(points[a].x*r.width,points[a].y*r.height);ctx.lineTo(points[b].x*r.width,points[b].y*r.height);ctx.stroke();}ctx.fillStyle='#f5f8ff';for(const p of points){ctx.beginPath();ctx.arc(p.x*r.width,p.y*r.height,Math.max(2,r.width/250),0,Math.PI*2);ctx.fill();}}
 box(handBox(points,r.width,r.height),side+' · '+label,color);const el=textBox(side+' · '+label,top?.score);const detail=document.createElement('div');detail.textContent=points.length+' landmarks | raw: '+(top?.categoryName||'None');el.append(detail);results.append(el);});
 for(const d of r.objects?.detections||[]){const c=d.categories?.[0];if(!c)continue;const b=d.boundingBox;box({x:b.originX,y:b.originY,width:b.width,height:b.height},c.categoryName,'#79baff');results.append(textBox('Object · '+c.categoryName,c.score));}
 const hands=g.landmarks?.length||0,objects=r.objects?.detections?.length||0;$('count').textContent=hands+' / '+objects;if(!hands&&!objects)results.textContent='No hands or objects detected';controls();
}
function plot(){const c=$('chart'),x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);if(!history.length)return;const max=Math.max(20,...history)*1.15;x.strokeStyle='#65dfce';x.lineWidth=2;x.beginPath();history.forEach((v,i)=>{const px=i*c.width/Math.max(1,history.length-1),py=c.height-5-v/max*(c.height-10);i?x.lineTo(px,py):x.moveTo(px,py);});x.stroke();x.fillStyle='#a1b6cb';x.font='12px system-ui';x.fillText(max.toFixed(0)+' ms',8,14);}
async function process(source,current,kind){const bitmap=await createImageBitmap(source);if(current!==session){bitmap.close();return;}const timestamp=Math.max(performance.now(),lastStamp+1);lastStamp=timestamp;const result=await rpc('detect',{bitmap,mode:kind,timestamp},[bitmap]);if(current!==session)return;latest={...result,timestamp:new Date().toISOString()};history.push(result.inferenceMs);if(history.length>100)history.shift();const now=performance.now();frames.push(now);frames=frames.filter(t=>now-t<1000);$('fps').textContent=kind==='VIDEO'?String(frames.length):'—';$('latency').textContent=result.inferenceMs.toFixed(1)+' ms';draw();plot();}
async function run(current){if(current!==session||!stream||!ready||busy)return;try{if(video.readyState>=2&&video.currentTime!==lastVideo){lastVideo=video.currentTime;await process(video,current,'VIDEO');}}catch(e){if(current===session){stop();error(e);status('Detection failed — try CPU mode');}return;}if(current===session)requestAnimationFrame(()=>run(current));}
$('camera').onclick=async()=>{if(stream){stop();return;}if(busy||!ready)return;busy=true;controls();$('error').textContent='';try{stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false});photo.hidden=true;video.hidden=false;video.srcObject=stream;await video.play();mode='VIDEO';$('placeholder').hidden=true;$('camera').textContent='Disable webcam';clear();}catch(e){stop();error(e);}finally{busy=false;controls();}if(stream)run(++session);};
async function imageDetect(){const current=++session;try{await process(photo,current,'IMAGE');}catch(e){if(current===session)error(e);}}
$('image').onchange=async e=>{const f=e.target.files[0];if(!f||busy)return;stop();if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=URL.createObjectURL(f);photo.src=photoUrl;try{await photo.decode();photo.hidden=false;$('placeholder').hidden=true;mode='IMAGE';await imageDetect();}catch(err){photo.hidden=true;error(err);}finally{e.target.value='';}};
$('apply').onclick=configure;
for(const id of ['hands','detection','presence','tracking','confidence'])$(id).oninput=()=>{$(id+'Val').value=$(id).value;};
$('confidence').oninput=()=>{$('confidenceVal').value=$('confidence').value;threshold=+$('confidence').value;draw();};
for(const id of ['skeleton','boxes'])$(id).onchange=draw;
$('export').onclick=()=>{if(!latest)return;const blob=new Blob([JSON.stringify(latest,null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download='visionport-detection.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
async function gpu(){try{const r=await fetch('/api/gpu',{cache:'no-store',signal:AbortSignal.timeout(3500)});if(!r.ok)throw new Error();const d=await r.json();if(!d.available||!d.gpus?.length)throw new Error();$('gpu').replaceChildren();for(const g of d.gpus){const div=document.createElement('div');div.className='result';const fmt=(v,s)=>v==null?'N/A':v+s;div.textContent=g.name+' | Load '+fmt(g.load,'%')+' | VRAM '+fmt(g.used,' MiB')+' / '+fmt(g.total,' MiB')+' | Temp '+fmt(g.temp,' °C');$('gpu').append(div);}}catch{$('gpu').textContent='Unavailable — run locally with NVIDIA drivers and nvidia-smi.';}finally{setTimeout(gpu,2000);}}
window.addEventListener('pagehide',()=>{if(stream)stream.getTracks().forEach(t=>t.stop());worker.terminate();if(photoUrl)URL.revokeObjectURL(photoUrl);});
configure();gpu();
