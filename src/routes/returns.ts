import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config/env.js';
import type { InventoryItem, Order } from '../types/index.js';
import { customerScoring } from '../services/scoring/customerScoring.js';
import { ReturnWorkflowError, returnWorkflow } from '../services/returns/returnWorkflow.js';

const returnItem = z.object({ sku: z.string().trim().min(1).max(128), quantity: z.number().int().positive().safe() }).strict();
const requestSchema = z.object({
  returnId: z.string().trim().min(1).max(128), kind: z.enum(['RTO', 'CUSTOMER_RETURN']),
  reason: z.string().trim().min(1).max(2000), items: z.array(returnItem).min(1).max(100),
  returnShippingFee: z.number().finite().nonnegative().default(0)
}).strict();
const inspectionSchema = z.object({ items: z.array(z.object({ sku: z.string().trim().min(1), restockQuantity: z.number().int().nonnegative().safe() }).strict()).min(1).max(100) }).strict();
const refundSchema = z.object({ reference: z.string().trim().min(1).max(256) }).strict();

export function createReturnRouter(orders: Map<string, Order>, inventory: Map<string, InventoryItem>): Router {
  const router = Router();
  router.use('/orders/:id/returns', (req, res, next) => {
    if (req.get('x-api-key') !== config.API_SECRET_KEY) return res.status(401).json({ error: 'Invalid API key.' });
    if (!orders.has(req.params.id)) return res.status(404).json({ error: 'Order not found.' });
    next();
  });
  router.get('/orders/:id/returns', (req, res) => {
    const order = orders.get(req.params.id);
    if (!order?.returnRecord) return res.status(404).json({ error: 'Return not found.' });
    return res.json({ returnRecord: order.returnRecord });
  });
  router.post('/orders/:id/returns', (req, res, next) => {
    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const order = orders.get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    try {
      const result = returnWorkflow.request(order, parsed.data);
      return res.status(result.replayed ? 200 : 201).json({ order, ...result });
    } catch (error) { next(error); }
  });
  router.post('/orders/:id/returns/receive', (req, res, next) => {
    const parsed = inspectionSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const order = orders.get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    try {
      const result = returnWorkflow.receive(order, inventory, parsed.data);
      if (!result.replayed && result.returnRecord.kind === 'RTO') order.customer.reliabilityScore = customerScoring.evaluateCustomer(order.customer).score;
      return res.json({ order, ...result });
    } catch (error) { next(error); }
  });
  router.post('/orders/:id/returns/refund', (req, res, next) => {
    const parsed = refundSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const order = orders.get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    try { return res.json({ order, ...returnWorkflow.confirmRefund(order, parsed.data.reference) }); }
    catch (error) { next(error); }
  });
  router.use((error: unknown, _req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => {
    if (error instanceof ReturnWorkflowError) return res.status(error.statusCode).json({ error: error.message });
    next(error);
  });
  return router;
}
