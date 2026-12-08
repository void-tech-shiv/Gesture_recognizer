import { FilesetResolver,GestureRecognizer,ObjectDetector } from '@mediapipe/tasks-vision';
let recognizer=null,detector=null,mode='IMAGE',active=null;
function close(){recognizer?.close();detector?.close();recognizer=detector=null;}
async function init(p){
 close();
 const vision=await FilesetResolver.forVisionTasks(p.wasm);
 const choices=p.delegate==='GPU'?['GPU','CPU']:['CPU'];
 let error;
 for(const delegate of choices){
  try{
   const baseOptions={delegate,...(p.custom?{modelAssetBuffer:new Uint8Array(p.custom)}:{modelAssetPath:p.gestureModel})};
   recognizer=await GestureRecognizer.createFromOptions(vision,{baseOptions,runningMode:'IMAGE',numHands:p.hands,minHandDetectionConfidence:p.detection,minHandPresenceConfidence:p.presence,minTrackingConfidence:p.tracking});
   if(p.objects)detector=await ObjectDetector.createFromOptions(vision,{baseOptions:{delegate,modelAssetPath:p.objectModel},runningMode:'IMAGE',scoreThreshold:.5,maxResults:20});
   mode='IMAGE';active=delegate;return {delegate,fallback:delegate!==p.delegate};
  }catch(e){error=e;close();}
 }
 throw error||new Error('Model initialization failed');
}
async function detect(p){
 const bitmap=p.bitmap;
 try{
  if(!recognizer)throw new Error('Engine not initialized');
  if(mode!==p.mode){await recognizer.setOptions({runningMode:p.mode});if(detector)await detector.setOptions({runningMode:p.mode});mode=p.mode;}
  const t=performance.now();
  const gestures=mode==='VIDEO'?recognizer.recognizeForVideo(bitmap,p.timestamp):recognizer.recognize(bitmap);
  const gestureMs=performance.now()-t;
  const objects=detector?(mode==='VIDEO'?detector.detectForVideo(bitmap,p.timestamp):detector.detect(bitmap)):null;
  return {gestures,objects,gestureMs,inferenceMs:performance.now()-t,delegate:active,width:bitmap.width,height:bitmap.height};
 }finally{bitmap.close();}
}
let queue=Promise.resolve();
self.onmessage=({data})=>{queue=queue.then(async()=>{
 try{const result=data.action==='init'?await init(data.payload):await detect(data.payload);self.postMessage({id:data.id,result});}
 catch(e){self.postMessage({id:data.id,error:e?.message||String(e)});}
});};
