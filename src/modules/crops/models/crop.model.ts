import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import { SOIL_TYPES, type SoilType } from "@/modules/farms/constants/farm.constants";
import {
  CROP_CATEGORIES,
  CROP_STATUSES,
  WATER_REQUIREMENT_LEVELS,
  YIELD_UNITS,
  type CropCategory,
  type CropStatus,
  type WaterRequirementLevel,
  type YieldUnit,
} from "../constants/crop.constants";

export interface CropDocument extends TenantDocumentFields {
  name: string;
  code: string;
  scientificName?: string | null;
  category: CropCategory;
  status: CropStatus;
  description?: string | null;
  configuration: {
    defaultDurationDays: number;
    idealPhMin?: number | null;
    idealPhMax?: number | null;
    idealTempMinC?: number | null;
    idealTempMaxC?: number | null;
    waterRequirementLevel: WaterRequirementLevel;
    spacingRowCm?: number | null;
    spacingPlantCm?: number | null;
    defaultYieldPerHectare?: number | null;
    yieldUnit: YieldUnit;
    supportsTransplanting: boolean;
    recommendedSoilTypes: SoilType[];
  };
  defaultLifecycleTemplateId?: Types.ObjectId | null;
  imageUrl?: string | null;
}

const cropSchema = createTenantSchema<CropDocument>(
  {
    name: {
      type: String,
      required: [true, "Crop name is required"],
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: [true, "Crop code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    scientificName: {
      type: String,
      trim: true,
      maxlength: 140,
      default: null,
    },
    category: {
      type: String,
      enum: [...CROP_CATEGORIES],
      default: "cereal",
      index: true,
    },
    status: {
      type: String,
      enum: [...CROP_STATUSES],
      default: "active",
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
    configuration: {
      defaultDurationDays: { type: Number, min: 1, max: 3650, default: 120 },
      idealPhMin: { type: Number, min: 0, max: 14, default: null },
      idealPhMax: { type: Number, min: 0, max: 14, default: null },
      idealTempMinC: { type: Number, min: -40, max: 60, default: null },
      idealTempMaxC: { type: Number, min: -40, max: 60, default: null },
      waterRequirementLevel: {
        type: String,
        enum: [...WATER_REQUIREMENT_LEVELS],
        default: "moderate",
      },
      spacingRowCm: { type: Number, min: 0, default: null },
      spacingPlantCm: { type: Number, min: 0, default: null },
      defaultYieldPerHectare: { type: Number, min: 0, default: null },
      yieldUnit: {
        type: String,
        enum: [...YIELD_UNITS],
        default: "tonnes",
      },
      supportsTransplanting: { type: Boolean, default: false },
      recommendedSoilTypes: {
        type: [String],
        enum: [...SOIL_TYPES],
        default: [],
      },
    },
    defaultLifecycleTemplateId: {
      type: Schema.Types.ObjectId,
      ref: "CropLifecycleTemplate",
      default: null,
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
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
      {
        fields: { organizationId: 1, category: 1, status: 1 },
      },
    ],
  }
);

export const CropModel = getOrCreateModel<CropDocument>("Crop", cropSchema);
