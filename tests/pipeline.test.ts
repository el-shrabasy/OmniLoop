import { describe, it, expect } from 'vitest';
import { customerScoring } from '../src/services/scoring/customerScoring.js';
import { confirmationAgent } from '../src/services/confirmation/confirmationAgent.js';
import { carrierDispatch } from '../src/services/dispatch/carrierDispatch.js';
import { zoneTracker } from '../src/services/tracking/zoneTracker.js';
import { procurementAgent } from '../src/services/procurement/procurementAgent.js';
import { telegramHitl } from '../src/services/hitl/telegramEscalation.js';
import { feedbackRouter } from '../src/services/feedback/feedbackRouter.js';
import { profitCalculator } from '../src/services/analytics/profitCalculator.js';
import { Customer, Order, InventoryItem } from '../src/types/index.js';

describe('OmniLoop End-to-End Operational Lifecycle (Medical Scrubs)', () => {
  const sampleCustomer: Customer = {
    id: 'cust_01',
    fullName: 'Dr. Sarah Mansour',
    phone: '+201012345678',
    addressLine: 'Building 45, Street 90, New Cairo',
    city: 'Cairo',
    zoneId: 'Zone-3',
    reliabilityScore: 90,
    totalOrders: 4,
    successfulDeliveries: 4,
    rtoCount: 0
  };

  const sampleOrder: Order = {
    id: 'ord_med_01',
    orderNumber: 'ORD-SCRUB-101',
    customer: sampleCustomer,
    items: [
      {
        sku: 'SCRUB-NAVY-L',
        title: 'Classic Medical Scrub Set - Navy Blue / L',
        quantity: 2,
        unitPrice: 45.00,
        cogsUnit: 15.00
      }
    ],
    status: 'PENDING_VERIFICATION',
    totalRevenue: 90.00,
    cogsTotal: 30.00,
    shippingFee: 10.00,
    packagingCost: 4.00,
    adSpendAllocated: 12.00,
    rtoSunkCost: 0,
    targetZone: 'Zone-3',
    earlyWarningSent: false,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  it('Step 1: Successfully evaluates customer scoring and reliability tier', () => {
    const score = customerScoring.evaluateCustomer(sampleCustomer);
    expect(score.score).toBeGreaterThanOrEqual(80);
    expect(score.riskTier).toBe('LOW_RISK');
    expect(score.recommendation).toBe('AUTO_DISPATCH');
  });

  it('Step 2: AI Confirmation Agent successfully validates order & extracts landmarks', async () => {
    const confirmation = await confirmationAgent.processCustomerResponse(
      sampleOrder,
      'Yes, confirmed! Please deliver near Arabella Plaza',
      'WHATSAPP'
    );
    expect(confirmation.verified).toBe(true);
    expect(confirmation.needsHumanEscalation).toBe(false);
    expect(confirmation.confirmedAddress).toContain('Arabella Plaza');
  });

  it('Step 2 (Alternate): Ambiguous response triggers Human-in-the-Loop escalation', async () => {
    const ambiguous = await confirmationAgent.processCustomerResponse(
      sampleOrder,
      'I might travel this week, can I pay in crypto later?',
      'WHATSAPP'
    );
    expect(ambiguous.verified).toBe(false);
    expect(ambiguous.needsHumanEscalation).toBe(true);

    const escalation = telegramHitl.escalateToHumanOps(sampleOrder, 'Payment and travel ambiguity', 'customer message');
    expect(escalation.actionButtons.length).toBe(3);
    expect(escalation.telegramMessage).toContain('OmniLoop HITL Alert');
  });

  it('Step 3: Dispatches confirmed order to carrier and generates tracking waybill', async () => {
    const dispatch = await carrierDispatch.dispatchToCarrier(sampleOrder, 'Bosta Express');
    expect(dispatch.success).toBe(true);
    expect(dispatch.trackingNumber).toContain('ORD-SCRUB-101');
    expect(dispatch.waybillUrl).toBeDefined();
  });

  it('Step 4: Triggers dynamic zone early warning notification when courier enters local sector', () => {
    const zoneUpdate = zoneTracker.updateCourierZone(sampleOrder, 'Zone-3', 3);
    expect(zoneUpdate.earlyWarningTriggered).toBe(true);
    expect(sampleOrder.earlyWarningSent).toBe(true);
    expect(zoneUpdate.notificationMessage).toContain('Early Arrival Notice');
  });

  it('Step 5: Accurately categorizes and routes post-delivery feedback', () => {
    const deliveryFeedback = feedbackRouter.routeFeedback(sampleOrder.id, 5, 'Fast courier and very polite driver');
    expect(deliveryFeedback.targetTeam).toBe('LOGISTICS_TEAM');

    const productFeedback = feedbackRouter.routeFeedback(sampleOrder.id, 4, 'Material is breathable and premium quality');
    expect(productFeedback.targetTeam).toBe('PRODUCT_MGMT');
  });

  it('Step 6: Autonomous procurement agent identifies low inventory and issues factory PO', () => {
    const scrubItem: InventoryItem = {
      sku: 'SCRUB-NAVY-L',
      title: 'Classic Medical Scrub Set - Navy Blue / L',
      variantDetails: { color: 'Navy Blue', size: 'L' },
      unitCost: 15.00,
      retailPrice: 45.00,
      currentStock: 12,
      reorderThreshold: 25,
      standardBatchQty: 100,
      factoryLeadTimeDays: 5,
      factoryEmail: 'apparel-factory@textiles.com'
    };

    const restock = procurementAgent.evaluateInventoryLevel(scrubItem, 6);
    expect(restock.isRestockNeeded).toBe(true);
    expect(restock.generatedPO).toBeDefined();
    expect(restock.generatedPO?.quantity).toBe(100);
    expect(restock.generatedPO?.totalAmount).toBe(1500.00);
  });

  it('Step 7: Calculates real-time net margin and financial unit economics', () => {
    sampleOrder.status = 'DELIVERED';
    const financials = profitCalculator.calculateOrderProfit(sampleOrder);
    // Revenue: 90 - (COGS: 30 + Shipping: 10 + Packaging: 4 + AdSpend: 12) = 90 - 56 = 34
    expect(financials.grossRevenue).toBe(90.00);
    expect(financials.netProfit).toBe(34.00);
    expect(financials.marginPercentage).toBe(37.78);
  });
});
