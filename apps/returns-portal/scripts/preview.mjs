import http from 'node:http';
import fs from 'node:fs';
import worker from '../worker/index.js';
const config=JSON.parse(fs.readFileSync(new URL('../work/integration.json',import.meta.url),'utf8'));
const mock=process.argv.includes('--mock');
const fetchOriginal=globalThis.fetch;
if(mock)globalThis.fetch=async(url,options)=>{
 if(String(url).endsWith('/connection'))return Response.json({connected:true});
 const command=JSON.parse(options.body);const status=command.action==='request'?'REQUESTED':command.action==='receive'?'RECEIVED':'CLOSED';
 return Response.json({order_id:command.order_id,orderStatus:command.action==='request'?'RETURN_REQUESTED':'RETURNED',returnRecord:{returnId:command.returnId,status,items:command.items||[]},replayed:false});
};
http.createServer(async(req,res)=>{
 try{let body='';for await(const chunk of req)body+=chunk;const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join(','):v);const request=new Request('http://127.0.0.1:8788'+req.url,{method:req.method,headers,...(['GET','HEAD'].includes(req.method)?{}:{body})});
 const response=await worker.fetch(request,{RETURNS_BRIDGE_URL:mock?'https://contract-test.invalid':'http://127.0.0.1:'+config.bridgePort,RETURNS_WEBHOOK_KEY:config.key,LOCAL_PREVIEW:true});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500,{'content-type':'application/json'});res.end('{"error":"Preview error"}');}
}).listen(8788,'127.0.0.1',()=>console.log('Local '+(mock?'synthetic contract-test':'live')+' preview: http://127.0.0.1:8788'));
