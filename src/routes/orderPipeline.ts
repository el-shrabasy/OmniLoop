import { Router, Request, Response } from 'express';
import { customerScoring } from '../services/scoring/customerScoring.js';
import { confirmationAgent } from '../services/confirmation/confirmationAgent.js';
import { carrierDispatch } from '../services/dispatch/carrierDispatch.js';
import { zoneTracker } from '../services/tracking/zoneTracker.js';
import { procurementAgent } from '../services/procurement/procurementAgent.js';
import { telegramHitl } from '../services/hitl/telegramEscalation.js';
import { feedbackRouter } from '../services/feedback/feedbackRouter.js';
import { profitCalculator } from '../services/analytics/profitCalculator.js';
import { Order, InventoryItem } from '../types/index.js';

export const orderRouter = Router();

// In-memory state for demonstration / quick local testing
const activeOrders = new Map<string, Order>();
const inventoryStore = new Map<string, InventoryItem>();

// Seed sample medical uniform SKU (as detailed in graduation project proposal)
inventoryStore.set('SCRUB-NAVY-L', {
  sku: 'SCRUB-NAVY-L',
  title: 'Classic Medical Scrub Set - Navy Blue / L',
  variantDetails: { color: 'Navy Blue', size: 'L' },
  unitCost: 15.00,
  retailPrice: 45.00,
  currentStock: 18,
  reorderThreshold: 25,
  standardBatchQty: 100,
  factoryLeadTimeDays: 5,
  factoryEmail: 'apparel-factory@textiles.com'
});

/**
 * 1. Order Ingestion & Customer Scoring Endpoint
 */
orderRouter.post('/orders', (req: Request, res: Response) => {
  const { customer, items, shippingFee = 10, adSpendAllocated = 8, targetZone = 'Zone-3' } = req.body;

  if (!customer || !items || !Array.isArray(items)) {
    return res.status(400).json({ error: 'Invalid payload: customer and items array required.' });
  }

  const scoringResult = customerScoring.evaluateCustomer(customer);
  const totalRevenue = items.reduce((acc: number, item: any) => acc + (item.unitPrice * item.quantity), 0);
  const cogsTotal = items.reduce((acc: number, item: any) => acc + (item.cogsUnit * item.quantity), 0);
  const orderNumber = `ORD-${Date.now().toString().slice(-5)}`;

  const order: Order = {
    id: `ord_${Date.now()}`,
    orderNumber,
    customer,
    items,
    status: 'PENDING_VERIFICATION',
    totalRevenue,
    cogsTotal,
    shippingFee,
    packagingCost: 3.50,
    adSpendAllocated,
    rtoSunkCost: 0,
    targetZone,
    earlyWarningSent: false,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  activeOrders.set(order.id, order);

  return res.status(201).json({
    message: 'Order received and customer scored successfully.',
    order,
    scoringResult
  });
});

/**
 * 2. Conversational Confirmation Endpoint
 */
orderRouter.post('/orders/:id/confirm', async (req: Request, res: Response) => {
  const order = activeOrders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const { customerMessage = 'Yes, confirmed!', channel = 'WHATSAPP' } = req.body;
  const result = await confirmationAgent.processCustomerResponse(order, customerMessage, channel);

  if (result.needsHumanEscalation) {
    const escalation = telegramHitl.escalateToHumanOps(
      order,
      result.reason || 'Ambiguous verification response',
      customerMessage,
      'MEDIUM'
    );
    return res.json({
      status: 'ESCALATED_TO_HITL',
      verification: result,
      escalation
    });
  }

  if (result.verified) {
    order.status = 'CONFIRMED';
    if (result.confirmedAddress) {
      order.customer.addressLine = result.confirmedAddress;
    }
  } else {
    order.status = 'CANCELED';
  }

  order.updatedAt = new Date();
  return res.json({ order, verification: result });
});

/**
 * 3. Warehouse Dispatch & Waybill Generation Endpoint
 */
orderRouter.post('/orders/:id/dispatch', async (req: Request, res: Response) => {
  const order = activeOrders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  if (order.status !== 'CONFIRMED') {
    return res.status(400).json({ error: `Cannot dispatch order with status: ${order.status}` });
  }

  const dispatch = await carrierDispatch.dispatchToCarrier(order);
  order.status = 'DISPATCHED';
  order.trackingNumber = dispatch.trackingNumber;
  order.updatedAt = new Date();

  return res.json({ order, dispatch });
});

/**
 * 4. Waypoint & Dynamic Zone Tracking Endpoint (Early Warning)
 */
orderRouter.post('/orders/:id/zone-update', (req: Request, res: Response) => {
  const order = activeOrders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const { newZone, waypointNumber } = req.body;
  const zoneResult = zoneTracker.updateCourierZone(order, newZone, Number(waypointNumber));

  order.status = 'IN_TRANSIT';
  order.updatedAt = new Date();

  return res.json({ order, zoneResult });
});

/**
 * 5. Delivery Feedback Submission Endpoint
 */
orderRouter.post('/orders/:id/feedback', (req: Request, res: Response) => {
  const order = activeOrders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const { rating, feedbackText } = req.body;
  const routedFeedback = feedbackRouter.routeFeedback(order.id, Number(rating), feedbackText);

  order.status = 'DELIVERED';
  order.customer.successfulDeliveries += 1;
  order.updatedAt = new Date();

  return res.json({ order, feedback: routedFeedback });
});

/**
 * 6. Autonomous SKU Inventory Restock Check
 */
orderRouter.post('/inventory/:sku/check-restock', (req: Request, res: Response) => {
  const item = inventoryStore.get(req.params.sku);
  if (!item) return res.status(404).json({ error: 'SKU not found in inventory catalog.' });

  const { averageDailyVelocity = 6 } = req.body;
  const restockReport = procurementAgent.evaluateInventoryLevel(item, Number(averageDailyVelocity));

  return res.json({ restockReport });
});

/**
 * 7. Real-Time Net Profit & Unit Economics
 */
orderRouter.get('/orders/:id/financials', (req: Request, res: Response) => {
  const order = activeOrders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const financials = profitCalculator.calculateOrderProfit(order);
  return res.json({ financials });
});
