import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const config=JSON.parse(fs.readFileSync(new URL('../work/integration.json',import.meta.url),'utf8'));
const pausePath=new URL('../work/write-pause.json',import.meta.url);
let tail=Promise.resolve();
const allowed=(value)=>{const a=Buffer.from(value||''),b=Buffer.from(config.key);return a.length===b.length&&crypto.timingSafeEqual(a,b);};
const send=(res,status,data)=>{const body=JSON.stringify(data);res.writeHead(status,{'content-type':'application/json','content-length':Buffer.byteLength(body),'cache-control':'no-store'});res.end(body);};
const server=http.createServer(async(req,res)=>{
 if(!allowed(req.headers['x-return-key']))return send(res,401,{error:'Unauthorized.'});
 if(!((req.method==='POST'&&req.url==='/returns')||(req.method==='GET'&&req.url==='/connection')))return send(res,404,{error:'Not found.'});
 let body='';try{for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>65536)return send(res,413,{error:'Command too large.'});}}catch{return send(res,400,{error:'Could not read the command.'});}
 const write=req.method==='POST';
 const execute=async()=>{
  if(write&&fs.existsSync(pausePath))return send(res,503,{error:'Return writes are paused after an unconfirmed result. Ask the workflow owner to inspect the ledger and n8n execution before retrying this return ID.'});
  try{
   const response=await fetch(config.n8nBase+'/webhook/'+(write?'returns':'returns-connection'),{method:req.method,headers:{'Content-Type':'application/json','X-Return-Key':config.key},...(write?{body}:{}),redirect:'error',signal:AbortSignal.timeout(write?90000:15000)});
   let result;try{result=await response.json();}catch{throw new Error('non_json_response');}
   if(write&&response.status>=500)fs.writeFileSync(pausePath,JSON.stringify({at:new Date().toISOString(),reason:'unconfirmed_n8n_response'}),{mode:0o600});
   if(!write&&fs.existsSync(pausePath))return send(res,503,{connected:false,error:'Return writes are paused. The workflow owner must reconcile the previous unconfirmed command before resuming.'});
   send(res,response.status,result);
  }catch{
   if(write)fs.writeFileSync(pausePath,JSON.stringify({at:new Date().toISOString(),reason:'unconfirmed_n8n_response'}),{mode:0o600});
   send(res,503,{error:'n8n did not confirm the command. Keep the same return ID and ask the workflow owner to check the ledger.'});
  }
 };
 if(write){const job=tail.then(execute,execute);tail=job.catch(()=>{});await job;}else await execute();
});
server.listen(config.bridgePort,'127.0.0.1',()=>console.log('Return-only bridge listening on loopback port '+config.bridgePort));
