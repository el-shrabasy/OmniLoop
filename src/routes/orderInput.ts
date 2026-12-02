import { z } from 'zod';

const money = z.number().finite().nonnegative().max(1_000_000_000).multipleOf(0.01);
const count = z.number().int().nonnegative().safe();
export const orderInput = z.object({
  customer: z.object({
    id: z.string().min(1), fullName: z.string().min(1), phone: z.string().min(1), email: z.string().optional(),
    addressLine: z.string().min(1), city: z.string().min(1), zoneId: z.string().min(1),
    reliabilityScore: z.number().int().min(0).max(100), totalOrders: count, successfulDeliveries: count, rtoCount: count
  }),
  items: z.array(z.object({
    sku: z.string().trim().min(1), title: z.string().min(1), quantity: z.number().int().positive().max(1_000_000),
    unitPrice: money, cogsUnit: money
  })).min(1).max(100),
  shippingFee: money.default(10), adSpendAllocated: money.default(8), targetZone: z.string().min(1).default('Zone-3')
});
