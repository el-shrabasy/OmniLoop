import type { InventoryItem, Order, OrderStatus } from '../../types/index.js';

export interface ReturnRequest {
  returnId: string;
  kind: 'RTO' | 'CUSTOMER_RETURN';
  reason: string;
  items: { sku: string; quantity: number }[];
  returnShippingFee: number;
}
export interface ReturnInspection {
  items: { sku: string; restockQuantity: number }[];
}
type ReturnBase = ReturnRequest & { requestedAt: string; originalStatus: OrderStatus };
type Received = { inspection: ReturnInspection; receivedAt: string; refundAmount: number; recoveredCogs: number };
export type ReturnRecord = ReturnBase & (
  | { status: 'REQUESTED' }
  | (Received & { status: 'RECEIVED' })
  | (Received & { status: 'CLOSED'; refundReference: string; closedAt: string })
);
export interface InventoryUpdate { sku: string; previousStock: number; currentStock: number }
export class ReturnWorkflowError extends Error {
  constructor(message: string, public statusCode = 400) { super(message); }
}
const fail = (message: string, status = 400): never => { throw new ReturnWorkflowError(message, status); };
const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const ordered = <T extends { sku: string }>(items: T[]): T[] => [...items].sort((a, b) => a.sku.localeCompare(b.sku));

export class ReturnWorkflowService {
  request(order: Order, input: ReturnRequest): { returnRecord: ReturnRecord; replayed: boolean } {
    if (!input.returnId?.trim() || !input.reason?.trim() || !['RTO', 'CUSTOMER_RETURN'].includes(input.kind)) fail('Return ID, kind and reason are required.');
    if (!Number.isFinite(input.returnShippingFee) || input.returnShippingFee < 0 || money(input.returnShippingFee) !== input.returnShippingFee) fail('Return shipping fee must be non-negative money with at most two decimal places.');
    if (!Array.isArray(input.items) || !input.items.length) fail('Return items are required.');
    const items = ordered(input.items.map(({ sku, quantity }) => ({ sku, quantity })));
    const seen = new Set<string>();
    for (const item of items) {
      if (!item.sku?.trim() || seen.has(item.sku) || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) fail('Each SKU must appear once with a positive integer quantity.');
      seen.add(item.sku);
      const lines = order.items.filter(line => line.sku === item.sku);
      const available = lines.reduce((sum, line) => sum + line.quantity, 0);
      if (!lines.length || item.quantity > available) fail(`Return quantity exceeds ordered quantity for ${item.sku}.`);
      if (lines.some(line => line.unitPrice !== lines[0].unitPrice || line.cogsUnit !== lines[0].cogsUnit)) fail(`Ambiguous prices for repeated SKU ${item.sku}.`);
    }
    const request = { ...input, returnId: input.returnId.trim(), reason: input.reason.trim(), items };
    const previous = order.returnRecord;
    if (previous) {
      const same = previous.returnId === request.returnId && previous.kind === request.kind && previous.reason === request.reason && previous.returnShippingFee === request.returnShippingFee && JSON.stringify(previous.items) === JSON.stringify(items);
      if (!same) fail('This order already has a different return.', 409);
      return { returnRecord: previous, replayed: true };
    }
    if (input.kind === 'RTO') {
      if (!['DISPATCHED', 'IN_TRANSIT'].includes(order.status)) fail('RTO requires a dispatched or in-transit order.', 409);
      const quantities = new Map<string, number>();
      for (const line of order.items) quantities.set(line.sku, (quantities.get(line.sku) || 0) + line.quantity);
      if (items.length !== quantities.size || items.some(item => quantities.get(item.sku) !== item.quantity)) fail('RTO must include all ordered units.');
    } else if (order.status !== 'DELIVERED') fail('Customer returns require a delivered order.', 409);
    const returnRecord: ReturnRecord = { ...request, originalStatus: order.status, requestedAt: new Date().toISOString(), status: 'REQUESTED' };
    order.returnRecord = returnRecord;
    order.status = 'RETURN_REQUESTED';
    order.updatedAt = new Date();
    return { returnRecord, replayed: false };
  }

  receive(order: Order, inventory: Map<string, InventoryItem>, input: ReturnInspection): { returnRecord: ReturnRecord; inventoryUpdates: InventoryUpdate[]; replayed: boolean } {
    const record = order.returnRecord;
    if (!record) return fail('Request a return before receiving it.', 409);
    if (!Array.isArray(input.items) || input.items.length !== record.items.length) fail('Inspect every requested SKU exactly once.');
    const items = ordered(input.items.map(({ sku, restockQuantity }) => ({ sku, restockQuantity })));
    const seen = new Set<string>();
    for (const item of items) {
      const requested = record.items.find(line => line.sku === item.sku);
      if (!requested || seen.has(item.sku) || !Number.isSafeInteger(item.restockQuantity) || item.restockQuantity < 0 || item.restockQuantity > requested.quantity) fail('Inspection must contain valid saleable quantities for every requested SKU.');
      seen.add(item.sku);
    }
    if (record.status !== 'REQUESTED') {
      if (JSON.stringify(record.inspection.items) !== JSON.stringify(items)) fail('Receipt already recorded with a different inspection.', 409);
      return { returnRecord: record, inventoryUpdates: [], replayed: true };
    }
    const inventoryUpdates: InventoryUpdate[] = [];
    let recoveredCogs = 0;
    let refundAmount = 0;
    for (const item of items) {
      const line = order.items.find(line => line.sku === item.sku);
      const requested = record.items.find(line => line.sku === item.sku);
      if (!line || !requested) return fail('Missing ordered return item.');
      recoveredCogs += item.restockQuantity * line.cogsUnit;
      refundAmount += requested.quantity * line.unitPrice;
      if (item.restockQuantity === 0) continue;
      const stock = inventory.get(item.sku);
      if (!stock || !Number.isSafeInteger(stock.currentStock) || stock.currentStock < 0 || !Number.isSafeInteger(stock.currentStock + item.restockQuantity)) return fail(`Missing or invalid inventory for ${item.sku}; no stock was changed.`, 409);
      inventoryUpdates.push({ sku: item.sku, previousStock: stock.currentStock, currentStock: stock.currentStock + item.restockQuantity });
    }
    const now = new Date().toISOString();
    const receipt = { ...record, inspection: { items }, receivedAt: now, recoveredCogs: money(recoveredCogs), refundAmount: record.kind === 'RTO' ? 0 : money(refundAmount) };
    const returnRecord: ReturnRecord = record.kind === 'RTO'
      ? { ...receipt, status: 'CLOSED', refundReference: 'NOT_APPLICABLE_COD_RTO', closedAt: now }
      : { ...receipt, status: 'RECEIVED' };
    // All checks precede writes: the synchronous in-memory operation cannot partially apply.
    for (const update of inventoryUpdates) {
      const stock = inventory.get(update.sku);
      if (stock) stock.currentStock = update.currentStock;
    }
    order.returnRecord = returnRecord;
    order.status = record.kind === 'RTO' ? 'RETURNED_TO_ORIGIN' : 'RETURNED';
    order.rtoSunkCost = record.returnShippingFee;
    if (record.kind === 'RTO') order.customer.rtoCount += 1;
    order.updatedAt = new Date();
    return { returnRecord, inventoryUpdates, replayed: false };
  }

  confirmRefund(order: Order, reference: string): { returnRecord: ReturnRecord; replayed: boolean } {
    if (typeof reference !== 'string' || !reference.trim()) fail('An external refund confirmation reference is required.');
    reference = reference.trim();
    const record = order.returnRecord;
    if (!record || record.status === 'REQUESTED' || record.kind !== 'CUSTOMER_RETURN') return fail('Receive and inspect a customer return before confirming its refund.', 409);
    if (record.status === 'CLOSED') {
      if (record.refundReference !== reference) fail('Refund already confirmed with a different reference.', 409);
      return { returnRecord: record, replayed: true };
    }
    const returnRecord: ReturnRecord = { ...record, status: 'CLOSED', refundReference: reference, closedAt: new Date().toISOString() };
    order.returnRecord = returnRecord;
    order.updatedAt = new Date();
    return { returnRecord, replayed: false };
  }
}
export const returnWorkflow = new ReturnWorkflowService();
