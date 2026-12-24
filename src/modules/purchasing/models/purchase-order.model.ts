import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  PAYMENT_METHODS,
  PURCHASE_ORDER_DOC_TYPES,
  PURCHASE_ORDER_STATUSES,
  type PaymentMethod,
  type PurchaseOrderDocType,
  type PurchaseOrderStatus,
} from "@/modules/inventory/constants/inventory.constants";

export interface SupplierInvoiceRecord {
  _id?: Types.ObjectId;
  invoiceNumber: string;
  invoiceDate: Date;
  dueDate?: Date | null;
  amount: number;
  notes?: string | null;
  recordedAt: Date;
  recordedByName: string;
}

export interface SupplierPaymentRecord {
  _id?: Types.ObjectId;
  paymentReference: string;
  paymentDate: Date;
  amount: number;
  method: PaymentMethod;
  notes?: string | null;
  recordedAt: Date;
  recordedByName: string;
}

export interface PurchaseReturnRecord {
  _id?: Types.ObjectId;
  returnNumber: string;
  returnedAt: Date;
  itemId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  batchId?: Types.ObjectId | null;
  quantity: number;
  refundAmount: number;
  reason: string;
  recordedByName: string;
}

export interface PurchaseOrderDocument extends TenantDocumentFields {
  orderNumber: string;
  documentType: PurchaseOrderDocType;
  status: PurchaseOrderStatus;
  supplierId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  requestedByUserId: Types.ObjectId;
  requestedByName: string;
  approvedByUserId?: Types.ObjectId | null;
  approvedByName?: string | null;
  approvedAt?: Date | null;
  orderDate: Date;
  expectedDeliveryDate?: Date | null;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  invoicedAmount: number;
  paidAmount: number;
  returnedAmount: number;
  invoiceStatus: "not_invoiced" | "partially_invoiced" | "invoiced" | "paid";
  supplierInvoices: SupplierInvoiceRecord[];
  payments: SupplierPaymentRecord[];
  returns: PurchaseReturnRecord[];
  notes?: string | null;
}

const purchaseOrderSchema = createTenantSchema<PurchaseOrderDocument>(
  {
    orderNumber: {
      type: String,
      required: [true, "Order number is required"],
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    documentType: {
      type: String,
      enum: [...PURCHASE_ORDER_DOC_TYPES],
      default: "purchase_order",
      index: true,
    },
    status: {
      type: String,
      enum: [...PURCHASE_ORDER_STATUSES],
      default: "draft",
      index: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      required: true,
      index: true,
    },
    requestedByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    requestedByName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    approvedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    approvedByName: { type: String, trim: true, maxlength: 120, default: null },
    approvedAt: { type: Date, default: null },
    orderDate: { type: Date, required: true, default: Date.now, index: true },
    expectedDeliveryDate: { type: Date, default: null },
    subtotalAmount: { type: Number, min: 0, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    totalAmount: { type: Number, min: 0, default: 0 },
    invoicedAmount: { type: Number, min: 0, default: 0 },
    paidAmount: { type: Number, min: 0, default: 0 },
    returnedAmount: { type: Number, min: 0, default: 0 },
    invoiceStatus: {
      type: String,
      enum: ["not_invoiced", "partially_invoiced", "invoiced", "paid"],
      default: "not_invoiced",
    },
    supplierInvoices: {
      type: [
        {
          invoiceNumber: { type: String, required: true, trim: true, maxlength: 80 },
          invoiceDate: { type: Date, required: true },
          dueDate: { type: Date, default: null },
          amount: { type: Number, required: true, min: 0.01 },
          notes: { type: String, trim: true, maxlength: 500, default: null },
          recordedAt: { type: Date, required: true },
          recordedByName: { type: String, required: true, trim: true, maxlength: 120 },
        },
      ],
      default: [],
    },
    payments: {
      type: [
        {
          paymentReference: { type: String, required: true, trim: true, maxlength: 80 },
          paymentDate: { type: Date, required: true },
          amount: { type: Number, required: true, min: 0.01 },
          method: {
            type: String,
            enum: [...PAYMENT_METHODS],
            default: "bank_transfer",
          },
          notes: { type: String, trim: true, maxlength: 500, default: null },
          recordedAt: { type: Date, required: true },
          recordedByName: { type: String, required: true, trim: true, maxlength: 120 },
        },
      ],
      default: [],
    },
    returns: {
      type: [
        {
          returnNumber: { type: String, required: true, trim: true, maxlength: 80 },
          returnedAt: { type: Date, required: true },
          itemId: { type: Schema.Types.ObjectId, ref: "InventoryItem", required: true },
          warehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse", required: true },
          batchId: { type: Schema.Types.ObjectId, ref: "InventoryBatch", default: null },
          quantity: { type: Number, required: true, min: 0.0001 },
          refundAmount: { type: Number, required: true, min: 0 },
          reason: { type: String, required: true, trim: true, maxlength: 500 },
          recordedByName: { type: String, required: true, trim: true, maxlength: 120 },
        },
      ],
      default: [],
    },
    notes: { type: String, trim: true, maxlength: 2000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, orderNumber: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, supplierId: 1, status: 1 } },
      { fields: { organizationId: 1, status: 1, orderDate: -1 } },
    ],
  }
);

export const PurchaseOrderModel = getOrCreateModel<PurchaseOrderDocument>(
  "PurchaseOrder",
  purchaseOrderSchema
);
