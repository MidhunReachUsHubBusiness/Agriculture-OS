import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface GoodsReceiptItemLine {
  purchaseOrderItemId: Types.ObjectId;
  itemId: Types.ObjectId;
  itemNameSnapshot: string;
  quantityReceived: number;
  batchNumber: string;
  expiryDate?: Date | null;
  unitCost: number;
  inventoryBatchId: Types.ObjectId;
  inventoryTransactionId: Types.ObjectId;
}

export interface GoodsReceiptDocument extends TenantDocumentFields {
  receiptNumber: string;
  purchaseOrderId: Types.ObjectId;
  supplierId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  receivedDate: Date;
  receivedByUserId: Types.ObjectId;
  receivedByName: string;
  deliveryNoteNumber?: string | null;
  status: "posted";
  items: GoodsReceiptItemLine[];
  totalReceivedValue: number;
  notes?: string | null;
}

const goodsReceiptSchema = createTenantSchema<GoodsReceiptDocument>(
  {
    receiptNumber: {
      type: String,
      required: [true, "Receipt number is required"],
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    purchaseOrderId: {
      type: Schema.Types.ObjectId,
      ref: "PurchaseOrder",
      required: true,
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
    receivedDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    receivedByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receivedByName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    deliveryNoteNumber: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },
    status: {
      type: String,
      enum: ["posted"],
      default: "posted",
    },
    items: {
      type: [
        {
          _id: false,
          purchaseOrderItemId: {
            type: Schema.Types.ObjectId,
            ref: "PurchaseOrderItem",
            required: true,
          },
          itemId: {
            type: Schema.Types.ObjectId,
            ref: "InventoryItem",
            required: true,
          },
          itemNameSnapshot: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160,
          },
          quantityReceived: { type: Number, required: true, min: 0.0001 },
          batchNumber: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            maxlength: 80,
          },
          expiryDate: { type: Date, default: null },
          unitCost: { type: Number, required: true, min: 0 },
          inventoryBatchId: {
            type: Schema.Types.ObjectId,
            ref: "InventoryBatch",
            required: true,
          },
          inventoryTransactionId: {
            type: Schema.Types.ObjectId,
            ref: "InventoryTransaction",
            required: true,
          },
        },
      ],
      required: true,
      validate: {
        validator: (arr: GoodsReceiptItemLine[]) => arr.length > 0,
        message: "Goods receipt requires at least one received line",
      },
    },
    totalReceivedValue: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, receiptNumber: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, purchaseOrderId: 1, receivedDate: -1 } },
      { fields: { organizationId: 1, supplierId: 1, receivedDate: -1 } },
    ],
  }
);

export const GoodsReceiptModel = getOrCreateModel<GoodsReceiptDocument>(
  "GoodsReceipt",
  goodsReceiptSchema
);
