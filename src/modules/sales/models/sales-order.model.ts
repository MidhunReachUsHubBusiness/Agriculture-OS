import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  SALES_ORDER_STATUSES,
  type SalesOrderStatus,
} from "../constants/sales.constants";

export interface SalesOrderDocument extends TenantDocumentFields {
  orderNumber: string;
  customerId: Types.ObjectId;
  quotationId?: Types.ObjectId | null;
  warehouseId: Types.ObjectId;
  orderDate: Date;
  expectedDeliveryDate?: Date | null;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  isCreditSale: boolean;
  status: SalesOrderStatus;
  inventoryDeducted: boolean;
  approvedByUserId?: Types.ObjectId | null;
  approvedByName?: string | null;
  approvedAt?: Date | null;
  dispatchedAt?: Date | null;
  deliveredAt?: Date | null;
  notes?: string | null;
}

const salesOrderSchema = createTenantSchema<SalesOrderDocument>(
  {
    orderNumber: {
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
    quotationId: {
      type: Schema.Types.ObjectId,
      ref: "Quotation",
      default: null,
    },
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      required: true,
      index: true,
    },
    orderDate: { type: Date, required: true, default: Date.now, index: true },
    expectedDeliveryDate: { type: Date, default: null },
    subtotalAmount: { type: Number, min: 0, default: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    totalAmount: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    isCreditSale: { type: Boolean, default: true },
    status: {
      type: String,
      enum: [...SALES_ORDER_STATUSES],
      default: "draft",
      index: true,
    },
    inventoryDeducted: { type: Boolean, default: false },
    approvedByUserId: { type: Schema.Types.ObjectId, default: null },
    approvedByName: { type: String, trim: true, maxlength: 120, default: null },
    approvedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, orderNumber: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
      { fields: { organizationId: 1, customerId: 1, orderDate: -1 } },
      { fields: { organizationId: 1, status: 1, orderDate: -1 } },
    ],
  }
);

export const SalesOrderModel = getOrCreateModel<SalesOrderDocument>(
  "SalesOrder",
  salesOrderSchema
);
