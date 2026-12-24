import { z } from "zod";
import {
  emailSchema,
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import {
  CUSTOMER_CATEGORIES,
  CUSTOMER_STATUSES,
  DELIVERY_STATUSES,
  INVOICE_STATUSES,
  QUOTATION_STATUSES,
  SALES_ORDER_STATUSES,
  SALES_PAYMENT_METHODS,
} from "../constants/sales.constants";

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

const addressSchema = z
  .object({
    line1: optionalText(160),
    city: optionalText(80),
    state: optionalText(80),
    postalCode: optionalText(30),
    country: optionalText(80),
  })
  .default({});

export const customerPayloadSchema = z.object({
  customerCode: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  name: nonEmptyStringSchema("Customer name", 160),
  category: z.enum(CUSTOMER_CATEGORIES).default("wholesaler"),
  status: z.enum(CUSTOMER_STATUSES).default("active"),
  contactName: optionalText(120),
  email: optionalEmail,
  phone: optionalText(40),
  taxId: optionalText(80),
  billingAddress: addressSchema,
  deliveryAddress: addressSchema,
  creditLimit: z.coerce.number().finite().min(0).default(0),
  paymentTermsDays: z.coerce.number().int().min(0).max(365).default(30),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  notes: optionalNotesSchema,
});

export const productPayloadSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  name: nonEmptyStringSchema("Product name", 160),
  description: optionalText(1000),
  cropId: optionalObjectId,
  inventoryItemId: optionalObjectId,
  unit: nonEmptyStringSchema("Unit", 30).default("kg"),
  basePrice: z.coerce.number().finite().min(0),
  taxRatePercent: z.coerce.number().finite().min(0).max(100).default(0),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  requiresBatchTraceability: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const priceListPayloadSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  name: nonEmptyStringSchema("Price list name", 140),
  customerId: optionalObjectId,
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        unitPrice: z.coerce.number().finite().min(0),
        minQuantity: z.coerce.number().finite().min(0).default(0),
        discountPercent: z.coerce.number().finite().min(0).max(100).default(0),
      })
    )
    .min(1, "Add at least one product price"),
  isActive: z.boolean().default(true),
  notes: optionalNotesSchema,
});

const orderLineInputSchema = z.object({
  productId: objectIdSchema,
  harvestBatchId: optionalObjectId,
  quantity: z.coerce.number().finite().positive("Quantity must be > 0"),
  unitPrice: z.coerce.number().finite().min(0).optional(),
  discountPercent: z.coerce.number().finite().min(0).max(100).default(0),
  taxRatePercent: z.coerce.number().finite().min(0).max(100).optional(),
});

export const quotationPayloadSchema = z.object({
  quoteNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  customerId: objectIdSchema,
  quoteDate: z.coerce.date(),
  validUntil: z.coerce.date(),
  items: z.array(orderLineInputSchema).min(1, "Add at least one quote item"),
  notes: optionalNotesSchema,
});

export const salesOrderPayloadSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  customerId: objectIdSchema,
  quotationId: optionalObjectId,
  warehouseId: objectIdSchema,
  orderDate: z.coerce.date(),
  expectedDeliveryDate: optionalDate,
  isCreditSale: z.boolean().default(true),
  initialStatus: z
    .enum(["draft", "pending_approval", "approved"])
    .default("pending_approval"),
  items: z.array(orderLineInputSchema).min(1, "Add at least one order line"),
  notes: optionalNotesSchema,
});

export const createDeliveryPayloadSchema = z.object({
  deliveryNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  salesOrderId: objectIdSchema,
  scheduledDate: z.coerce.date(),
  driverName: optionalText(120),
  vehicleNumber: optionalText(60),
  carrierName: optionalText(120),
  notes: optionalNotesSchema,
});

export const updateDeliveryStatusSchema = z.object({
  status: z.enum(["assigned", "dispatched", "in_transit", "delivered", "cancelled"]),
  driverName: optionalText(120),
  vehicleNumber: optionalText(60),
  receivedByName: optionalText(120),
  notes: optionalNotesSchema,
});

export const createInvoicePayloadSchema = z.object({
  invoiceNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  salesOrderId: objectIdSchema,
  issueDate: z.coerce.date().optional(),
  dueDate: optionalDate,
  notes: optionalNotesSchema,
});

export const recordPaymentPayloadSchema = z.object({
  receiptNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  invoiceId: objectIdSchema,
  paymentDate: z.coerce.date().optional(),
  amount: z.coerce.number().finite().positive("Payment amount must be > 0"),
  method: z.enum(SALES_PAYMENT_METHODS).default("bank_transfer"),
  reference: optionalText(100),
  notes: optionalNotesSchema,
});

export const salesReturnPayloadSchema = z.object({
  returnNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  salesOrderId: objectIdSchema,
  salesOrderItemId: objectIdSchema,
  quantityReturned: z.coerce.number().finite().positive("Return qty must be > 0"),
  creditAmount: z.coerce.number().finite().min(0),
  restockToWarehouse: z.boolean().default(true),
  reason: nonEmptyStringSchema("Return reason", 500),
  notes: optionalNotesSchema,
});

export const salesOrderListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(SALES_ORDER_STATUSES).optional(),
  customerId: objectIdSchema.optional(),
});

export const invoiceListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(INVOICE_STATUSES).optional(),
  customerId: objectIdSchema.optional(),
});

export const deliveryListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(DELIVERY_STATUSES).optional(),
});

export const quotationListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(QUOTATION_STATUSES).optional(),
});

export type CustomerPayloadInput = z.infer<typeof customerPayloadSchema>;
export type ProductPayloadInput = z.infer<typeof productPayloadSchema>;
export type PriceListPayloadInput = z.infer<typeof priceListPayloadSchema>;
export type QuotationPayloadInput = z.infer<typeof quotationPayloadSchema>;
export type SalesOrderPayloadInput = z.infer<typeof salesOrderPayloadSchema>;
export type CreateDeliveryPayloadInput = z.infer<
  typeof createDeliveryPayloadSchema
>;
export type UpdateDeliveryStatusInput = z.infer<
  typeof updateDeliveryStatusSchema
>;
export type CreateInvoicePayloadInput = z.infer<
  typeof createInvoicePayloadSchema
>;
export type RecordPaymentPayloadInput = z.infer<
  typeof recordPaymentPayloadSchema
>;
export type SalesReturnPayloadInput = z.infer<typeof salesReturnPayloadSchema>;
