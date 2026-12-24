import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  INVENTORY_REFERENCE_TYPES,
  INVENTORY_TRANSACTION_TYPES,
  type InventoryReferenceType,
  type InventoryTransactionType,
} from "../constants/inventory.constants";

export interface InventoryTransactionDocument extends TenantDocumentFields {
  transactionCode: string;
  transactionType: InventoryTransactionType;
  itemId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  targetWarehouseId?: Types.ObjectId | null;
  batchId: Types.ObjectId;
  quantityDelta: number;
  quantityAbs: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCost: number;
  totalValue: number;
  referenceType: InventoryReferenceType;
  referenceId?: Types.ObjectId | null;
  referenceCode?: string | null;
  cultivationCycleId?: Types.ObjectId | null;
  cultivationActivityId?: Types.ObjectId | null;
  farmId?: Types.ObjectId | null;
  plotId?: Types.ObjectId | null;
  reason?: string | null;
  notes?: string | null;
  performedByUserId: Types.ObjectId;
  performedByName: string;
  performedAt: Date;
}

const inventoryTransactionSchema =
  createTenantSchema<InventoryTransactionDocument>(
    {
      transactionCode: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        maxlength: 60,
      },
      transactionType: {
        type: String,
        enum: [...INVENTORY_TRANSACTION_TYPES],
        required: true,
        index: true,
      },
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
      targetWarehouseId: {
        type: Schema.Types.ObjectId,
        ref: "Warehouse",
        default: null,
      },
      batchId: {
        type: Schema.Types.ObjectId,
        ref: "InventoryBatch",
        required: true,
        index: true,
      },
      quantityDelta: { type: Number, required: true },
      quantityAbs: { type: Number, required: true, min: 0.0001 },
      balanceBefore: { type: Number, required: true },
      balanceAfter: { type: Number, required: true },
      unitCost: { type: Number, required: true, min: 0 },
      totalValue: { type: Number, required: true, min: 0 },
      referenceType: {
        type: String,
        enum: [...INVENTORY_REFERENCE_TYPES],
        default: "manual",
      },
      referenceId: { type: Schema.Types.ObjectId, default: null },
      referenceCode: { type: String, trim: true, maxlength: 80, default: null },
      cultivationCycleId: {
        type: Schema.Types.ObjectId,
        ref: "CultivationCycle",
        default: null,
        index: true,
      },
      cultivationActivityId: {
        type: Schema.Types.ObjectId,
        ref: "CultivationActivity",
        default: null,
      },
      farmId: { type: Schema.Types.ObjectId, ref: "Farm", default: null },
      plotId: { type: Schema.Types.ObjectId, ref: "Plot", default: null },
      reason: { type: String, trim: true, maxlength: 300, default: null },
      notes: { type: String, trim: true, maxlength: 1500, default: null },
      performedByUserId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      performedByName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120,
      },
      performedAt: { type: Date, required: true, default: Date.now, index: true },
    },
    {
      indexes: [
        { fields: { organizationId: 1, itemId: 1, performedAt: -1 } },
        { fields: { organizationId: 1, warehouseId: 1, performedAt: -1 } },
        { fields: { organizationId: 1, transactionType: 1, performedAt: -1 } },
      ],
    }
  );

export const InventoryTransactionModel =
  getOrCreateModel<InventoryTransactionDocument>(
    "InventoryTransaction",
    inventoryTransactionSchema
  );
