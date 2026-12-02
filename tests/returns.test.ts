import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { app } from '../src/server.js';
import { config } from '../src/config/env.js';

let server: Server;
let base: string;
beforeAll(async () => {
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test server');
  base = `http://127.0.0.1:${address.port}/api`;
});
afterAll(() => new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve())));
async function request(path: string, body?: unknown, authenticated = true) {
  const res = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(authenticated ? { 'x-api-key': config.API_SECRET_KEY } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  return { status: res.status, body: res.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : { error: text } };
}
async function dispatched() {
  const created = await request('/orders', {
    customer: { id: 'cust-return', fullName: 'Test Customer', phone: '+201012345678', addressLine: 'Building 45, Cairo', city: 'Cairo', zoneId: 'Zone-3', reliabilityScore: 100, totalOrders: 4, successfulDeliveries: 4, rtoCount: 0 },
    items: [{ sku: 'SCRUB-NAVY-L', title: 'Scrubs', quantity: 2, unitPrice: 45, cogsUnit: 15 }], shippingFee: 10, adSpendAllocated: 8
  });
  const id: string = created.body.order.id;
  await request(`/orders/${id}/confirm`, { customerMessage: 'Yes' });
  await request(`/orders/${id}/dispatch`, {});
  return id;
}
const start = (returnId: string, kind = 'RTO', quantity = 2) => ({ returnId, kind, reason: 'Unwanted item', items: [{ sku: 'SCRUB-NAVY-L', quantity }], returnShippingFee: 7 });
const inspection = { items: [{ sku: 'SCRUB-NAVY-L', restockQuantity: 1 }] };

describe('return workflow over HTTP', () => {
  it('rejects invalid source order money before it can become a refund liability', async () => {
    const customer = { id: 'cust-invalid', fullName: 'Test', phone: '+201012345678', addressLine: 'Cairo address', city: 'Cairo', zoneId: '3', reliabilityScore: 100, totalOrders: 0, successfulDeliveries: 0, rtoCount: 0 };
    for (const unitPrice of [-1, 0.001, '45']) {
      const response = await request('/orders', { customer, items: [{ sku: 'A', title: 'A', quantity: 1, unitPrice, cogsUnit: 15 }] });
      expect(response.status).toBe(400);
    }
  });

  it('receives an RTO once, records damaged COGS and rejects conflicting retries', async () => {
    const id = await dispatched();
    expect((await request(`/orders/${id}/returns`, start('rto-1'), false)).status).toBe(401);
    const started = await request(`/orders/${id}/returns`, start('rto-1'));
    expect(started.status).toBe(201);
    expect(started.body.order.status).toBe('RETURN_REQUESTED');
    const repeat = await request(`/orders/${id}/returns`, start('rto-1'));
    expect(repeat.status).toBe(200);
    expect((await request(`/orders/${id}/returns`, start('different'))).status).toBe(409);
    const received = await request(`/orders/${id}/returns/receive`, inspection);
    expect(received.status).toBe(200);
    expect(received.body.order.status).toBe('RETURNED_TO_ORIGIN');
    expect(received.body.order.customer.rtoCount).toBe(1);
    expect(received.body.returnRecord.status).toBe('CLOSED');
    const again = await request(`/orders/${id}/returns/receive`, inspection);
    expect(again.body.order.customer.rtoCount).toBe(1);
    expect(again.body.inventoryUpdates).toEqual([]);
    expect((await request(`/orders/${id}/returns/receive`, { items: [{ sku: 'SCRUB-NAVY-L', restockQuantity: 2 }] })).status).toBe(409);
    const fin = (await request(`/orders/${id}/financials`)).body.financials;
    expect(fin.grossRevenue).toBe(0);
    expect(fin.totalCogs).toBe(15);
    expect(fin.rtoSunkCost).toBe(7);
    expect(fin.netProfit).toBe(-43.5); // 10 outbound + 7 return + 3.5 packaging + 8 ads + 15 damaged COGS
    for (const [path, body] of [['confirm', { customerMessage: 'Yes' }], ['zone-update', { newZone: 'Zone-3', waypointNumber: 3 }], ['feedback', { rating: 5, feedbackText: 'Good' }]] satisfies [string, unknown][]) {
      expect((await request(`/orders/${id}/${path}`, body)).status).toBe(409);
    }
  });

  it('supports a partial customer return with inspection before refund confirmation', async () => {
    const id = await dispatched();
    expect((await request(`/orders/${id}/returns`, start('customer-1', 'CUSTOMER_RETURN', 1))).status).toBe(409);
    await request(`/orders/${id}/feedback`, { rating: 4, feedbackText: 'size' });
    expect((await request(`/orders/${id}/returns`, start('customer-1', 'CUSTOMER_RETURN', 1))).status).toBe(201);
    expect((await request(`/orders/${id}/returns/refund`, { reference: 'bank-1' })).status).toBe(409);
    const received = await request(`/orders/${id}/returns/receive`, inspection);
    expect(received.body.returnRecord.refundAmount).toBe(45);
    expect(received.body.returnRecord.status).toBe('RECEIVED');
    expect(received.body.order.customer.rtoCount).toBe(0);
    const fin = (await request(`/orders/${id}/financials`)).body.financials;
    expect(fin.grossRevenue).toBe(45);
    expect(fin.totalCogs).toBe(15);
    expect(fin.netProfit).toBe(1.5);
    expect(fin.marginPercentage).toBe(3.33);
    expect((await request(`/orders/${id}/returns/refund`, { reference: '' })).status).toBe(400);
    const closed = await request(`/orders/${id}/returns/refund`, { reference: 'bank-1' });
    expect(closed.body.returnRecord.status).toBe('CLOSED');
    expect((await request(`/orders/${id}/returns/refund`, { reference: 'bank-1' })).status).toBe(200);
    expect((await request(`/orders/${id}/returns/refund`, { reference: 'bank-2' })).status).toBe(409);
  });

  it('rejects bad quantities, unknown variants and incomplete inspections without altering the request', async () => {
    const id = await dispatched();
    for (const quantity of [0, -1, 0.5, 3]) {
      expect((await request(`/orders/${id}/returns`, start('bad', 'RTO', quantity))).status).toBe(400);
    }
    expect((await request(`/orders/${id}/returns`, { ...start('bad'), items: [{ sku: 'WRONG', quantity: 2 }] })).status).toBe(400);
    expect((await request(`/orders/${id}/returns`, { ...start('bad'), returnShippingFee: -1 })).status).toBe(400);
    expect((await request(`/orders/${id}/returns`, start('valid'))).status).toBe(201);
    expect((await request(`/orders/${id}/returns/receive`, { items: [] })).status).toBe(400);
    expect((await request(`/orders/${id}/returns/receive`, { items: [{ sku: 'SCRUB-NAVY-L', restockQuantity: 3 }] })).status).toBe(400);
    const record = await request(`/orders/${id}/returns`);
    expect(record.body.returnRecord.status).toBe('REQUESTED');
  });
});
