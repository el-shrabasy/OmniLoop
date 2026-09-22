import { Customer } from '../../types/index.js';

export interface ScoringEvaluation {
  score: number;
  riskTier: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK';
  recommendation: 'AUTO_DISPATCH' | 'STANDARD_CONFIRMATION' | 'REQUIRE_PREPAYMENT';
  reasoning: string[];
}

export class CustomerScoringService {
  /**
   * Calculates customer reliability score from historical behavior
   */
  public evaluateCustomer(customer: Customer): ScoringEvaluation {
    let score = 100;
    const reasoning: string[] = [];

    // Factor 1: Return to Origin (RTO) History
    if (customer.rtoCount > 0) {
      const penalty = customer.rtoCount * 30;
      score -= penalty;
      reasoning.push(`Subtracted ${penalty} points due to ${customer.rtoCount} historical Return-to-Origin (RTO) event(s).`);
    }

    // Factor 2: Delivery Success Ratio
    if (customer.totalOrders > 0) {
      const successRate = customer.successfulDeliveries / customer.totalOrders;
      if (successRate < 0.5) {
        score -= 25;
        reasoning.push(`Low historical delivery success rate (${(successRate * 100).toFixed(0)}%).`);
      } else if (successRate >= 0.8 && customer.totalOrders >= 3) {
        score = Math.min(100, score + 10);
        reasoning.push(`Bonus +10 points for consistent fulfillment loyalty (${customer.successfulDeliveries}/${customer.totalOrders} successful).`);
      }
    } else {
      reasoning.push('First-time customer; initiating baseline verification protocol.');
    }

    // Factor 3: Address & Phone Completeness
    if (!customer.phone || customer.phone.length < 9) {
      score -= 40;
      reasoning.push('Suspicious or incomplete contact phone number.');
    }

    if (!customer.addressLine || customer.addressLine.trim().length < 8) {
      score -= 20;
      reasoning.push('Vague or incomplete physical delivery address.');
    }

    const clampedScore = Math.max(0, Math.min(100, score));

    let riskTier: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK' = 'LOW_RISK';
    let recommendation: 'AUTO_DISPATCH' | 'STANDARD_CONFIRMATION' | 'REQUIRE_PREPAYMENT' = 'STANDARD_CONFIRMATION';

    if (clampedScore >= 80) {
      riskTier = 'LOW_RISK';
      recommendation = customer.totalOrders >= 2 ? 'AUTO_DISPATCH' : 'STANDARD_CONFIRMATION';
    } else if (clampedScore >= 50) {
      riskTier = 'MEDIUM_RISK';
      recommendation = 'STANDARD_CONFIRMATION';
    } else {
      riskTier = 'HIGH_RISK';
      recommendation = 'REQUIRE_PREPAYMENT';
    }

    return {
      score: clampedScore,
      riskTier,
      recommendation,
      reasoning
    };
  }
}

export const customerScoring = new CustomerScoringService();
