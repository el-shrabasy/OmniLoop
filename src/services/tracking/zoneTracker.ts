import { Order } from '../../types/index.js';

export interface ZoneUpdateResult {
  orderNumber: string;
  previousZone?: string;
  currentZone: string;
  targetZone: string;
  earlyWarningTriggered: boolean;
  notificationMessage?: string;
}

export class ZoneTrackerService {
  /**
   * Tracks courier waypoint updates and evaluates early warning triggers
   */
  public updateCourierZone(
    order: Order,
    newZone: string,
    courierWaypointNumber: number // e.g. 1 to 5
  ): ZoneUpdateResult {
    const previousZone = order.currentZone;
    order.currentZone = newZone;

    // Trigger proactive alert when reaching waypoint 3 or entering target quadrant
    let earlyWarningTriggered = false;
    let notificationMessage: string | undefined = undefined;

    if (!order.earlyWarningSent && (courierWaypointNumber >= 3 || newZone === order.targetZone)) {
      earlyWarningTriggered = true;
      order.earlyWarningSent = true;

      notificationMessage = 
        `🚨 Early Arrival Notice: Hello ${order.customer.fullName}! ` +
        `Your courier is now in your local sector (${newZone}) and ~2-3 stops away. ` +
        `Please be ready for delivery at ${order.customer.addressLine}.`;
    }

    return {
      orderNumber: order.orderNumber,
      previousZone,
      currentZone: newZone,
      targetZone: order.targetZone,
      earlyWarningTriggered,
      notificationMessage
    };
  }
}

export const zoneTracker = new ZoneTrackerService();
