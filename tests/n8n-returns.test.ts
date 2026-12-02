import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const workflow = JSON.parse(readFileSync(new URL('../whole flow.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const stock = [
  { variant_sku: 'SHOE-42', variant_id: 'v42', item_name: 'Shoe', size: '42', quantity: 5, reorder_point: 2 },
  { variant_sku: 'SHOE-43', variant_id: 'v43', item_name: 'Shoe', size: '43', quantity: 8, reorder_point: 2 }
];
const orderRows = [
  { row_number: 2, Order_ID: '#101', Order_Status: 'delivered', Product_Name: 'Shoe', Size: '42', variant_id: 'v42', Quantity: 2, Unit_Price: 450 },
  { row_number: 3, Order_ID: '#101', Order_Status: 'delivered', Product_Name: 'Shoe', Size: '43', variant_id: 'v43', Quantity: 1, Unit_Price: 500 }
];
function run(name: string, sources: Record<string, unknown[]>, input: unknown[] = []) {
  const node = workflow.nodes.find((n: { name: string }) => n.name === name);
  expect(node, `Missing executable workflow node ${name}`).toBeDefined();
  const selector = (key: string) => ({ all: () => (sources[key] ?? []).map(json => ({ json })), first: () => ({ json: sources[key]?.[0] }), isExecuted: key in sources, item: { json: sources[key]?.[0] } });
  return new Function('$', '$input', '$json', node.parameters.jsCode)(selector, { all: () => input.map(json => ({ json })), first: () => ({ json: input[0] }) }, input[0]);
}
const command = { action: 'request', order_id: '#101', returnId: 'ret-101', kind: 'CUSTOMER_RETURN', reason: 'Size issue', items: [{ sku: 'SHOE-42', quantity: 1 }, { sku: 'SHOE-43', quantity: 1 }], returnShippingFee: 30 };
function plan(cmd: unknown, ledger: unknown[] = [], rows = orderRows, inventory = stock) {
  return run('RT: Prepare Return', { 'RT: Validate Input': [cmd], 'RT: Read Order': rows, 'RT: Read Ledger': ledger }, inventory)[0].json;
}
function ledger(p: ReturnType<typeof plan>, phase = 'COMMITTED') {
  return [{ order_id: '#101', phase, plan_json: JSON.stringify(p.plan) }];
}

describe('n8n return workflow executable nodes', () => {
  it('plans multi-line returns, receives saleable units once and records the refund', () => {
    const requested = plan(command);
    expect(requested.httpStatus).toBe(200);
    expect(requested.plan.record.status).toBe('REQUESTED');
    expect(requested.plan.inventoryUpdates).toEqual([]);
    const receive = { action: 'receive', order_id: '#101', returnId: 'ret-101', items: [{ sku: 'SHOE-42', restockQuantity: 1 }, { sku: 'SHOE-43', restockQuantity: 0 }] };
    const received = plan(receive, ledger(requested));
    expect(received.plan.inventoryUpdates).toEqual([{ sku: 'SHOE-42', previousStock: 5, currentStock: 6, needs_restock: 'NO' }]);
    expect(received.plan.record.refundAmount).toBe(950);
    expect(received.plan.orderStatus).toBe('RETURNED');
    expect(received.plan.orderRows).toEqual([2, 3]);
    const repeated = plan(receive, ledger(received), orderRows, [{ ...stock[0], quantity: 6 }, stock[1]]);
    expect(repeated.plan.inventoryUpdates).toEqual([]);
    const refunded = plan({ action: 'refund', order_id: '#101', returnId: 'ret-101', reference: 'bank-ref-1' }, ledger(received));
    expect(refunded.plan.record.status).toBe('CLOSED');
    expect(refunded.plan.record.refundReference).toBe('bank-ref-1');
  });

  it('recovers a prepared receipt at either stock value and blocks intervening changes', () => {
    const requested = plan(command);
    const receive = { action: 'receive', order_id: '#101', returnId: 'ret-101', items: [{ sku: 'SHOE-42', restockQuantity: 1 }, { sku: 'SHOE-43', restockQuantity: 0 }] };
    const prepared = plan(receive, ledger(requested));
    const beforeWrite = plan(receive, ledger(prepared, 'PREPARED'));
    expect(beforeWrite.plan.inventoryUpdates[0].currentStock).toBe(6);
    const afterWrite = plan(receive, ledger(prepared, 'PREPARED'), orderRows, [{ ...stock[0], quantity: 6 }, stock[1]]);
    expect(afterWrite.plan.inventoryUpdates[0].currentStock).toBe(6);
    const conflict = plan(receive, ledger(prepared, 'PREPARED'), orderRows, [{ ...stock[0], quantity: 9 }, stock[1]]);
    expect(conflict.httpStatus).toBe(409);
    const wrongCommand = plan({ ...receive, returnId: 'other' }, ledger(prepared, 'PREPARED'));
    expect(wrongCommand.httpStatus).toBe(409);
  });

  it('rejects unknown orders, missing or ambiguous variants, mismatched return IDs and invalid input', () => {
    expect(plan(command, [], []).httpStatus).toBe(404);
    expect(plan(command, [], orderRows, [stock[0]]).httpStatus).toBe(409);
    expect(plan(command, [], orderRows, [...stock, stock[0]]).httpStatus).toBe(409);
    const requested = plan(command);
    expect(plan({ action: 'receive', order_id: '#101', returnId: 'other', items: [] }, ledger(requested)).httpStatus).toBe(409);
    const invalid = run('RT: Validate Input', {}, [{ body: { ...command, action: 'delete' } }])[0].json;
    expect(invalid.httpStatus).toBe(400);
    const unknownKey = run('RT: Validate Input', {}, [{ body: { ...command, items: [], unsafe: true } }])[0].json;
    expect(unknownKey.httpStatus).toBe(400);
  });

  it('handles a delivered legacy sheet row without variant_id and keeps its refund at the paid unit price', () => {
    const legacyRow = { row_number: 16, Order_ID: '#1017', Order_Status: 'delivered', Product_ID: 15493946867848, Product_Name: 'Converse Chuck 70 High Top', Size: 40, Color: '', Quantity: 1, Unit_Price: 2699 };
    const legacyStock = [{ variant_sku: 'SNK-003-40', variant_id: 67961284788360, item_name: 'Converse Chuck 70 High Top', size: 40, color: '', quantity: 4, reorder_point: 2 }];
    const cmd = { ...command, order_id: '#1017', returnId: 'ret-sheet-example', items: [{ sku: 'SNK-003-40', quantity: 1 }] };
    const requested = plan(cmd, [], [legacyRow], legacyStock);
    expect(requested.httpStatus).toBe(200);
    const receipt = plan({ action: 'receive', order_id: '#1017', returnId: 'ret-sheet-example', items: [{ sku: 'SNK-003-40', restockQuantity: 1 }] }, [{ order_id: '#1017', phase: 'COMMITTED', plan_json: JSON.stringify(requested.plan) }], [legacyRow], legacyStock);
    expect(receipt.plan.record.refundAmount).toBe(2699);
    expect(receipt.plan.inventoryUpdates).toEqual([{ sku: 'SNK-003-40', previousStock: 4, currentStock: 5, needs_restock: 'NO' }]);
  });

  it('blocks repeated legacy lines even when their statuses agree', () => {
    const row = { ...orderRows[0], Order_Date: '2026-11-26T02:59:01+02:00' };
    const result = plan({ ...command, items: [{ sku: 'SHOE-42', quantity: 4 }] }, [], [row, { ...row, row_number: 4 }]);
    expect(result.httpStatus).toBe(409);
    expect(result.error).toContain('Duplicate or ambiguous order line');
  });

  it('keeps RTO separate from delivery failures in the carrier adapters', () => {
    const bosta = run('Bosta Status Adapter', { 'Normalize: Bosta Webhook': [{ raw_status: '46' }] }, [{ order_id: '#101', status: 'in_transit' }]);
    expect(bosta.json.status).toBe('returned_to_business');
    const headingBack = run('Bosta Status Adapter', { 'Normalize: Bosta Webhook': [{ raw_status: '41', shipment_type: 'RTO' }] }, [{}]);
    expect(headingBack.json.status).toBe('return_in_transit');
    const pending = run('Bosta Status Adapter', { 'Normalize: Bosta Webhook': [{ raw_status: 'Return requested' }] }, [{}]);
    expect(pending.json.status).not.toBe('returned_to_origin');
    const generic = run('Generic Status Adapter', { 'Normalize: Manual': [{ raw_status: 'returned_to_origin' }] }, [{ Order_Status: 'delivered' }]);
    expect(generic.json.status).toBe('returned_to_origin');
    expect(generic.json.previous_status).toBe('delivered');
  });

  it('does not notify or revive returned orders on stale tracking or delayed surveys', () => {
    const event = { status: 'delivered', order_id: '#101', tracking_number: 't1' };
    const closedRows = orderRows.map(r => ({ ...r, Order_Status: 'RETURNED' }));
    expect(run('RT: Guard Tracking', { 'Bosta Status Adapter': [event] }, closedRows)).toEqual([]);
    expect(run('RT: Guard Survey', {}, closedRows)).toEqual([]);
    expect(run('RT: Guard Survey', {}, orderRows)).toHaveLength(1);
    const returning = { ...event, status: 'returned_to_business' };
    expect(run('RT: Guard Tracking', { 'Bosta Status Adapter': [returning] }, closedRows)[0].json.status).toBe('returned_to_business');
    const returnedStock = run('Bosta Status Adapter', { 'Normalize: Bosta Webhook': [{ raw_status: '60' }] }, [{}]);
    expect(returnedStock.json.status).toBe('returned_to_stock');
  });

  it('honors a historical returned Stage even when Order_Status is stale', () => {
    const legacyRows = orderRows.map(r => ({ ...r, Stage: 'returned' }));
    expect(run('RT: Guard Tracking', { 'Bosta Status Adapter': [{ status: 'delivered', order_id: '#101' }] }, legacyRows)).toEqual([]);
    expect(run('RT: Guard Survey', {}, legacyRows)).toEqual([]);
  });

  it('connects each return path to a response and protects the new operational webhook', () => {
    const webhook = workflow.nodes.find((n: { name: string }) => n.name === 'RT: Returns Webhook');
    expect(webhook?.parameters.authentication).toBe('headerAuth');
    const traverse = (name: string, seen = new Set<string>()): Set<string> => {
      if (seen.has(name)) return seen;
      seen.add(name);
      for (const outputs of Object.values(workflow.connections[name] || {}) as { node: string }[][][]) {
        for (const edges of outputs) for (const edge of edges) traverse(edge.node, seen);
      }
      return seen;
    };
    const reachable = traverse('RT: Returns Webhook');
    for (const name of ['RT: Respond Error', 'RT: Respond Success', 'RT: Save Prepared', 'RT: Save Committed', 'RT: Update Order', 'RT: Apply Inventory']) expect(reachable.has(name)).toBe(true);
    expect(traverse('Send Tracking Notification').has('RT: Notify Ops')).toBe(true);
    expect(traverse('RT: Update Carrier Return').has('RT: Apply Inventory')).toBe(false);
  });
});
