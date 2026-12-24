import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  SALES_PAYMENT_METHODS,
  type SalesPaymentMethod,
} from "../constants/sales.constants";

export interface PaymentDocument extends TenantDocumentFields {
  receiptNumber: string;
  invoiceId: Types.ObjectId;
  salesOrderId: Types.ObjectId;
  customerId: Types.ObjectId;
  paymentDate: Date;
  amount: number;
  currency: string;
  method: SalesPaymentMethod;
  reference?: string | null;
  recordedByName: string;
  notes?: string | null;
}

const paymentSchema = createTenantSchema<PaymentDocument>(
  {
    receiptNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      index: true,
    },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    paymentDate: { type: Date, required: true, default: Date.now, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    method: {
      type: String,
      enum: [...SALES_PAYMENT_METHODS],
      default: "bank_transfer",
    },
    reference: { type: String, trim: true, maxlength: 100, default: null },
    recordedByName: { type: String, required: true, trim: true, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, receiptNumber: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
      { fields: { organizationId: 1, customerId: 1, paymentDate: -1 } },
    ],
  }
);

export const PaymentModel = getOrCreateModel<PaymentDocument>(
  "Payment",
  paymentSchema
);
