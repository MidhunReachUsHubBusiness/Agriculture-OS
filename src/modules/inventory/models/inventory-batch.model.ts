import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  INVENTORY_BATCH_STATUSES,
  type InventoryBatchStatus,
} from "../constants/inventory.constants";

export interface InventoryBatchDocument extends TenantDocumentFields {
  itemId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  supplierId?: Types.ObjectId | null;
  purchaseOrderId?: Types.ObjectId | null;
  goodsReceiptId?: Types.ObjectId | null;
  batchNumber: string;
  lotNumber?: string | null;
  manufacturingDate?: Date | null;
  expiryDate?: Date | null;
  receivedAt: Date;
  unitCost: number;
  quantityOnHand: number;
  status: InventoryBatchStatus;
  notes?: string | null;
}

const inventoryBatchSchema = createTenantSchema<InventoryBatchDocument>(
  {
    itemId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryItem",
      required: true,
      index: true,
    },
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      required: true,
      index: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },
    purchaseOrderId: {
      type: Schema.Types.ObjectId,
      ref: "PurchaseOrder",
      default: null,
    },
    goodsReceiptId: {
      type: Schema.Types.ObjectId,
      ref: "GoodsReceipt",
      default: null,
    },
    batchNumber: {
      type: String,
      required: [true, "Batch number is required"],
      trim: true,
      uppercase: true,
      maxlength: 80,
    },
    lotNumber: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 80,
      default: null,
    },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null, index: true },
    receivedAt: { type: Date, required: true, default: Date.now },
    unitCost: { type: Number, min: 0, default: 0 },
    quantityOnHand: { type: Number, required: true, default: 0 },
    status: {
      type: String,
      enum: [...INVENTORY_BATCH_STATUSES],
      default: "available",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: {
          organizationId: 1,
          itemId: 1,
          warehouseId: 1,
          batchNumber: 1,
        },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, warehouseId: 1, quantityOnHand: 1 } },
      { fields: { organizationId: 1, expiryDate: 1, quantityOnHand: 1 } },
    ],
  }
);

export const InventoryBatchModel = getOrCreateModel<InventoryBatchDocument>(
  "InventoryBatch",
  inventoryBatchSchema
);
