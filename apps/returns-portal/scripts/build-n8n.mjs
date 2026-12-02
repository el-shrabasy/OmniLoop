import fs from 'node:fs';
import crypto from 'node:crypto';
const root=new URL('../',import.meta.url);
const source=JSON.parse(fs.readFileSync(new URL('../../whole flow.json',root),'utf8'));
const work=new URL('work/',root);fs.mkdirSync(work,{recursive:true});
const secretPath=new URL('integration.json',work);
let integration;
if(fs.existsSync(secretPath))integration=JSON.parse(fs.readFileSync(secretPath,'utf8'));
else{integration={key:crypto.randomBytes(40).toString('base64url'),bridgePort:8789,n8nBase:'http://127.0.0.1:5678'};fs.writeFileSync(secretPath,JSON.stringify(integration),{mode:0o600});}
const names=new Set();const visit=name=>{if(names.has(name))return;names.add(name);for(const branch of source.connections[name]?.main||[])for(const edge of branch)visit(edge.node);};visit('RT: Returns Webhook');
const nodes=source.nodes.filter(n=>names.has(n.name)).map(n=>structuredClone(n));
const auth={httpHeaderAuth:{id:'omniRetAuth3D0001',name:'OmniLoop Returns staff webhook'}};
for(const n of nodes){
 if(n.name==='RT: Returns Webhook'){n.parameters.path='returns';n.credentials=auth;n.webhookId='omniloop-staff-returns';}
 if(n.type==='n8n-nodes-base.googleSheets'){
  n.credentials={googleSheetsOAuth2Api:{id:'O4KFPG82TLAENwuc',name:'Google Sheets account'}};
  n.parameters.documentId={__rl:true,value:'1CcKC6Qg_ODVIPQWSkHg_v6XGHcpHycNCbUAYpbFx4w4',mode:'id'};
  n.onError='continueRegularOutput';
 }
}
const connections=Object.fromEntries(Object.entries(source.connections).filter(([name])=>names.has(name)));
const errorName='RT: Connection or write failure';
nodes.push({id:'omni-ret-write-error',name:errorName,type:'n8n-nodes-base.code',typeVersion:2,position:[1920,1920],parameters:{jsCode:'return [{json:{httpStatus:503,error:"The return update was not confirmed. Ask the workflow owner to check n8n and reconnect Google Sheets if needed. Before retrying, check the ledger and keep the same return ID.",uncertain:true}}];'}});
for(const n of nodes.filter(n=>n.type==='n8n-nodes-base.googleSheets')){
 const guardName='Verify '+n.name;const outgoing=structuredClone(connections[n.name]?.main?.[0]||[]);
 nodes.push({id:'verify-'+n.id,name:guardName,type:'n8n-nodes-base.code',typeVersion:2,position:[n.position[0]+120,n.position[1]+100],onError:'continueErrorOutput',parameters:{jsCode:'const items=$input.all(); if(items.some(item=>item.json.error)) throw new Error("SHEETS_STAGE_FAILED"); return items;'}});
 connections[n.name]={main:[[{node:guardName,type:'main',index:0}]]};
 connections[guardName]={main:[outgoing,[{node:errorName,type:'main',index:0}]]};
}
connections[errorName]={main:[[{node:'RT: Respond Error',type:'main',index:0}]]};
const settings={executionOrder:'v1',timezone:'Africa/Cairo',saveDataSuccessExecution:'none',saveDataErrorExecution:'none',saveManualExecutions:false,saveExecutionProgress:false};
const returns={id:'omniReturnStaff3D',name:'OmniLoop — Staff Return Operations',active:false,nodes,connections,settings,pinData:{},tags:[]};
const authNode={id:'omni-con-req',name:'Connection Webhook',type:'n8n-nodes-base.webhook',typeVersion:2,position:[0,0],webhookId:'omniloop-return-connection',credentials:auth,parameters:{httpMethod:'GET',path:'returns-connection',authentication:'headerAuth',responseMode:'responseNode',options:{}}};
const read={id:'omni-connection-sheet',name:'Check Returns sheet',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[250,0],onError:'continueErrorOutput',credentials:{googleSheetsOAuth2Api:{id:'O4KFPG82TLAENwuc',name:'Google Sheets account'}},parameters:{url:'https://sheets.googleapis.com/v4/spreadsheets/1CcKC6Qg_ODVIPQWSkHg_v6XGHcpHycNCbUAYpbFx4w4?fields=sheets.properties',authentication:'predefinedCredentialType',nodeCredentialType:'googleSheetsOAuth2Api',options:{timeout:15000}}};
const node=(id,name,type,parameters,position)=>({id,name,type:'n8n-nodes-base.'+type,typeVersion:type==='code'?2:1.4,parameters,position});
const success=node('omni-c-good','Connection confirmed','code',{jsCode:'const sheets=$json.sheets; if(!Array.isArray(sheets)||!sheets.some(sheet=>sheet.properties?.title==="Returns")) return [{json:{connected:false,httpStatus:503,error:"Returns sheet not found. Ask the workflow owner to check the workbook."}}]; return [{json:{connected:true}}];'},[500,0]);
const failure=node('omni-c-bad','Connection unavailable','code',{jsCode:'return [{json:{connected:false,httpStatus:503,error:"Ask the workflow owner to reconnect the Google Sheets account in n8n, then refresh this connection."}}];'},[500,200]);
const respond=node('omni-c-resp','Connection response','respondToWebhook',{respondWith:'json',responseBody:'={{ $json }}',options:{responseCode:'={{ $json.httpStatus || 200 }}'}},[750,0]);
const health={id:'omniReturnConn3D0',name:'OmniLoop — Return Connection Check',active:false,nodes:[authNode,read,success,failure,respond],settings,connections:{'Connection Webhook':{main:[[{node:read.name,type:'main',index:0}]]},[read.name]:{main:[[{node:success.name,type:'main',index:0}],[{node:failure.name,type:'main',index:0}]]},[success.name]:{main:[[{node:respond.name,type:'main',index:0}]]},[failure.name]:{main:[[{node:respond.name,type:'main',index:0}]]}}};
fs.writeFileSync(new URL('workflows/omniloop-staff-returns-v1.json',root),JSON.stringify([returns,health],null,2));
fs.writeFileSync(new URL('n8n-auth-import.json',work),JSON.stringify([{id:'omniRetAuth3D0001',name:'OmniLoop Returns staff webhook',type:'httpHeaderAuth',data:{name:'X-Return-Key',value:integration.key}}]),{mode:0o600});
console.log('Built isolated return and connection workflows. No unrelated triggers included.');
