export const CUSTOMER_CATEGORIES = [
  "wholesaler",
  "retailer",
  "distributor",
  "processor",
  "exporter",
  "supermarket",
  "direct_consumer",
  "cooperative",
] as const;

export type CustomerCategory = (typeof CUSTOMER_CATEGORIES)[number];

export const CUSTOMER_STATUSES = [
  "active",
  "inactive",
  "credit_hold",
] as const;

export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const QUOTATION_STATUSES = [
  "draft",
  "sent",
  "accepted",
  "converted",
  "rejected",
  "expired",
] as const;

export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export const SALES_ORDER_STATUSES = [
  "draft",
  "pending_approval",
  "approved",
  "dispatched",
  "delivered",
  "cancelled",
] as const;

export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number];

export const INVOICE_STATUSES = [
  "unpaid",
  "partially_paid",
  "paid",
  "void",
] as const;

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const DELIVERY_STATUSES = [
  "scheduled",
  "assigned",
  "dispatched",
  "in_transit",
  "delivered",
  "failed",
  "cancelled",
] as const;

export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const SALES_PAYMENT_METHODS = [
  "bank_transfer",
  "check",
  "cash",
  "card",
  "mobile_money",
  "credit_note",
] as const;

export type SalesPaymentMethod = (typeof SALES_PAYMENT_METHODS)[number];

export function formatSalesLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
