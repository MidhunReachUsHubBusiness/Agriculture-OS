import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  WASTAGE_CAUSES,
  type WastageCause,
} from "../constants/harvest.constants";

export interface WastageRecordDocument extends TenantDocumentFields {
  wastageCode: string;
  harvestBatchId: Types.ObjectId;
  warehouseId?: Types.ObjectId | null;
  storageLocationId?: Types.ObjectId | null;
  recordedAt: Date;
  cause: WastageCause;
  quantityKg: number;
  estimatedLossValue: number;
  currency: string;
  inventoryTransactionId?: Types.ObjectId | null;
  recordedByName: string;
  disposalMethod?: string | null;
  notes?: string | null;
}

const wastageRecordSchema = createTenantSchema<WastageRecordDocument>(
  {
    wastageCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    harvestBatchId: {
      type: Schema.Types.ObjectId,
      ref: "HarvestBatch",
      required: true,
      index: true,
    },
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      default: null,
      index: true,
    },
    storageLocationId: {
      type: Schema.Types.ObjectId,
      ref: "StorageLocation",
      default: null,
    },
    recordedAt: { type: Date, required: true, default: Date.now, index: true },
    cause: {
      type: String,
      enum: [...WASTAGE_CAUSES],
      required: true,
      index: true,
    },
    quantityKg: { type: Number, required: true, min: 0.01 },
    estimatedLossValue: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    inventoryTransactionId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryTransaction",
      default: null,
    },
    recordedByName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    disposalMethod: { type: String, trim: true, maxlength: 140, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, wastageCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, cause: 1, recordedAt: -1 } },
      { fields: { organizationId: 1, harvestBatchId: 1 } },
    ],
  }
);

export const WastageRecordModel = getOrCreateModel<WastageRecordDocument>(
  "WastageRecord",
  wastageRecordSchema
);
