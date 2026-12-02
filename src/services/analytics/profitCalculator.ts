import { FinancialMetrics, Order } from '../../types/index.js';

export class ProfitCalculatorService {
  /**
   * Calculates dynamic real-time net margin and profitability metrics for an order
   */
  public calculateOrderProfit(order: Order): FinancialMetrics {
    let netProfit = 0;
    const receipt = order.returnRecord && order.returnRecord.status !== 'REQUESTED' ? order.returnRecord : undefined;
    const totalCogs = order.cogsTotal - (receipt?.recoveredCogs ?? 0);
    const grossRevenue = order.status === 'RETURNED_TO_ORIGIN' ? 0 : order.totalRevenue - (receipt?.refundAmount ?? 0);
    const totalExpenses = totalCogs + order.shippingFee + order.packagingCost + order.adSpendAllocated;

    if (receipt) {
      netProfit = grossRevenue - totalExpenses - order.rtoSunkCost;
    } else if (order.status === 'DELIVERED') {
      netProfit = order.totalRevenue - totalExpenses;
    } else if (order.status === 'RETURNED_TO_ORIGIN') {
      // In RTO, two-way shipping + packaging + wasted ad spend are lost
      const rtoPenalties = order.shippingFee + order.rtoSunkCost + order.packagingCost + order.adSpendAllocated;
      netProfit = -rtoPenalties;
    } else if (order.status === 'CANCELED') {
      // Early cancellation before packing/dispatch incurs $0 shipping or packaging loss!
      netProfit = -order.adSpendAllocated;
    } else {
      // In-transit / pending: projected margin
      netProfit = order.totalRevenue - totalExpenses;
    }

    const marginPercentage = grossRevenue > 0
      ? Number(((netProfit / grossRevenue) * 100).toFixed(2))
      : 0;

    return {
      orderNumber: order.orderNumber,
      grossRevenue,
      totalCogs,
      shippingFee: order.shippingFee,
      packagingCost: order.packagingCost,
      adSpend: order.adSpendAllocated,
      rtoSunkCost: order.rtoSunkCost,
      netProfit: Number(netProfit.toFixed(2)),
      marginPercentage
    };
  }
}

export const profitCalculator = new ProfitCalculatorService();
