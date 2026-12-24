import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  CULTIVATION_ACTIVITY_TYPES,
  DISEASE_SEVERITIES,
  type CultivationActivityType,
  type DiseaseSeverity,
} from "../constants/cultivation.constants";

export interface CultivationActivityDocument extends TenantDocumentFields {
  cultivationCycleId: Types.ObjectId;
  stageId?: Types.ObjectId | null;
  farmId: Types.ObjectId;
  plotId: Types.ObjectId;
  cropId: Types.ObjectId;
  activityType: CultivationActivityType;
  title: string;
  performedAt: Date;
  performedByUserId: Types.ObjectId;
  performedByName: string;
  details: {
    // Planting
    seedQuantityKg?: number | null;
    plantCount?: number | null;
    spacingNotes?: string | null;
    // Fertilizer / Pesticide
    productName?: string | null;
    activeIngredient?: string | null;
    dosage?: number | null;
    dosageUnit?: string | null;
    applicationMethod?: string | null;
    targetPestOrDeficiency?: string | null;
    // Irrigation
    waterVolumeLiters?: number | null;
    durationMinutes?: number | null;
    irrigationMethod?: string | null;
    // Growth measurement
    averageHeightCm?: number | null;
    plantDensityPerSqm?: number | null;
    healthScore?: number | null;
    // Inspection / Disease
    severity?: DiseaseSeverity | null;
    affectedAreaPercent?: number | null;
    symptoms?: string | null;
    correctiveAction?: string | null;
  };
  notes?: string | null;
  inventoryConsumption?: {
    itemId: Types.ObjectId;
    itemName: string;
    warehouseId: Types.ObjectId;
    batchId?: Types.ObjectId | null;
    quantity: number;
    unit: string;
    totalCost: number;
    transactionId: Types.ObjectId;
  } | null;
}

const cultivationActivitySchema =
  createTenantSchema<CultivationActivityDocument>(
    {
      cultivationCycleId: {
        type: Schema.Types.ObjectId,
        ref: "CultivationCycle",
        required: true,
        index: true,
      },
      stageId: {
        type: Schema.Types.ObjectId,
        ref: "CultivationStage",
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
      cropId: {
        type: Schema.Types.ObjectId,
        ref: "Crop",
        required: true,
        index: true,
      },
      activityType: {
        type: String,
        enum: [...CULTIVATION_ACTIVITY_TYPES],
        required: true,
        index: true,
      },
      title: {
        type: String,
        required: [true, "Activity title is required"],
        trim: true,
        maxlength: 160,
      },
      performedAt: {
        type: Date,
        required: true,
        index: true,
      },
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
      details: {
        seedQuantityKg: { type: Number, min: 0, default: null },
        plantCount: { type: Number, min: 0, default: null },
        spacingNotes: { type: String, trim: true, maxlength: 200, default: null },
        productName: { type: String, trim: true, maxlength: 140, default: null },
        activeIngredient: { type: String, trim: true, maxlength: 140, default: null },
        dosage: { type: Number, min: 0, default: null },
        dosageUnit: { type: String, trim: true, maxlength: 40, default: null },
        applicationMethod: { type: String, trim: true, maxlength: 100, default: null },
        targetPestOrDeficiency: { type: String, trim: true, maxlength: 160, default: null },
        waterVolumeLiters: { type: Number, min: 0, default: null },
        durationMinutes: { type: Number, min: 0, default: null },
        irrigationMethod: { type: String, trim: true, maxlength: 80, default: null },
        averageHeightCm: { type: Number, min: 0, default: null },
        plantDensityPerSqm: { type: Number, min: 0, default: null },
        healthScore: { type: Number, min: 1, max: 10, default: null },
        severity: {
          type: String,
          enum: [...DISEASE_SEVERITIES, null],
          default: null,
        },
        affectedAreaPercent: { type: Number, min: 0, max: 100, default: null },
        symptoms: { type: String, trim: true, maxlength: 500, default: null },
        correctiveAction: { type: String, trim: true, maxlength: 500, default: null },
      },
      notes: {
        type: String,
        trim: true,
        maxlength: 2000,
        default: null,
      },
      inventoryConsumption: {
        type: {
          _id: false,
          itemId: { type: Schema.Types.ObjectId, ref: "InventoryItem", required: true },
          itemName: { type: String, required: true, trim: true, maxlength: 160 },
          warehouseId: { type: Schema.Types.ObjectId, ref: "Warehouse", required: true },
          batchId: { type: Schema.Types.ObjectId, ref: "InventoryBatch", default: null },
          quantity: { type: Number, required: true, min: 0.0001 },
          unit: { type: String, required: true, trim: true, maxlength: 30 },
          totalCost: { type: Number, required: true, min: 0 },
          transactionId: {
            type: Schema.Types.ObjectId,
            ref: "InventoryTransaction",
            required: true,
          },
        },
        default: null,
      },
    },
    {
      indexes: [
        { fields: { organizationId: 1, cultivationCycleId: 1, performedAt: -1 } },
        { fields: { organizationId: 1, activityType: 1, performedAt: -1 } },
      ],
    }
  );

export const CultivationActivityModel =
  getOrCreateModel<CultivationActivityDocument>(
    "CultivationActivity",
    cultivationActivitySchema
  );
