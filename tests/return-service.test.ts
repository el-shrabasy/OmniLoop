import { describe, expect, it } from 'vitest';
import { returnWorkflow } from '../src/services/returns/returnWorkflow.js';
import type { InventoryItem, Order } from '../src/types/index.js';

function fixture() {
  const order: Order = {
    id: 'ord', orderNumber: 'ORD', status: 'DISPATCHED',
    customer: { id: 'c', fullName: 'Test', phone: '01234567890', addressLine: 'Cairo address', city: 'Cairo', zoneId: '3', reliabilityScore: 100, totalOrders: 1, successfulDeliveries: 0, rtoCount: 0 },
    items: [{ sku: 'A', title: 'A', quantity: 2, unitPrice: 45, cogsUnit: 15 }, { sku: 'B', title: 'B', quantity: 1, unitPrice: 20, cogsUnit: 5 }],
    totalRevenue: 110, cogsTotal: 35, shippingFee: 10, packagingCost: 3, adSpendAllocated: 5, rtoSunkCost: 0, targetZone: '3', earlyWarningSent: false, createdAt: new Date(), updatedAt: new Date()
  };
  const inventory = new Map<string, InventoryItem>(['A', 'B'].map(sku => [sku, { sku, title: sku, variantDetails: {}, unitCost: 15, retailPrice: 45, currentStock: 5, reorderThreshold: 2, standardBatchQty: 10, factoryLeadTimeDays: 2, factoryEmail: 'factory@example.com' }]));
  return { order, inventory };
}
const request = { returnId: 'r-1', kind: 'RTO', reason: 'Refused delivery', items: [{ sku: 'A', quantity: 2 }, { sku: 'B', quantity: 1 }], returnShippingFee: 5 } satisfies Parameters<typeof returnWorkflow.request>[1];
const inspection = { items: [{ sku: 'A', restockQuantity: 2 }, { sku: 'B', restockQuantity: 1 }] };

describe('atomic return inspection', () => {
  it('does not restore any SKU if a later inventory item is missing', () => {
    const { order, inventory } = fixture();
    returnWorkflow.request(order, request);
    inventory.delete('B');
    expect(() => returnWorkflow.receive(order, inventory, inspection)).toThrow('Missing or invalid inventory');
    expect(inventory.get('A')?.currentStock).toBe(5);
    expect(order.returnRecord?.status).toBe('REQUESTED');
    expect(order.customer.rtoCount).toBe(0);
    expect(order.status).toBe('RETURN_REQUESTED');
  });
  it('restores every SKU once regardless of item order in a duplicate event', () => {
    const { order, inventory } = fixture();
    returnWorkflow.request(order, request);
    returnWorkflow.receive(order, inventory, inspection);
    returnWorkflow.receive(order, inventory, { items: [...inspection.items].reverse() });
    returnWorkflow.request(order, { ...request, items: [...request.items].reverse() });
    expect(inventory.get('A')?.currentStock).toBe(7);
    expect(inventory.get('B')?.currentStock).toBe(6);
    expect(order.customer.rtoCount).toBe(1);
  });
  it('rejects duplicate SKUs and a partial RTO', () => {
    const { order } = fixture();
    expect(() => returnWorkflow.request(order, { ...request, items: [{ sku: 'A', quantity: 1 }, { sku: 'A', quantity: 1 }] })).toThrow('Each SKU');
    expect(() => returnWorkflow.request(order, { ...request, items: [{ sku: 'A', quantity: 1 }] })).toThrow('RTO must include all');
    expect(order.returnRecord).toBeUndefined();
  });
});
