import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const workflows=JSON.parse(fs.readFileSync(new URL('../workflows/omniloop-staff-returns-v1.json',import.meta.url)));
const flow=workflows.find(w=>w.id==='omniReturnStaff3D');
for(const source of flow.nodes.filter(n=>n.type==='n8n-nodes-base.googleSheets')){
 const name=flow.connections[source.name].main[0][0].node;const guard=flow.nodes.find(n=>n.name===name);
 const run=items=>vm.runInNewContext('(function(){'+guard.parameters.jsCode+'})()',{$input:{all:()=>items}});
 test(source.name+' blocks a failed row even alongside successful rows',()=>{assert.throws(()=>run([{json:{quantity:1}},{json:{error:'OAuth reconnect required'}}]),/SHEETS_STAGE_FAILED/);});
 test(source.name+' preserves successful and empty-result input',()=>{const items=[{json:{}}];assert.equal(run(items),items);});
}
const health=workflows.find(w=>w.id==='omniReturnConn3D0');const confirm=health.nodes.find(n=>n.name==='Connection confirmed');
test('connection check cannot report success from an empty or error payload',()=>{
 for(const $json of [{},{error:'failed'},{sheets:[]}]){const r=vm.runInNewContext('(function(){'+confirm.parameters.jsCode+'})()',{$json});assert.equal(r[0].json.connected,false);}
});
test('connection requires actual Returns sheet metadata',()=>{const r=vm.runInNewContext('(function(){'+confirm.parameters.jsCode+'})()',{$json:{sheets:[{properties:{title:'Returns'}}]}});assert.equal(r[0].json.connected,true);});
