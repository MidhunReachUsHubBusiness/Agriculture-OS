import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  QUALITY_INSPECTION_OUTCOMES,
  type QualityInspectionOutcome,
} from "../constants/harvest.constants";

export interface QualityInspectionDocument extends TenantDocumentFields {
  inspectionCode: string;
  harvestBatchId: Types.ObjectId;
  warehouseId?: Types.ObjectId | null;
  gradeId?: Types.ObjectId | null;
  inspectedAt: Date;
  inspectorName: string;
  moisturePercent?: number | null;
  foreignMatterPercent?: number | null;
  defectPercent?: number | null;
  temperatureC?: number | null;
  outcome: QualityInspectionOutcome;
  observations?: string | null;
  correctiveAction?: string | null;
}

const qualityInspectionSchema = createTenantSchema<QualityInspectionDocument>(
  {
    inspectionCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    harvestBatchId: {
      type: Schema.Types.ObjectId,
      ref: "HarvestBatch",
      required: true,
      index: true,
    },
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      default: null,
    },
    gradeId: {
      type: Schema.Types.ObjectId,
      ref: "ProductGrade",
      default: null,
    },
    inspectedAt: { type: Date, required: true, default: Date.now, index: true },
    inspectorName: { type: String, required: true, trim: true, maxlength: 120 },
    moisturePercent: { type: Number, min: 0, max: 100, default: null },
    foreignMatterPercent: { type: Number, min: 0, max: 100, default: null },
    defectPercent: { type: Number, min: 0, max: 100, default: null },
    temperatureC: { type: Number, min: -60, max: 60, default: null },
    outcome: {
      type: String,
      enum: [...QUALITY_INSPECTION_OUTCOMES],
      required: true,
      index: true,
    },
    observations: { type: String, trim: true, maxlength: 1000, default: null },
    correctiveAction: {
      type: String,
      trim: true,
      maxlength: 600,
      default: null,
    },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, inspectionCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, harvestBatchId: 1, inspectedAt: -1 } },
    ],
  }
);

export const QualityInspectionModel =
  getOrCreateModel<QualityInspectionDocument>(
    "QualityInspection",
    qualityInspectionSchema
  );
