import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  INVOICE_STATUSES,
  type InvoiceStatus,
} from "../constants/sales.constants";

export interface InvoiceDocument extends TenantDocumentFields {
  invoiceNumber: string;
  salesOrderId: Types.ObjectId;
  customerId: Types.ObjectId;
  issueDate: Date;
  dueDate: Date;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  creditedAmount: number;
  balanceDue: number;
  currency: string;
  isCreditSale: boolean;
  status: InvoiceStatus;
  notes?: string | null;
}

const invoiceSchema = createTenantSchema<InvoiceDocument>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    issueDate: { type: Date, required: true, default: Date.now, index: true },
    dueDate: { type: Date, required: true },
    subtotalAmount: { type: Number, min: 0, required: true },
    discountAmount: { type: Number, min: 0, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    totalAmount: { type: Number, min: 0, required: true },
    paidAmount: { type: Number, min: 0, default: 0 },
    creditedAmount: { type: Number, min: 0, default: 0 },
    balanceDue: { type: Number, min: 0, required: true },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    isCreditSale: { type: Boolean, default: true },
    status: {
      type: String,
      enum: [...INVOICE_STATUSES],
      default: "unpaid",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, invoiceNumber: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
      { fields: { organizationId: 1, customerId: 1, status: 1 } },
    ],
  }
);

export const InvoiceModel = getOrCreateModel<InvoiceDocument>(
  "Invoice",
  invoiceSchema
);
