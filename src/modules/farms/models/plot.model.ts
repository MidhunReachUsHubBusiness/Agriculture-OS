import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import type { AreaUnit } from "../utils/area";

import {
  IRRIGATION_TYPES,
  PLOT_STATUSES,
  SOIL_TYPES,
  type IrrigationType,
  type PlotStatus,
  type SoilType,
} from "../constants/farm.constants";

export {
  IRRIGATION_TYPES,
  PLOT_STATUSES,
  SOIL_TYPES,
  type IrrigationType,
  type PlotStatus,
  type SoilType,
};

export interface PlotUtilizationEntry {
  _id?: Types.ObjectId;
  periodLabel: string;
  usageType: "cultivation" | "fallow" | "soil_restoration" | "pasture" | "preparation";
  cropOrActivity: string;
  startedAt: Date;
  endedAt?: Date | null;
  yieldSummary?: string | null;
  notes?: string | null;
  recordedBy?: Types.ObjectId | null;
  recordedAt: Date;
}

export interface PlotDocument extends TenantDocumentFields {
  farmId: Types.ObjectId;
  name: string;
  code: string;
  area: {
    value: number;
    unit: AreaUnit;
  };
  areaHectares: number;
  soilType: SoilType;
  status: PlotStatus;
  irrigationType: IrrigationType;
  boundaries: {
    description?: string | null;
    shapeType?: "polygon" | "rectangle" | "custom";
    coordinates: { lat: number; lng: number }[];
    elevationMeters?: number | null;
    slopePercent?: number | null;
  };
  gpsCenter: {
    latitude?: number | null;
    longitude?: number | null;
  };
  ownership: {
    type: "owned" | "leased" | "shared" | "cooperative";
    landlordName?: string | null;
    leaseReference?: string | null;
    leaseStartDate?: Date | null;
    leaseEndDate?: Date | null;
    annualLeaseCost?: number | null;
  };
  utilizationHistory: PlotUtilizationEntry[];
  notes?: string | null;
}

const plotSchema = createTenantSchema<PlotDocument>(
  {
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      required: [true, "Parent farmId is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Plot name is required"],
      trim: true,
      maxlength: 140,
    },
    code: {
      type: String,
      required: [true, "Plot code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    area: {
      value: { type: Number, required: true, min: 0.01 },
      unit: { type: String, enum: ["acres", "hectares"], default: "hectares" },
    },
    areaHectares: {
      type: Number,
      required: true,
      min: 0.001,
    },
    soilType: {
      type: String,
      enum: [...SOIL_TYPES],
      default: "loam",
      index: true,
    },
    status: {
      type: String,
      enum: [...PLOT_STATUSES],
      default: "available",
      index: true,
    },
    irrigationType: {
      type: String,
      enum: [...IRRIGATION_TYPES],
      default: "rainfed",
    },
    boundaries: {
      description: { type: String, trim: true, maxlength: 1000, default: null },
      shapeType: {
        type: String,
        enum: ["polygon", "rectangle", "custom"],
        default: "polygon",
      },
      coordinates: {
        type: [
          {
            _id: false,
            lat: { type: Number, required: true, min: -90, max: 90 },
            lng: { type: Number, required: true, min: -180, max: 180 },
          },
        ],
        default: [],
      },
      elevationMeters: { type: Number, default: null },
      slopePercent: { type: Number, min: 0, max: 100, default: null },
    },
    gpsCenter: {
      latitude: { type: Number, min: -90, max: 90, default: null },
      longitude: { type: Number, min: -180, max: 180, default: null },
    },
    ownership: {
      type: {
        type: String,
        enum: ["owned", "leased", "shared", "cooperative"],
        default: "owned",
      },
      landlordName: { type: String, trim: true, default: null },
      leaseReference: { type: String, trim: true, default: null },
      leaseStartDate: { type: Date, default: null },
      leaseEndDate: { type: Date, default: null },
      annualLeaseCost: { type: Number, min: 0, default: null },
    },
    utilizationHistory: {
      type: [
        {
          periodLabel: { type: String, required: true, trim: true, maxlength: 80 },
          usageType: {
            type: String,
            enum: [
              "cultivation",
              "fallow",
              "soil_restoration",
              "pasture",
              "preparation",
            ],
            required: true,
          },
          cropOrActivity: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160,
          },
          startedAt: { type: Date, required: true },
          endedAt: { type: Date, default: null },
          yieldSummary: { type: String, trim: true, maxlength: 200, default: null },
          notes: { type: String, trim: true, maxlength: 1000, default: null },
          recordedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
          recordedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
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
        fields: { organizationId: 1, farmId: 1, code: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      {
        fields: { organizationId: 1, farmId: 1, status: 1 },
      },
      {
        fields: { organizationId: 1, soilType: 1 },
      },
    ],
  }
);

export const PlotModel = getOrCreateModel<PlotDocument>("Plot", plotSchema);
