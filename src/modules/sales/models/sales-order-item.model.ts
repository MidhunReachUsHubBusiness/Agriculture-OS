import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface SalesOrderItemDocument extends TenantDocumentFields {
  salesOrderId: Types.ObjectId;
  productId: Types.ObjectId;
  inventoryItemId?: Types.ObjectId | null;
  harvestBatchId?: Types.ObjectId | null;
  batchCodeSnapshot?: string | null;
  skuSnapshot: string;
  productNameSnapshot: string;
  unitSnapshot: string;
  orderedQuantity: number;
  dispatchedQuantity: number;
  returnedQuantity: number;
  unitPrice: number;
  discountAmount: number;
  taxAmount: number;
  lineTotal: number;
  inventoryTransactionId?: Types.ObjectId | null;
}

const salesOrderItemSchema = createTenantSchema<SalesOrderItemDocument>(
  {
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
      index: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryItem",
      default: null,
    },
    harvestBatchId: {
      type: Schema.Types.ObjectId,
      ref: "HarvestBatch",
      default: null,
      index: true,
    },
    batchCodeSnapshot: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 60,
      default: null,
    },
    skuSnapshot: { type: String, required: true, trim: true },
    productNameSnapshot: { type: String, required: true, trim: true },
    unitSnapshot: { type: String, required: true, trim: true },
    orderedQuantity: { type: Number, required: true, min: 0.0001 },
    dispatchedQuantity: { type: Number, min: 0, default: 0 },
    returnedQuantity: { type: Number, min: 0, default: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    inventoryTransactionId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryTransaction",
      default: null,
    },
  },
  {
    indexes: [
      { fields: { organizationId: 1, salesOrderId: 1 } },
      { fields: { organizationId: 1, harvestBatchId: 1 } },
    ],
  }
);

export const SalesOrderItemModel = getOrCreateModel<SalesOrderItemDocument>(
  "SalesOrderItem",
  salesOrderItemSchema
);
