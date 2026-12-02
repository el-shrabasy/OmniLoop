import fs from 'node:fs';
const config=JSON.parse(fs.readFileSync(new URL('../work/integration.json',import.meta.url),'utf8'));
const tunnel=fs.readFileSync(new URL('../work/tunnel.log',import.meta.url),'utf8').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)[0];
const results=[];
for(const [label,base] of [['local','http://127.0.0.1:'+config.bridgePort],['https_bridge',tunnel]]){
 let r=await fetch(base+'/connection');results.push({test:label+'_AUTH',status:r.status,passed:r.status===401});
 r=await fetch(base+'/not-an-editor',{headers:{'X-Return-Key':config.key}});results.push({test:label+'_SCOPE',status:r.status,passed:r.status===404});
 r=await fetch(base+'/connection',{headers:{'X-Return-Key':config.key}});const connection=await r.json();results.push({test:label+'_CONNECTION',status:r.status,connected:connection.connected===true,expected_blocker:r.status===503?'Google Sheets reconnection required':null});
 r=await fetch(base+'/returns',{method:'POST',headers:{'Content-Type':'application/json','X-Return-Key':config.key},body:JSON.stringify({action:'request',order_id:'#SYNTHETIC-NOT-AN-ORDER',returnId:'ret-negative-validation',kind:'CUSTOMER_RETURN',reason:'Negative validation test only',items:[{sku:'SYNTHETIC',quantity:0}],returnShippingFee:0})});const invalid=await r.json();results.push({test:label+'_NATIVE_VALIDATION',status:r.status,passed:r.status===400,error:invalid.error});
}
fs.mkdirSync(new URL('../evidence/',import.meta.url),{recursive:true});
fs.writeFileSync(new URL('../evidence/bridge-tests.json',import.meta.url),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
if(results.some(r=>r.passed===false))process.exitCode=1;
