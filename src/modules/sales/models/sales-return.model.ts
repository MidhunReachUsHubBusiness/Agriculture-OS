import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface SalesReturnDocument extends TenantDocumentFields {
  returnNumber: string;
  salesOrderId: Types.ObjectId;
  salesOrderItemId: Types.ObjectId;
  customerId: Types.ObjectId;
  invoiceId?: Types.ObjectId | null;
  productId: Types.ObjectId;
  harvestBatchId?: Types.ObjectId | null;
  quantityReturned: number;
  creditAmount: number;
  restockToWarehouse: boolean;
  warehouseId?: Types.ObjectId | null;
  inventoryTransactionId?: Types.ObjectId | null;
  reason: string;
  returnedAt: Date;
  recordedByName: string;
  notes?: string | null;
}

const salesReturnSchema = createTenantSchema<SalesReturnDocument>(
  {
    returnNumber: {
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
    salesOrderItemId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrderItem",
      required: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", default: null },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    harvestBatchId: {
      type: Schema.Types.ObjectId,
      ref: "HarvestBatch",
      default: null,
    },
    quantityReturned: { type: Number, required: true, min: 0.0001 },
    creditAmount: { type: Number, required: true, min: 0 },
    restockToWarehouse: { type: Boolean, default: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse", default: null },
    inventoryTransactionId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryTransaction",
      default: null,
    },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    returnedAt: { type: Date, required: true, default: Date.now },
    recordedByName: { type: String, required: true, trim: true, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, returnNumber: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
      { fields: { organizationId: 1, customerId: 1, returnedAt: -1 } },
    ],
  }
);

export const SalesReturnModel = getOrCreateModel<SalesReturnDocument>(
  "SalesReturn",
  salesReturnSchema
);
