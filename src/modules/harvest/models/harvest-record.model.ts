import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  HARVEST_QUALITY_RATINGS,
  type HarvestQualityRating,
} from "../constants/harvest.constants";

export interface HarvestRecordDocument extends TenantDocumentFields {
  recordCode: string;
  harvestPlanId?: Types.ObjectId | null;
  farmId: Types.ObjectId;
  plotId: Types.ObjectId;
  cultivationCycleId: Types.ObjectId;
  cropId: Types.ObjectId;
  harvestDate: Date;
  expectedYieldKg: number;
  actualYieldKg: number;
  lossQuantityKg: number;
  netYieldKg: number;
  qualityRating: HarvestQualityRating;
  gradeId?: Types.ObjectId | null;
  moisturePercent?: number | null;
  labourCost: number;
  currency: string;
  harvestedByName?: string | null;
  batchId?: Types.ObjectId | null;
  notes?: string | null;
}

const harvestRecordSchema = createTenantSchema<HarvestRecordDocument>(
  {
    recordCode: {
      type: String,
      required: [true, "Harvest record code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    harvestPlanId: {
      type: Schema.Types.ObjectId,
      ref: "HarvestPlan",
      default: null,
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
    expectedYieldKg: { type: Number, min: 0, default: 0 },
    actualYieldKg: { type: Number, min: 0.01, required: true },
    lossQuantityKg: { type: Number, min: 0, default: 0 },
    netYieldKg: { type: Number, min: 0, required: true },
    qualityRating: {
      type: String,
      enum: [...HARVEST_QUALITY_RATINGS],
      default: "good",
    },
    gradeId: {
      type: Schema.Types.ObjectId,
      ref: "ProductGrade",
      default: null,
    },
    moisturePercent: { type: Number, min: 0, max: 100, default: null },
    labourCost: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    harvestedByName: { type: String, trim: true, maxlength: 120, default: null },
    batchId: {
      type: Schema.Types.ObjectId,
      ref: "HarvestBatch",
      default: null,
    },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, recordCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, harvestDate: -1 } },
      { fields: { organizationId: 1, farmId: 1, plotId: 1 } },
      { fields: { organizationId: 1, cultivationCycleId: 1 } },
    ],
  }
);

export const HarvestRecordModel = getOrCreateModel<HarvestRecordDocument>(
  "HarvestRecord",
  harvestRecordSchema
);
