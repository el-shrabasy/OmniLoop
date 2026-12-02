import type { ReturnRecord } from '../services/returns/returnWorkflow.js';

export type OrderStatus =
  | 'PENDING_VERIFICATION'
  | 'CONFIRMED'
  | 'PACKING'
  | 'DISPATCHED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'RETURN_REQUESTED'
  | 'RETURNED'
  | 'RETURNED_TO_ORIGIN'
  | 'CANCELED';

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  addressLine: string;
  city: string;
  zoneId: string;
  reliabilityScore: number; // 0 to 100
  totalOrders: number;
  successfulDeliveries: number;
  rtoCount: number;
}

export interface OrderItem {
  sku: string;
  title: string;
  quantity: number;
  unitPrice: number;
  cogsUnit: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customer: Customer;
  items: OrderItem[];
  status: OrderStatus;
  totalRevenue: number;
  cogsTotal: number;
  shippingFee: number;
  packagingCost: number;
  adSpendAllocated: number;
  rtoSunkCost: number;
  returnRecord?: ReturnRecord;
  courierId?: string;
  trackingNumber?: string;
  currentZone?: string;
  targetZone: string;
  earlyWarningSent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface VerificationResult {
  verified: boolean;
  channel: 'VOICE_CALL' | 'WHATSAPP' | 'TELEGRAM';
  confirmedAddress?: string;
  customerNotes?: string;
  confidenceScore: number; // 0.0 to 1.0
  reason?: string;
  needsHumanEscalation: boolean;
}

export interface HitlTicket {
  id: string;
  orderId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  reason: string;
  transcript: string;
  isResolved: boolean;
  resolutionNotes?: string;
  resolvedBy?: string;
  createdAt: Date;
}

export interface InventoryItem {
  sku: string;
  title: string;
  variantDetails: {
    color?: string;
    size?: string;
    model?: string;
  };
  unitCost: number;
  retailPrice: number;
  currentStock: number;
  reorderThreshold: number;
  standardBatchQty: number;
  factoryLeadTimeDays: number;
  factoryEmail: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  sku: string;
  quantity: number;
  unitCost: number;
  totalAmount: number;
  factoryEmail: string;
  status: 'DISPATCHED_TO_FACTORY' | 'ACKNOWLEDGED' | 'FULFILLED';
  dispatchedAt: Date;
}

export interface FeedbackSubmission {
  orderId: string;
  rating: number; // 1 to 5
  feedbackText: string;
  targetTeam: 'LOGISTICS_TEAM' | 'PRODUCT_MGMT';
}

export interface FinancialMetrics {
  orderNumber: string;
  grossRevenue: number;
  totalCogs: number;
  shippingFee: number;
  packagingCost: number;
  adSpend: number;
  rtoSunkCost: number;
  netProfit: number;
  marginPercentage: number;
}
