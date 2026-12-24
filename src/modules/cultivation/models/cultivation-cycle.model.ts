import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import { YIELD_UNITS, type YieldUnit } from "@/modules/crops/constants/crop.constants";
import type { AreaUnit } from "@/modules/farms/utils/area";
import {
  CULTIVATION_STATUSES,
  type CultivationStatus,
} from "../constants/cultivation.constants";

export interface CultivationCycleDocument extends TenantDocumentFields {
  farmId: Types.ObjectId;
  plotId: Types.ObjectId;
  cropId: Types.ObjectId;
  varietyId?: Types.ObjectId | null;
  lifecycleTemplateId?: Types.ObjectId | null;
  name: string;
  code: string;
  seasonLabel?: string | null;
  startDate: Date;
  expectedHarvestDate: Date;
  actualHarvestDate?: Date | null;
  cultivatedArea: {
    value: number;
    unit: AreaUnit;
  };
  cultivatedAreaHectares: number;
  expectedYield: {
    quantity: number;
    unit: YieldUnit;
  };
  actualYield: {
    quantity?: number | null;
    unit?: YieldUnit;
  };
  managerMembershipId?: Types.ObjectId | null;
  managerUserId?: Types.ObjectId | null;
  status: CultivationStatus;
  notes?: string | null;
}

const cultivationCycleSchema = createTenantSchema<CultivationCycleDocument>(
  {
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
    cropId: {
      type: Schema.Types.ObjectId,
      ref: "Crop",
      required: true,
      index: true,
    },
    varietyId: {
      type: Schema.Types.ObjectId,
      ref: "CropVariety",
      default: null,
    },
    lifecycleTemplateId: {
      type: Schema.Types.ObjectId,
      ref: "CropLifecycleTemplate",
      default: null,
    },
    name: {
      type: String,
      required: [true, "Cultivation name is required"],
      trim: true,
      maxlength: 160,
    },
    code: {
      type: String,
      required: [true, "Cultivation code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    seasonLabel: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },
    startDate: {
      type: Date,
      required: true,
      index: true,
    },
    expectedHarvestDate: {
      type: Date,
      required: true,
    },
    actualHarvestDate: {
      type: Date,
      default: null,
    },
    cultivatedArea: {
      value: { type: Number, required: true, min: 0.01 },
      unit: { type: String, enum: ["acres", "hectares"], default: "hectares" },
    },
    cultivatedAreaHectares: {
      type: Number,
      required: true,
      min: 0.001,
    },
    expectedYield: {
      quantity: { type: Number, required: true, min: 0 },
      unit: { type: String, enum: [...YIELD_UNITS], default: "tonnes" },
    },
    actualYield: {
      quantity: { type: Number, min: 0, default: null },
      unit: { type: String, enum: [...YIELD_UNITS], default: "tonnes" },
    },
    managerMembershipId: {
      type: Schema.Types.ObjectId,
      ref: "Membership",
      default: null,
    },
    managerUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    status: {
      type: String,
      enum: [...CULTIVATION_STATUSES],
      default: "planned",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, code: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, farmId: 1, status: 1 } },
      { fields: { organizationId: 1, plotId: 1, status: 1 } },
      { fields: { organizationId: 1, cropId: 1, startDate: -1 } },
    ],
  }
);

export const CultivationCycleModel =
  getOrCreateModel<CultivationCycleDocument>(
    "CultivationCycle",
    cultivationCycleSchema
  );
