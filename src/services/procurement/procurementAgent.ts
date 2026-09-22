import { InventoryItem, PurchaseOrder } from '../../types/index.js';

export interface RestockCheckResult {
  sku: string;
  isRestockNeeded: boolean;
  currentStock: number;
  threshold: number;
  generatedPO?: PurchaseOrder;
  reason: string;
}

export class AutonomousProcurementAgent {
  /**
   * Evaluates inventory levels and automatically generates Factory Purchase Orders
   */
  public evaluateInventoryLevel(
    item: InventoryItem,
    averageDailyVelocity = 5
  ): RestockCheckResult {
    const safetyBuffer = 10;
    const dynamicReorderPoint = (averageDailyVelocity * item.factoryLeadTimeDays) + safetyBuffer;
    const effectiveThreshold = Math.max(item.reorderThreshold, dynamicReorderPoint);

    if (item.currentStock <= effectiveThreshold) {
      const poNumber = `PO-${item.sku}-${Date.now().toString().slice(-6)}`;
      const orderQty = item.standardBatchQty;
      const totalAmount = orderQty * item.unitCost;

      const generatedPO: PurchaseOrder = {
        id: `po_uuid_${Date.now()}`,
        poNumber,
        sku: item.sku,
        quantity: orderQty,
        unitCost: item.unitCost,
        totalAmount,
        factoryEmail: item.factoryEmail,
        status: 'DISPATCHED_TO_FACTORY',
        dispatchedAt: new Date()
      };

      return {
        sku: item.sku,
        isRestockNeeded: true,
        currentStock: item.currentStock,
        threshold: effectiveThreshold,
        generatedPO,
        reason: `Current stock (${item.currentStock}) breached safety threshold (${effectiveThreshold}). Autonomous PO issued to factory.`
      };
    }

    return {
      sku: item.sku,
      isRestockNeeded: false,
      currentStock: item.currentStock,
      threshold: effectiveThreshold,
      reason: `Healthy inventory level (${item.currentStock} units available).`
    };
  }
}

export const procurementAgent = new AutonomousProcurementAgent();
