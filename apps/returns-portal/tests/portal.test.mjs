import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {validateCommand} from '../worker/index.js';
const request={action:'request',order_id:'#TEST',returnId:'ret-test',kind:'CUSTOMER_RETURN',reason:'Approved test return',items:[{sku:'TEST-SHOE',quantity:1}],returnShippingFee:0};
test('request preserves the exact existing webhook command',()=>assert.deepEqual(validateCommand(request),request));
test('receive permits zero saleable units',()=>assert.deepEqual(validateCommand({action:'receive',order_id:'#TEST',returnId:'ret-test',items:[{sku:'TEST',restockQuantity:0}]}).items,[{sku:'TEST',restockQuantity:0}]));
test('refund requires an external reference',()=>assert.throws(()=>validateCommand({action:'refund',order_id:'#TEST',returnId:'ret-test',reference:' '})));
test('unknown fields cannot change the webhook target',()=>assert.throws(()=>validateCommand({...request,webhookUrl:'https://elsewhere.invalid'})));
test('quantities and fees must be numeric, finite and nonnegative',()=>{
 for(const invalid of [{...request,items:[{sku:'TEST',quantity:0}]},{...request,returnShippingFee:-1},{...request,returnShippingFee:'0'},{...request,items:[{sku:'TEST',quantity:1.5}]}])assert.throws(()=>validateCommand(invalid));
});
test('duplicate SKU rows are rejected before forwarding',()=>assert.throws(()=>validateCommand({...request,items:[{sku:'TEST',quantity:1},{sku:'TEST',quantity:2}]})));
test('invalid commands never reach the configured bridge',async()=>{
 let calls=0; const saved=globalThis.fetch;globalThis.fetch=async()=>{calls++;return Response.json({});};
 try{const r=await worker.fetch(new Request('https://portal.test/api/returns',{method:'POST',headers:{'content-type':'application/json','origin':'https://portal.test'},body:JSON.stringify({...request,returnShippingFee:-1})}),{RETURNS_BRIDGE_URL:'https://bridge.test',RETURNS_WEBHOOK_KEY:'test-only'});assert.equal(r.status,400);assert.equal(calls,0);}finally{globalThis.fetch=saved;}
});
test('cross-origin writes are rejected',async()=>{const r=await worker.fetch(new Request('https://portal.test/api/returns',{method:'POST',headers:{origin:'https://evil.test'},body:JSON.stringify(request)}),{});assert.equal(r.status,403);});
test('missing integration is an explicit unavailable response',async()=>{const r=await worker.fetch(new Request('https://portal.test/api/returns',{method:'POST',headers:{'content-type':'application/json',origin:'https://portal.test'},body:JSON.stringify(request)}),{});assert.equal(r.status,503);});
test('bridge failures do not become successful operations',async()=>{
 const saved=globalThis.fetch;globalThis.fetch=async()=>Response.json({error:'Not connected'},{status:503});
 try{const r=await worker.fetch(new Request('https://portal.test/api/returns',{method:'POST',headers:{'content-type':'application/json',origin:'https://portal.test'},body:JSON.stringify(request)}),{RETURNS_BRIDGE_URL:'https://bridge.test',RETURNS_WEBHOOK_KEY:'test-only'});assert.equal(r.status,503);}finally{globalThis.fetch=saved;}
});
test('server forwards auth and exact JSON to only the configured bridge',async()=>{
 const saved=globalThis.fetch;let seen;globalThis.fetch=async(url,options)=>{seen={url,options};return Response.json({order_id:'#TEST',returnRecord:{returnId:'ret-test',status:'REQUESTED'}});};
 try{const r=await worker.fetch(new Request('https://portal.test/api/returns',{method:'POST',headers:{'content-type':'application/json',origin:'https://portal.test'},body:JSON.stringify(request)}),{RETURNS_BRIDGE_URL:'https://bridge.test',RETURNS_WEBHOOK_KEY:'test-only'});assert.equal(r.status,200);assert.equal(seen.url,'https://bridge.test/returns');assert.equal(seen.options.headers['X-Return-Key'],'test-only');assert.deepEqual(JSON.parse(seen.options.body),request);}finally{globalThis.fetch=saved;}
});
test('HTML never exposes server configuration secrets',async()=>{const r=await worker.fetch(new Request('https://portal.test/'),{RETURNS_BRIDGE_URL:'https://hidden-bridge.test',RETURNS_WEBHOOK_KEY:'SENSITIVE_TEST_VALUE'});const html=await r.text();assert.ok(html.includes('OmniLoop'));assert.ok(!html.includes('SENSITIVE_TEST_VALUE'));assert.ok(!html.includes('hidden-bridge'));});
