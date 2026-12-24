import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

import {
  WATER_SOURCE_STATUSES,
  WATER_SOURCE_TYPES,
  type WaterSourceStatus,
  type WaterSourceType,
} from "../constants/farm.constants";

export {
  WATER_SOURCE_STATUSES,
  WATER_SOURCE_TYPES,
  type WaterSourceStatus,
  type WaterSourceType,
};

export interface WaterSourceDocument extends TenantDocumentFields {
  farmId: Types.ObjectId;
  plotIds: Types.ObjectId[];
  name: string;
  sourceType: WaterSourceType;
  status: WaterSourceStatus;
  capacity: {
    value?: number | null;
    unit?: "liters" | "cubic_meters" | "gallons";
  };
  flowRate: {
    value?: number | null;
    unit?: "lpm" | "m3_per_hour" | "gpm";
  };
  waterQuality: {
    ph?: number | null;
    tdsPpm?: number | null;
    salinityStatus?: "fresh" | "slightly_saline" | "moderately_saline" | "unsuitable";
    lastTestedAt?: Date | null;
  };
  gpsLocation: {
    latitude?: number | null;
    longitude?: number | null;
  };
  permitNumber?: string | null;
  notes?: string | null;
}

const waterSourceSchema = createTenantSchema<WaterSourceDocument>(
  {
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      required: [true, "farmId is required"],
      index: true,
    },
    plotIds: {
      type: [Schema.Types.ObjectId],
      ref: "Plot",
      default: [],
    },
    name: {
      type: String,
      required: [true, "Water source name is required"],
      trim: true,
      maxlength: 140,
    },
    sourceType: {
      type: String,
      enum: [...WATER_SOURCE_TYPES],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: [...WATER_SOURCE_STATUSES],
      default: "operational",
      index: true,
    },
    capacity: {
      value: { type: Number, min: 0, default: null },
      unit: {
        type: String,
        enum: ["liters", "cubic_meters", "gallons"],
        default: "cubic_meters",
      },
    },
    flowRate: {
      value: { type: Number, min: 0, default: null },
      unit: {
        type: String,
        enum: ["lpm", "m3_per_hour", "gpm"],
        default: "lpm",
      },
    },
    waterQuality: {
      ph: { type: Number, min: 0, max: 14, default: null },
      tdsPpm: { type: Number, min: 0, default: null },
      salinityStatus: {
        type: String,
        enum: ["fresh", "slightly_saline", "moderately_saline", "unsuitable"],
        default: "fresh",
      },
      lastTestedAt: { type: Date, default: null },
    },
    gpsLocation: {
      latitude: { type: Number, min: -90, max: 90, default: null },
      longitude: { type: Number, min: -180, max: 180, default: null },
    },
    permitNumber: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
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
      { fields: { organizationId: 1, farmId: 1, status: 1 } },
      { fields: { organizationId: 1, sourceType: 1 } },
    ],
  }
);

export const WaterSourceModel = getOrCreateModel<WaterSourceDocument>(
  "WaterSource",
  waterSourceSchema
);
