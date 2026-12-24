import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import { YIELD_UNITS, type YieldUnit } from "../constants/crop.constants";

export interface CropVarietyDocument extends TenantDocumentFields {
  cropId: Types.ObjectId;
  name: string;
  code: string;
  maturityDays: number;
  expectedYieldPerHectare?: number | null;
  yieldUnit: YieldUnit;
  seedRatePerHectareKg?: number | null;
  diseaseResistance?: string | null;
  qualityTraits?: string | null;
  status: "active" | "discontinued";
  notes?: string | null;
}

const cropVarietySchema = createTenantSchema<CropVarietyDocument>(
  {
    cropId: {
      type: Schema.Types.ObjectId,
      ref: "Crop",
      required: [true, "cropId is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Variety name is required"],
      trim: true,
      maxlength: 140,
    },
    code: {
      type: String,
      required: [true, "Variety code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    maturityDays: {
      type: Number,
      required: true,
      min: 1,
      max: 3650,
    },
    expectedYieldPerHectare: {
      type: Number,
      min: 0,
      default: null,
    },
    yieldUnit: {
      type: String,
      enum: [...YIELD_UNITS],
      default: "tonnes",
    },
    seedRatePerHectareKg: {
      type: Number,
      min: 0,
      default: null,
    },
    diseaseResistance: {
      type: String,
      trim: true,
      maxlength: 400,
      default: null,
    },
    qualityTraits: {
      type: String,
      trim: true,
      maxlength: 400,
      default: null,
    },
    status: {
      type: String,
      enum: ["active", "discontinued"],
      default: "active",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: null,
    },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, cropId: 1, code: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      {
        fields: { organizationId: 1, cropId: 1, status: 1 },
      },
    ],
  }
);

export const CropVarietyModel = getOrCreateModel<CropVarietyDocument>(
  "CropVariety",
  cropVarietySchema
);
