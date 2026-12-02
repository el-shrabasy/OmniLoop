import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

const file = new URL('../whole flow.json', import.meta.url);
const workflow = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const find = name => {
  const node = workflow.nodes.find(n => n.name === name);
  if (!node) throw new Error('Missing node: ' + name);
  return node;
};
const originalSheet = find('Restore Stock In Sheet');
const documentId = originalSheet.parameters.documentId;
const credentials = originalSheet.credentials;
let x = -413568;
const y = 6500;
function add(name, type, parameters, extra = {}) {
  const node = { id: 'rt-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, type: 'n8n-nodes-base.' + type, typeVersion: type === 'googleSheets' ? 4.5 : type === 'code' || type === 'webhook' ? 2 : type === 'if' ? 2.2 : 1.4, position: [x, y], parameters, ...extra };
  x += 240;
  const i = workflow.nodes.findIndex(n => n.name === name);
  if (i === -1) workflow.nodes.push(node); else workflow.nodes[i] = node;
}
function link(from, outputs) {
  workflow.connections[from] = { main: outputs.map(names => names.map(node => ({ node, type: 'main', index: 0 }))) };
}
const code = (name, jsCode) => add(name, 'code', { jsCode });
const condition = (name, expression) => add(name, 'if', { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: name, leftValue: expression, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} });
const sheet = (name, tab, operation, value, matchingColumns = []) => {
  const columns = value ? { mappingMode: 'defineBelow', value, matchingColumns, schema: Object.keys(value).map(id => ({ id, displayName: id, required: false, defaultMatch: matchingColumns.includes(id), display: true, type: id === 'row_number' ? 'number' : 'string', canBeUsedToMatch: true })) } : undefined;
  add(name, 'googleSheets', { ...(operation ? { operation } : {}), documentId, sheetName: { __rl: true, value: tab, mode: 'name' }, ...(columns ? { columns } : {}), options: {} }, { credentials, alwaysOutputData: true, ...(!operation ? { executeOnce: true } : {}) });
};
const shared = ts.transpileModule(readFileSync(new URL('../src/services/returns/returnWorkflow.ts', import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText.replace(/^export /gm, '');
add('RT: Returns Webhook', 'webhook', { httpMethod: 'POST', path: 'returns', authentication: 'headerAuth', responseMode: 'responseNode', options: {} }, { webhookId: 'omniloop-returns-ops' });
code('RT: Validate Input', readFileSync(new URL('n8n/validate-return.js', import.meta.url), 'utf8'));
condition('RT: Valid Input?', '={{ $json.httpStatus === 200 }}');
sheet('RT: Read Order', 'Order');
find('RT: Read Order').parameters.filtersUI = { values: [{ lookupColumn: 'Order_ID', lookupValue: '={{ $json.order_id }}' }] };
sheet('RT: Read Ledger', 'Returns');
find('RT: Read Ledger').parameters.filtersUI = { values: [{ lookupColumn: 'order_id', lookupValue: "={{ $('RT: Validate Input').first().json.order_id }}" }] };
sheet('RT: Read Inventory', 'Inventory');
code('RT: Prepare Return', '// Generated shared return service. Regenerate with npm run workflow:returns.\n' + shared + '\n' + readFileSync(new URL('n8n/prepare-return.js', import.meta.url), 'utf8'));
condition('RT: Valid Plan?', '={{ $json.httpStatus === 200 }}');
const ledgerValues = {
  order_id: '={{ $json.plan.order_id }}', return_id: '={{ $json.plan.record.returnId }}',
  kind: '={{ $json.plan.record.kind }}', return_status: '={{ $json.plan.record.status }}',
  phase: 'PREPARED', plan_json: '={{ JSON.stringify($json.plan) }}', updated_at: '={{ $now.toISO() }}'
};
sheet('RT: Save Prepared', 'Returns', 'appendOrUpdate', ledgerValues, ['order_id']);
condition('RT: Has Inventory Updates?', "={{ $('RT: Prepare Return').first().json.plan.inventoryUpdates.length > 0 }}");
code('RT: Expand Inventory Updates', "return $('RT: Prepare Return').first().json.plan.inventoryUpdates.map(update => ({ json: update }));");
sheet('RT: Apply Inventory', 'Inventory', 'update', { variant_sku: '={{ $json.sku }}', quantity: '={{ $json.currentStock }}', needs_restock: '={{ $json.needs_restock }}' }, ['variant_sku']);
code('RT: Finish Return', "return [{ json: $('RT: Prepare Return').first().json }];");
sheet('RT: Save Committed', 'Returns', 'appendOrUpdate', { ...ledgerValues, phase: 'COMMITTED' }, ['order_id']);
code('RT: Expand Order Updates', "const plan = $('RT: Prepare Return').first().json.plan;\nreturn plan.orderRows.map(row_number => ({ json: { row_number, Order_Status: plan.orderStatus } }));");
sheet('RT: Update Order', 'Order', 'update', { row_number: '={{ $json.row_number }}', Order_Status: '={{ $json.Order_Status }}' }, ['row_number']);
code('RT: Build Response', "const result = $('RT: Prepare Return').first().json;\nreturn [{ json: { order_id: result.plan.order_id, orderStatus: result.plan.orderStatus, returnRecord: result.plan.record, replayed: result.replayed, inventoryUpdates: result.plan.inventoryUpdates } }];");
add('RT: Respond Success', 'respondToWebhook', { respondWith: 'json', responseBody: '={{ $json }}', options: { responseCode: 200 } });
add('RT: Respond Error', 'respondToWebhook', { respondWith: 'json', responseBody: '={{ { error: $json.error } }}', options: { responseCode: '={{ $json.httpStatus }}' } });
link('RT: Returns Webhook', [['RT: Validate Input']]);
link('RT: Validate Input', [['RT: Valid Input?']]);
link('RT: Valid Input?', [['RT: Read Order'], ['RT: Respond Error']]);
link('RT: Read Order', [['RT: Read Ledger']]);
link('RT: Read Ledger', [['RT: Read Inventory']]);
link('RT: Read Inventory', [['RT: Prepare Return']]);
link('RT: Prepare Return', [['RT: Valid Plan?']]);
link('RT: Valid Plan?', [['RT: Save Prepared'], ['RT: Respond Error']]);
link('RT: Save Prepared', [['RT: Has Inventory Updates?']]);
link('RT: Has Inventory Updates?', [['RT: Expand Inventory Updates'], ['RT: Finish Return']]);
link('RT: Expand Inventory Updates', [['RT: Apply Inventory']]);
link('RT: Apply Inventory', [['RT: Finish Return']]);
link('RT: Finish Return', [['RT: Save Committed']]);
link('RT: Save Committed', [['RT: Expand Order Updates']]);
link('RT: Expand Order Updates', [['RT: Update Order']]);
link('RT: Update Order', [['RT: Build Response']]);
link('RT: Build Response', [['RT: Respond Success']]);

// Preserve variant identity in new Order rows (the Set node already computes it).
const ingestion = find('Add Order To Sheet1').parameters.columns;
ingestion.value.variant_id = '={{ $json.variant_id }}';
if (!ingestion.schema.some(field => field.id === 'variant_id')) ingestion.schema.push({ id: 'variant_id', displayName: 'variant_id', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true });

for (const name of ['Bosta Status Adapter', 'Generic Status Adapter']) {
  const adapter = find(name);
  let js = adapter.parameters.jsCode;
  js = js.replace("46: 'failed'", "46: 'returned_to_business'");
  // Domestic shipment states: https://docs.bosta.co/docs/how-to/get-delivery-status-via-webhook/
  js = js.replace(/60: 'delivered'[^\n]*/, "60: 'returned_to_stock', // Fulfillment return, never customer delivery");
  js = js.replace(/45: 'delivered'[^\n]*/, "45: 'delivered', // Domestic SEND delivery");
  js = js.replace("['return', 'failed']", "['returned to business', 'returned_to_business'],\n  ['returned to origin', 'returned_to_origin'],\n  ['returned to stock', 'returned_to_stock'],\n  ['return', 'return_in_transit']");
  js = js.replace("'delivered', 'failed'];", "'delivered', 'failed', 'returned_to_origin', 'returned_to_business', 'returned_to_stock', 'return_in_transit'];");
  js = js.replace("previous_status: String(sheet.status || '').trim().toLowerCase()", "previous_status: String(sheet.status || sheet.Order_Status || '').trim().toLowerCase()");
  adapter.parameters.jsCode = js;
}
// Domestic return shipments use the same code 41 with a different direction.
for (const name of ['Normalize: Bosta Webhook', 'Normalize: Manual']) {
  const assignments = find(name).parameters.assignments.assignments;
  if (!assignments.some(a => a.name === 'shipment_type')) assignments.push({ id: 'rt-shipment-type', name: 'shipment_type', value: "={{ $json.body.type || 'SEND' }}", type: 'string' });
}
const bosta = find('Bosta Status Adapter').parameters;
if (!bosta.jsCode.includes('const isReturnShipment')) {
  bosta.jsCode = bosta.jsCode.replace('return {\n  json:', "const isReturnShipment = ['RTO', 'CUSTOMER_RETURN_PICKUP', 'EXCHANGE'].includes(String(input.shipment_type || '').toUpperCase());\nif (isReturnShipment && ['picked_up', 'in_transit', 'out_for_delivery'].includes(status)) status = 'return_in_transit';\n\nreturn {\n  json:");
}
// Preserve Shopify line identity so legitimate identical variants remain distinguishable.
const shape = find('Shape Order Row1').parameters.assignments.assignments;
if (!shape.some(field => field.name === 'line_item_id')) shape.push({ id: 'rt-line-item-id', name: 'line_item_id', value: '={{ String($json.line_items.id) }}', type: 'string' });
ingestion.value.line_item_id = '={{ $json.line_item_id }}';
if (!ingestion.schema.some(field => field.id === 'line_item_id')) ingestion.schema.push({ id: 'line_item_id', displayName: 'line_item_id', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true });
// Carrier return events update shipment tracking and raise an inspection task; they never restock.
condition('RT: Carrier Return?', "={{ ['returned_to_origin', 'returned_to_business', 'returned_to_stock', 'return_in_transit'].includes($('Build Message').item.json.status) }}");
sheet('RT: Update Carrier Return', 'Shipments', 'update', { tracking_number: "={{ $('Build Message').item.json.tracking_number }}", status: "={{ $('Build Message').item.json.status }}", carrier_status: "={{ $('Build Message').item.json.carrier_status }}", last_updated: '={{ $now.toISO() }}' }, ['tracking_number']);
const alert = structuredClone(find('Notify Owner Cancelled'));
alert.id = 'rt-carrier-alert'; alert.name = 'RT: Notify Ops'; alert.position = [x + 240, y + 400];
alert.parameters.text = "=📦 تحديث مرتجع للطلب {{ $('Build Message').item.json.order_id }}\nالحالة: {{ $('Build Message').item.json.status }}\nالتتبع: {{ $('Build Message').item.json.tracking_number }}\nلم يتم تعديل المخزون. راجع نوع المرتجع، وسجّل الطلب والاستلام والفحص عبر returns قبل إعادة القطع الصالحة للبيع.";
const alertIndex = workflow.nodes.findIndex(n => n.name === alert.name);
if (alertIndex < 0) workflow.nodes.push(alert); else workflow.nodes[alertIndex] = alert;
link('Skip Generic Email?', [['RT: Carrier Return?'], ['Send Tracking Notification']]);
link('Send Tracking Notification', [['RT: Carrier Return?']]);
link('RT: Carrier Return?', [['RT: Update Carrier Return'], ['Update Order Status']]);
link('RT: Update Carrier Return', [['RT: Notify Ops']]);
const message = find('Build Message');
if (!message.parameters.jsCode.includes('returned_to_business:')) {
  message.parameters.jsCode = message.parameters.jsCode.replace('const messages = {', "const messages = {\n  returned_to_origin: `أهلاً ${name}، طلبك رقم ${orderId} رجع للمتجر. فريقنا هيراجع الاستلام والفحص.`,\n  returned_to_business: `أهلاً ${name}، شركة الشحن أكدت رجوع الطلب ${orderId} للمتجر. الاستلام والفحص قيد المراجعة.`,\n  returned_to_stock: `أهلاً ${name}، فيه تحديث مرتجع للطلب ${orderId}. فريقنا هيراجع التفاصيل.`,\n  return_in_transit: `أهلاً ${name}، الطلب ${orderId} في طريق الرجوع للمتجر.`,");
}
// Re-read current order state before a tracking notification and again after a survey wait.
sheet('RT: Read Tracking Order', 'Order');
find('RT: Read Tracking Order').parameters.filtersUI = { values: [{ lookupColumn: 'Order_ID', lookupValue: '={{ $json.order_id }}' }] };
code('RT: Guard Tracking', readFileSync(new URL('n8n/guard-tracking.js', import.meta.url), 'utf8'));
link('Status Changed?', [['RT: Read Tracking Order'], ['Unknown Status Only']]);
link('RT: Read Tracking Order', [['RT: Guard Tracking']]);
link('RT: Guard Tracking', [['Build Message']]);
sheet('RT: Read Survey Order', 'Order');
find('RT: Read Survey Order').parameters.filtersUI = { values: [{ lookupColumn: 'Order_ID', lookupValue: "={{ $('Build Message').item.json.order_id }}" }] };
code('RT: Guard Survey', "const rows = $input.all().map(i => i.json).filter(r => r.Order_ID);\nif (!rows.length || rows.some(r => String(r.Order_Status || '').trim().toUpperCase() !== 'DELIVERED' || ['RETURNED', 'RETURNED_TO_ORIGIN', 'RETURN_REQUESTED', 'CANCELED', 'CANCELLED'].includes(String(r.Stage || '').trim().toUpperCase()))) return [];\nreturn [{ json: {} }];");
link('Wait Before Survey', [['RT: Read Survey Order']]);
link('RT: Read Survey Order', [['RT: Guard Survey']]);
link('RT: Guard Survey', [['Send Survey']]);
// Persist ordinary shipment status so duplicate events do not issue duplicate notifications/surveys.
sheet('RT: Update Tracking Shipment', 'Shipments', 'update', { tracking_number: "={{ $('Build Message').item.json.tracking_number }}", status: "={{ $('Build Message').item.json.status }}", carrier_status: "={{ $('Build Message').item.json.carrier_status }}", last_updated: '={{ $now.toISO() }}' }, ['tracking_number']);
link('Update Order Status', [['RT: Update Tracking Shipment']]);
link('RT: Update Tracking Shipment', [['Route by Status']]);

add('RT: Return Operations Guide', 'stickyNote', { content: '## Return operations\nPOST /webhook/returns (Header Auth)\nrequest → receive/inspect → refund reference\nCreate Returns tab: order_id, return_id, kind, return_status, phase, plan_json, updated_at. Add variant_id and line_item_id to Order.\nCarrier return events NEVER restore stock automatically.\nIMPORTANT: serialize ALL Sheets inventory writers. PREPARED ledgers must be replayed before another stock operation. See docs/RETURN_WORKFLOW.md.', height: 360, width: 760 }, { typeVersion: 1, position: [-413568, 6080] });
// Tracking handles one webhook event per execution. Use explicit first-item references
// across multi-line sheet reads instead of relying on implicit paired-item links.
for (const name of ['Send Tracking Notification', 'Send Survey', 'Send OFD Customer Message', 'Update Order Status', 'Route by Status', 'Skip Generic Email?', 'RT: Carrier Return?', 'RT: Update Carrier Return', 'RT: Notify Ops', 'RT: Update Tracking Shipment']) {
  const node = find(name);
  node.parameters = JSON.parse(JSON.stringify(node.parameters).replaceAll('.item.json', '.first().json'));
}
writeFileSync(file, JSON.stringify(workflow, null, 2) + '\n');
console.log('Generated return workflow (' + workflow.nodes.length + ' nodes).');
