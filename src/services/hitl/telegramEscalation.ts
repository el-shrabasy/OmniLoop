import { HitlTicket, Order } from '../../types/index.js';

export interface EscalationPayload {
  ticket: HitlTicket;
  telegramMessage: string;
  actionButtons: string[];
}

export class TelegramHitlService {
  /**
   * Escalates an anomalous or low-confidence event to human operations
   */
  public escalateToHumanOps(
    order: Order,
    reason: string,
    transcript: string,
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'HIGH'
  ): EscalationPayload {
    const ticket: HitlTicket = {
      id: `hitl_${Date.now()}`,
      orderId: order.id,
      severity,
      reason,
      transcript,
      isResolved: false,
      createdAt: new Date()
    };

    const telegramMessage = 
      `🚨 *[OmniLoop HITL Alert - ${severity}]*\n` +
      `📦 *Order:* ${order.orderNumber}\n` +
      `👤 *Customer:* ${order.customer.fullName} (${order.customer.phone})\n` +
      `📍 *Address:* ${order.customer.addressLine}\n` +
      `⚠️ *Reason:* ${reason}\n\n` +
      `💬 *Transcript:*\n_${transcript}_\n\n` +
      `*Action Required:* Please review and resolve in the admin console.`;

    const actionButtons = ['[✅ Approve & Pack]', '[📅 Reschedule Delivery]', '[❌ Cancel Order]'];

    return {
      ticket,
      telegramMessage,
      actionButtons
    };
  }
}

export const telegramHitl = new TelegramHitlService();
