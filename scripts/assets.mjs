import { mkdir, cp, access, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
await mkdir('public/models',{recursive:true});
await cp('node_modules/@mediapipe/tasks-vision/wasm','public/wasm',{recursive:true});
const models={
 'gesture_recognizer.task':'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
 'efficientdet_lite0.tflite':'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite'
};
for(const [name,url] of Object.entries(models)){
 const path=resolve('public/models',name);
 try{await access(path);continue;}catch{}
 console.log('Downloading '+name);
 const r=await fetch(url,{signal:AbortSignal.timeout(120000)});
 if(!r.ok)throw new Error(name+': HTTP '+r.status);
 const bytes=Buffer.from(await r.arrayBuffer());
 if(bytes.length<1000)throw new Error('Invalid model: '+name);
 await writeFile(path+'.tmp',bytes);await rename(path+'.tmp',path);
}
