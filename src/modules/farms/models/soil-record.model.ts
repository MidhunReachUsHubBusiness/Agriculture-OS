import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import { SOIL_TYPES, type SoilType } from "./plot.model";

export type FertilityRating = "low" | "moderate" | "optimal" | "high";

export interface SoilRecordDocument extends TenantDocumentFields {
  farmId: Types.ObjectId;
  plotId?: Types.ObjectId | null;
  testedAt: Date;
  sampleCode?: string | null;
  labName?: string | null;
  sampleDepthCm?: number | null;
  soilType: SoilType;
  phLevel: number;
  organicMatterPercent?: number | null;
  fertility: {
    nitrogenPpm?: number | null;
    phosphorusPpm?: number | null;
    potassiumPpm?: number | null;
    cec?: number | null;
    ecDsM?: number | null;
    moisturePercent?: number | null;
    fertilityRating: FertilityRating;
  };
  recommendations?: string | null;
  notes?: string | null;
}

const soilRecordSchema = createTenantSchema<SoilRecordDocument>(
  {
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      required: [true, "farmId is required"],
      index: true,
    },
    plotId: {
      type: Schema.Types.ObjectId,
      ref: "Plot",
      default: null,
      index: true,
    },
    testedAt: {
      type: Date,
      required: true,
      index: true,
    },
    sampleCode: {
      type: String,
      trim: true,
      maxlength: 60,
      default: null,
    },
    labName: {
      type: String,
      trim: true,
      maxlength: 140,
      default: null,
    },
    sampleDepthCm: {
      type: Number,
      min: 1,
      max: 500,
      default: null,
    },
    soilType: {
      type: String,
      enum: [...SOIL_TYPES],
      default: "loam",
    },
    phLevel: {
      type: Number,
      required: true,
      min: 0,
      max: 14,
    },
    organicMatterPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    fertility: {
      nitrogenPpm: { type: Number, min: 0, default: null },
      phosphorusPpm: { type: Number, min: 0, default: null },
      potassiumPpm: { type: Number, min: 0, default: null },
      cec: { type: Number, min: 0, default: null },
      ecDsM: { type: Number, min: 0, default: null },
      moisturePercent: { type: Number, min: 0, max: 100, default: null },
      fertilityRating: {
        type: String,
        enum: ["low", "moderate", "optimal", "high"],
        default: "moderate",
        index: true,
      },
    },
    recommendations: {
      type: String,
      trim: true,
      maxlength: 2000,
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
      { fields: { organizationId: 1, farmId: 1, testedAt: -1 } },
      { fields: { organizationId: 1, plotId: 1, testedAt: -1 } },
    ],
  }
);

export const SoilRecordModel = getOrCreateModel<SoilRecordDocument>(
  "SoilRecord",
  soilRecordSchema
);
