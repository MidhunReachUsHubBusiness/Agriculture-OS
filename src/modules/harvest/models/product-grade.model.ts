import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface ProductGradeDocument extends TenantDocumentFields {
  name: string;
  code: string;
  cropId?: Types.ObjectId | null;
  rankOrder: number;
  maxMoisturePercent?: number | null;
  maxDefectPercent?: number | null;
  priceMultiplier: number;
  description?: string | null;
  isActive: boolean;
}

const productGradeSchema = createTenantSchema<ProductGradeDocument>(
  {
    name: {
      type: String,
      required: [true, "Grade name is required"],
      trim: true,
      maxlength: 100,
    },
    code: {
      type: String,
      required: [true, "Grade code is required"],
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    cropId: {
      type: Schema.Types.ObjectId,
      ref: "Crop",
      default: null,
      index: true,
    },
    rankOrder: { type: Number, min: 1, default: 1 },
    maxMoisturePercent: { type: Number, min: 0, max: 100, default: null },
    maxDefectPercent: { type: Number, min: 0, max: 100, default: null },
    priceMultiplier: { type: Number, min: 0, default: 1 },
    description: { type: String, trim: true, maxlength: 500, default: null },
    isActive: { type: Boolean, default: true, index: true },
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
      { fields: { organizationId: 1, rankOrder: 1 } },
    ],
  }
);

export const ProductGradeModel = getOrCreateModel<ProductGradeDocument>(
  "ProductGrade",
  productGradeSchema
);
