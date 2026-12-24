export const INVENTORY_ITEM_GROUPS = [
  "seeds",
  "fertilizers",
  "pesticides",
  "chemicals",
  "tools",
  "machinery_spare_parts",
  "packaging_materials",
  "harvested_products",
] as const;

export type InventoryItemGroup = (typeof INVENTORY_ITEM_GROUPS)[number];

export const INVENTORY_UNITS = [
  "kg",
  "g",
  "tonnes",
  "lbs",
  "liters",
  "ml",
  "units",
  "bags",
  "boxes",
  "crates",
  "packets",
  "meters",
] as const;

export type InventoryUnit = (typeof INVENTORY_UNITS)[number];

export const INVENTORY_ITEM_STATUSES = [
  "active",
  "inactive",
  "discontinued",
] as const;

export type InventoryItemStatus = (typeof INVENTORY_ITEM_STATUSES)[number];

export const WAREHOUSE_TYPES = [
  "main",
  "field_store",
  "cold_storage",
  "chemical_bunker",
  "grain_silo",
  "machinery_bay",
] as const;

export type WarehouseType = (typeof WAREHOUSE_TYPES)[number];

export const WAREHOUSE_STATUSES = [
  "active",
  "inactive",
  "maintenance",
] as const;

export type WarehouseStatus = (typeof WAREHOUSE_STATUSES)[number];

export const INVENTORY_BATCH_STATUSES = [
  "available",
  "quarantined",
  "expired",
  "depleted",
] as const;

export type InventoryBatchStatus = (typeof INVENTORY_BATCH_STATUSES)[number];

export const INVENTORY_TRANSACTION_TYPES = [
  "stock_in",
  "stock_out",
  "adjustment_in",
  "adjustment_out",
  "transfer_out",
  "transfer_in",
  "cultivation_consumption",
  "goods_receipt",
  "purchase_return",
  "harvest_intake",
  "wastage",
  "sales_dispatch",
  "sales_return",
] as const;

export type InventoryTransactionType =
  (typeof INVENTORY_TRANSACTION_TYPES)[number];

export const INVENTORY_REFERENCE_TYPES = [
  "manual",
  "purchase_order",
  "goods_receipt",
  "cultivation_activity",
  "transfer",
  "stock_adjustment",
  "harvest_batch",
  "wastage_record",
  "quality_inspection",
  "sales_order",
  "delivery",
  "sales_return",
] as const;

export type InventoryReferenceType =
  (typeof INVENTORY_REFERENCE_TYPES)[number];

export const SUPPLIER_CATEGORIES = [
  "seeds",
  "fertilizers",
  "pesticides_chemicals",
  "machinery_parts",
  "packaging",
  "tools_equipment",
  "general",
] as const;

export type SupplierCategory = (typeof SUPPLIER_CATEGORIES)[number];

export const SUPPLIER_STATUSES = [
  "active",
  "inactive",
  "blacklisted",
] as const;

export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];

export const SUPPLIER_PAYMENT_TERMS = [
  "net_15",
  "net_30",
  "net_60",
  "cash_on_delivery",
  "advance",
] as const;

export type SupplierPaymentTerm = (typeof SUPPLIER_PAYMENT_TERMS)[number];

export const PURCHASE_ORDER_DOC_TYPES = [
  "requisition",
  "purchase_order",
] as const;

export type PurchaseOrderDocType = (typeof PURCHASE_ORDER_DOC_TYPES)[number];

export const PURCHASE_ORDER_STATUSES = [
  "draft",
  "requisition_pending",
  "approved",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
  "closed",
] as const;

export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const PAYMENT_METHODS = [
  "bank_transfer",
  "check",
  "cash",
  "card",
  "credit_note",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export function formatInventoryLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
