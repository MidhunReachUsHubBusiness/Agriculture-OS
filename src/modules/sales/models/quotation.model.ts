import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  QUOTATION_STATUSES,
  type QuotationStatus,
} from "../constants/sales.constants";

export interface QuotationLineItem {
  productId: Types.ObjectId;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export interface QuotationDocument extends TenantDocumentFields {
  quoteNumber: string;
  customerId: Types.ObjectId;
  quoteDate: Date;
  validUntil: Date;
  items: QuotationLineItem[];
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  status: QuotationStatus;
  convertedSalesOrderId?: Types.ObjectId | null;
  notes?: string | null;
}

const quotationSchema = createTenantSchema<QuotationDocument>(
  {
    quoteNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    quoteDate: { type: Date, required: true, default: Date.now },
    validUntil: { type: Date, required: true },
    items: {
      type: [
        {
          _id: false,
          productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
          productNameSnapshot: { type: String, required: true, trim: true },
          unitSnapshot: { type: String, required: true, trim: true },
          quantity: { type: Number, required: true, min: 0.0001 },
          unitPrice: { type: Number, required: true, min: 0 },
          discountAmount: { type: Number, min: 0, default: 0 },
          taxAmount: { type: Number, min: 0, default: 0 },
          lineTotal: { type: Number, required: true, min: 0 },
        },
      ],
      default: [],
    },
    subtotalAmount: { type: Number, min: 0, default: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    totalAmount: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    status: {
      type: String,
      enum: [...QUOTATION_STATUSES],
      default: "draft",
      index: true,
    },
    convertedSalesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      default: null,
    },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, quoteNumber: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
      { fields: { organizationId: 1, status: 1, quoteDate: -1 } },
    ],
  }
);

export const QuotationModel = getOrCreateModel<QuotationDocument>(
  "Quotation",
  quotationSchema
);
