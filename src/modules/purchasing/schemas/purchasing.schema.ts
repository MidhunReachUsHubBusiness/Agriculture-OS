import { z } from "zod";
import {
  emailSchema,
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import {
  PAYMENT_METHODS,
  PURCHASE_ORDER_DOC_TYPES,
  PURCHASE_ORDER_STATUSES,
  SUPPLIER_CATEGORIES,
  SUPPLIER_PAYMENT_TERMS,
  SUPPLIER_STATUSES,
} from "@/modules/inventory/constants/inventory.constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalEmail = z
  .union([emailSchema, z.literal(""), z.null()])
  .optional();

const optionalObjectId = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  objectIdSchema.nullable().optional()
);

const optionalDate = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.date().nullable().optional()
);

export const supplierPayloadSchema = z.object({
  name: nonEmptyStringSchema("Supplier name", 160),
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  category: z.enum(SUPPLIER_CATEGORIES).default("general"),
  status: z.enum(SUPPLIER_STATUSES).default("active"),
  contactName: optionalText(120),
  email: optionalEmail,
  phone: optionalText(40),
  website: optionalText(300),
  taxId: optionalText(80),
  paymentTerms: z.enum(SUPPLIER_PAYMENT_TERMS).default("net_30"),
  address: z
    .object({
      line1: optionalText(160),
      city: optionalText(80),
      state: optionalText(80),
      postalCode: optionalText(30),
      country: optionalText(80),
    })
    .default({}),
  notes: optionalNotesSchema,
});

export const purchaseOrderLineInputSchema = z.object({
  itemId: objectIdSchema,
  orderedQuantity: z.coerce
    .number()
    .finite()
    .positive("Ordered quantity must be > 0"),
  unitPrice: z.coerce.number().finite().min(0, "Unit price cannot be negative"),
  notes: optionalText(500),
});

export const purchaseOrderPayloadSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  documentType: z.enum(PURCHASE_ORDER_DOC_TYPES).default("purchase_order"),
  initialStatus: z
    .enum(["draft", "requisition_pending", "ordered"])
    .default("ordered"),
  supplierId: objectIdSchema,
  warehouseId: objectIdSchema,
  orderDate: z.coerce.date(),
  expectedDeliveryDate: optionalDate,
  taxAmount: z.coerce.number().finite().min(0).default(0),
  items: z
    .array(purchaseOrderLineInputSchema)
    .min(1, "Add at least one line item to the purchase order"),
  notes: optionalNotesSchema,
});

export const goodsReceiptLineInputSchema = z.object({
  purchaseOrderItemId: objectIdSchema,
  quantityReceived: z.coerce
    .number()
    .finite()
    .positive("Received quantity must be > 0"),
  batchNumber: z
    .string()
    .trim()
    .min(1, "Batch number is required")
    .max(80)
    .transform((s) => s.toUpperCase()),
  expiryDate: optionalDate,
  unitCost: z.coerce.number().finite().min(0).optional(),
});

export const goodsReceiptPayloadSchema = z.object({
  receiptNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  purchaseOrderId: objectIdSchema,
  receivedDate: z.coerce.date(),
  deliveryNoteNumber: optionalText(80),
  items: z
    .array(goodsReceiptLineInputSchema)
    .min(1, "Specify at least one received line"),
  notes: optionalNotesSchema,
});

export const supplierInvoicePayloadSchema = z.object({
  invoiceNumber: nonEmptyStringSchema("Invoice number", 80),
  invoiceDate: z.coerce.date(),
  dueDate: optionalDate,
  amount: z.coerce.number().finite().positive("Invoice amount must be > 0"),
  notes: optionalText(500),
});

export const supplierPaymentPayloadSchema = z.object({
  paymentReference: nonEmptyStringSchema("Payment reference", 80),
  paymentDate: z.coerce.date(),
  amount: z.coerce.number().finite().positive("Payment amount must be > 0"),
  method: z.enum(PAYMENT_METHODS).default("bank_transfer"),
  notes: optionalText(500),
});

export const purchaseReturnPayloadSchema = z.object({
  returnNumber: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .transform((s) => s.toUpperCase()),
  purchaseOrderItemId: objectIdSchema,
  batchId: optionalObjectId,
  quantity: z.coerce.number().finite().positive("Return quantity must be > 0"),
  refundAmount: z.coerce.number().finite().min(0),
  reason: nonEmptyStringSchema("Return reason", 500),
});

export const supplierListQuerySchema = paginationQuerySchema.extend({
  category: z.enum(SUPPLIER_CATEGORIES).optional(),
  status: z.enum(SUPPLIER_STATUSES).optional(),
});

export const purchaseOrderListQuerySchema = paginationQuerySchema.extend({
  supplierId: objectIdSchema.optional(),
  warehouseId: objectIdSchema.optional(),
  documentType: z.enum(PURCHASE_ORDER_DOC_TYPES).optional(),
  status: z.enum(PURCHASE_ORDER_STATUSES).optional(),
});

export const goodsReceiptListQuerySchema = paginationQuerySchema.extend({
  purchaseOrderId: objectIdSchema.optional(),
  supplierId: objectIdSchema.optional(),
  warehouseId: objectIdSchema.optional(),
});

export type SupplierPayloadInput = z.infer<typeof supplierPayloadSchema>;
export type PurchaseOrderPayloadInput = z.infer<
  typeof purchaseOrderPayloadSchema
>;
export type GoodsReceiptPayloadInput = z.infer<
  typeof goodsReceiptPayloadSchema
>;
export type SupplierInvoicePayloadInput = z.infer<
  typeof supplierInvoicePayloadSchema
>;
export type SupplierPaymentPayloadInput = z.infer<
  typeof supplierPaymentPayloadSchema
>;
export type PurchaseReturnPayloadInput = z.infer<
  typeof purchaseReturnPayloadSchema
>;
