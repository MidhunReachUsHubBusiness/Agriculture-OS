import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  HARVEST_BATCH_STATUSES,
  PACKAGING_TYPES,
  type HarvestBatchStatus,
  type PackagingType,
} from "../constants/harvest.constants";

export interface HarvestBatchDocument extends TenantDocumentFields {
  batchCode: string;
  harvestRecordId: Types.ObjectId;
  // Mandatory traceability lineage
  farmId: Types.ObjectId;
  plotId: Types.ObjectId;
  cultivationCycleId: Types.ObjectId;
  cropId: Types.ObjectId;
  harvestDate: Date;
  // Grading & quantities
  gradeId?: Types.ObjectId | null;
  initialQuantityKg: number;
  currentQuantityKg: number;
  wastageQuantityKg: number;
  // Packaging
  packagingType: PackagingType;
  packagedUnits: number;
  unitWeightKg?: number | null;
  // Warehouse & Inventory ledger linkage
  inventoryItemId?: Types.ObjectId | null;
  warehouseId?: Types.ObjectId | null;
  storageLocationId?: Types.ObjectId | null;
  inventoryBatchId?: Types.ObjectId | null;
  inventoryTransactionId?: Types.ObjectId | null;
  unitCostEstimate: number;
  receivedAt?: Date | null;
  expiryDate?: Date | null;
  dispatchReference?: string | null;
  dispatchedAt?: Date | null;
  status: HarvestBatchStatus;
  notes?: string | null;
}

const harvestBatchSchema = createTenantSchema<HarvestBatchDocument>(
  {
    batchCode: {
      type: String,
      required: [true, "Harvest batch code is required"],
      trim: true,
      uppercase: true,
      maxlength: 60,
    },
    harvestRecordId: {
      type: Schema.Types.ObjectId,
      ref: "HarvestRecord",
      required: true,
      index: true,
    },
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      required: true,
      index: true,
    },
    plotId: {
      type: Schema.Types.ObjectId,
      ref: "Plot",
      required: true,
      index: true,
    },
    cultivationCycleId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationCycle",
      required: true,
      index: true,
    },
    cropId: {
      type: Schema.Types.ObjectId,
      ref: "Crop",
      required: true,
      index: true,
    },
    harvestDate: { type: Date, required: true, index: true },
    gradeId: {
      type: Schema.Types.ObjectId,
      ref: "ProductGrade",
      default: null,
    },
    initialQuantityKg: { type: Number, min: 0, required: true },
    currentQuantityKg: { type: Number, min: 0, required: true },
    wastageQuantityKg: { type: Number, min: 0, default: 0 },
    packagingType: {
      type: String,
      enum: [...PACKAGING_TYPES],
      default: "bulk_loose",
    },
    packagedUnits: { type: Number, min: 0, default: 0 },
    unitWeightKg: { type: Number, min: 0, default: null },
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryItem",
      default: null,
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
    inventoryBatchId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryBatch",
      default: null,
    },
    inventoryTransactionId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryTransaction",
      default: null,
    },
    unitCostEstimate: { type: Number, min: 0, default: 0 },
    receivedAt: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    dispatchReference: { type: String, trim: true, maxlength: 80, default: null },
    dispatchedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: [...HARVEST_BATCH_STATUSES],
      default: "pending_intake",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, batchCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, status: 1, harvestDate: -1 } },
      { fields: { organizationId: 1, warehouseId: 1, status: 1 } },
      { fields: { organizationId: 1, cropId: 1, farmId: 1 } },
    ],
  }
);

export const HarvestBatchModel = getOrCreateModel<HarvestBatchDocument>(
  "HarvestBatch",
  harvestBatchSchema
);
