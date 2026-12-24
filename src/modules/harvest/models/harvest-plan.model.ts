import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  HARVEST_PLAN_STATUSES,
  type HarvestPlanStatus,
} from "../constants/harvest.constants";

export interface HarvestPlanDocument extends TenantDocumentFields {
  planCode: string;
  title: string;
  farmId: Types.ObjectId;
  plotId: Types.ObjectId;
  cultivationCycleId: Types.ObjectId;
  cropId: Types.ObjectId;
  scheduledStartDate: Date;
  scheduledEndDate: Date;
  expectedYieldKg: number;
  estimatedLabourCost: number;
  estimatedCrewSize: number;
  targetWarehouseId?: Types.ObjectId | null;
  status: HarvestPlanStatus;
  supervisorName?: string | null;
  notes?: string | null;
}

const harvestPlanSchema = createTenantSchema<HarvestPlanDocument>(
  {
    planCode: {
      type: String,
      required: [true, "Harvest plan code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    title: {
      type: String,
      required: [true, "Harvest plan title is required"],
      trim: true,
      maxlength: 160,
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
    scheduledStartDate: { type: Date, required: true, index: true },
    scheduledEndDate: { type: Date, required: true },
    expectedYieldKg: { type: Number, min: 0, required: true },
    estimatedLabourCost: { type: Number, min: 0, default: 0 },
    estimatedCrewSize: { type: Number, min: 0, default: 0 },
    targetWarehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      default: null,
    },
    status: {
      type: String,
      enum: [...HARVEST_PLAN_STATUSES],
      default: "scheduled",
      index: true,
    },
    supervisorName: { type: String, trim: true, maxlength: 120, default: null },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, planCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, status: 1, scheduledStartDate: -1 } },
      { fields: { organizationId: 1, cultivationCycleId: 1 } },
    ],
  }
);

export const HarvestPlanModel = getOrCreateModel<HarvestPlanDocument>(
  "HarvestPlan",
  harvestPlanSchema
);
