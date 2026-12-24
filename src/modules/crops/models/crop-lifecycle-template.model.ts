import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface LifecycleStageTemplateItem {
  order: number;
  stageKey: string;
  name: string;
  description?: string | null;
  estimatedDurationDays: number;
  offsetStartDay: number;
  isRequired: boolean;
  checklistItems: string[];
}

export interface CropLifecycleTemplateDocument extends TenantDocumentFields {
  cropId: Types.ObjectId;
  name: string;
  description?: string | null;
  isDefault: boolean;
  stages: LifecycleStageTemplateItem[];
}

const cropLifecycleTemplateSchema =
  createTenantSchema<CropLifecycleTemplateDocument>(
    {
      cropId: {
        type: Schema.Types.ObjectId,
        ref: "Crop",
        required: [true, "cropId is required"],
        index: true,
      },
      name: {
        type: String,
        required: [true, "Template name is required"],
        trim: true,
        maxlength: 140,
      },
      description: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: null,
      },
      isDefault: {
        type: Boolean,
        default: false,
      },
      stages: {
        type: [
          {
            _id: false,
            order: { type: Number, required: true, min: 1 },
            stageKey: { type: String, required: true, trim: true, maxlength: 80 },
            name: { type: String, required: true, trim: true, maxlength: 120 },
            description: { type: String, trim: true, maxlength: 500, default: null },
            estimatedDurationDays: { type: Number, required: true, min: 1, max: 1000 },
            offsetStartDay: { type: Number, required: true, min: 0, max: 3650 },
            isRequired: { type: Boolean, default: true },
            checklistItems: { type: [String], default: [] },
          },
        ],
        required: true,
        validate: {
          validator: (arr: LifecycleStageTemplateItem[]) => arr.length > 0,
          message: "At least one lifecycle stage is required",
        },
      },
    },
    {
      indexes: [
        {
          fields: { organizationId: 1, cropId: 1, name: 1 },
          options: {
            unique: true,
            partialFilterExpression: { deletedAt: null },
          },
        },
      ],
    }
  );

export const CropLifecycleTemplateModel =
  getOrCreateModel<CropLifecycleTemplateDocument>(
    "CropLifecycleTemplate",
    cropLifecycleTemplateSchema
  );
