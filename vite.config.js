import { defineConfig } from 'vite';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const exec=promisify(execFile);
let cached=null, until=0, pending=null;
async function telemetry(){
 if(Date.now()<until)return cached;
 if(!pending)pending=(async()=>{
  try{
   const {stdout}=await exec('nvidia-smi',['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu','--format=csv,noheader,nounits'],{timeout:2000,windowsHide:true});
   const num=v=>v!==''&&Number.isFinite(Number(v))?Number(v):null;
   cached={available:true,gpus:stdout.trim().split(/\r?\n/).filter(Boolean).map(line=>{
    const [name,load,used,total,temp]=line.split(',').map(s=>s.trim());
    return {name,load:num(load),used:num(used),total:num(total),temp:num(temp)};
   })};
  }catch{cached={available:false,gpus:[]};}
  until=Date.now()+1500;return cached;
 })().finally(()=>pending=null);
 return pending;
}
function install(server){
 server.middlewares.use('/api/gpu',async(req,res)=>{
  const addr=req.socket.remoteAddress;
  if(req.method!=='GET'||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(addr)){
   res.statusCode=403;res.end();return;
  }
  res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
  res.end(JSON.stringify(await telemetry()));
 });
}
export default defineConfig({base:'./',plugins:[{name:'local-nvidia-telemetry',configureServer:install,configurePreviewServer:install}]});
