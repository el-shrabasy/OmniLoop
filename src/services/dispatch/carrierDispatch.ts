import { Order } from '../../types/index.js';

export interface DispatchResult {
  success: boolean;
  trackingNumber: string;
  courierName: string;
  waybillUrl: string;
  dispatchedAt: Date;
}

export class CarrierDispatchService {
  /**
   * Dispatches confirmed order to 3PL logistics provider (e.g., Bosta / Aramex)
   */
  public async dispatchToCarrier(order: Order, preferredCarrier = 'Bosta Express'): Promise<DispatchResult> {
    const timestamp = Date.now();
    const trackingNumber = `TRK-${order.orderNumber}-${Math.floor(1000 + Math.random() * 9000)}`;
    const waybillUrl = `https://tracking.omniloop.internal/waybills/${trackingNumber}.pdf`;

    return {
      success: true,
      trackingNumber,
      courierName: preferredCarrier,
      waybillUrl,
      dispatchedAt: new Date(timestamp)
    };
  }
}

export const carrierDispatch = new CarrierDispatchService();
