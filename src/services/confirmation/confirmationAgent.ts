import { Order, VerificationResult } from '../../types/index.js';

export class ConfirmationAgentService {
  /**
   * Evaluates simulated or incoming customer conversational response
   */
  public async processCustomerResponse(
    order: Order,
    incomingMessage: string,
    channel: 'WHATSAPP' | 'VOICE_CALL' | 'TELEGRAM' = 'WHATSAPP'
  ): Promise<VerificationResult> {
    const cleaned = incomingMessage.trim().toLowerCase();

    // Cancellation triggers
    const cancelKeywords = ['cancel', 'stop', 'dont want', 'refund', 'wrong order', 'الغاء', 'مش عايز', 'مش عايزها', 'كنسل'];
    const hasCancel = cancelKeywords.some(kw => cleaned.includes(kw));

    if (hasCancel) {
      return {
        verified: false,
        channel,
        confidenceScore: 0.98,
        reason: 'Customer explicitly requested order cancellation during confirmation.',
        needsHumanEscalation: false
      };
    }

    // Confirmation triggers
    const confirmKeywords = ['yes', 'confirm', 'ok', 'correct', 'send it', 'ايوه', 'تمام', 'أكد', 'موافق', 'ابعت'];
    const hasConfirm = confirmKeywords.some(kw => cleaned.includes(kw));

    if (hasConfirm) {
      // Check if they supplied an address update/landmark
      let confirmedAddress = order.customer.addressLine;
      if (cleaned.includes('near') || cleaned.includes('next to') || cleaned.includes('بجانب') || cleaned.includes('امام')) {
        confirmedAddress += ` [Landmark: ${incomingMessage}]`;
      }

      return {
        verified: true,
        channel,
        confirmedAddress,
        confidenceScore: 0.95,
        reason: 'Customer verified order details and address successfully.',
        needsHumanEscalation: false
      };
    }

    // Ambiguous / Edge Case -> Triggers Human-in-the-Loop (HITL)
    return {
      verified: false,
      channel,
      confidenceScore: 0.40,
      reason: 'Conversational response was ambiguous or requested complex delivery scheduling.',
      needsHumanEscalation: true
    };
  }
}

export const confirmationAgent = new ConfirmationAgentService();
