import { FeedbackSubmission } from '../../types/index.js';

export class FeedbackRouterService {
  /**
   * Categorizes post-delivery feedback and routes to appropriate internal teams
   */
  public routeFeedback(orderId: string, rating: number, feedbackText: string): FeedbackSubmission {
    const textLower = feedbackText.toLowerCase();

    // Delivery / Logistics keywords
    const logisticsKeywords = ['delivery', 'driver', 'late', 'fast', 'delayed', 'courier', 'مندوب', 'توصيل', 'تأخير', 'سريع'];
    const isLogistics = logisticsKeywords.some(kw => textLower.includes(kw));

    const targetTeam = isLogistics ? 'LOGISTICS_TEAM' : 'PRODUCT_MGMT';

    return {
      orderId,
      rating,
      feedbackText,
      targetTeam
    };
  }
}

export const feedbackRouter = new FeedbackRouterService();
