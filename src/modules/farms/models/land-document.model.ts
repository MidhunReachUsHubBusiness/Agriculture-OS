import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

import {
  LAND_DOCUMENT_CATEGORIES,
  type LandDocumentCategory,
} from "../constants/farm.constants";

export { LAND_DOCUMENT_CATEGORIES, type LandDocumentCategory };

export interface LandDocumentRecord extends TenantDocumentFields {
  farmId: Types.ObjectId;
  plotId?: Types.ObjectId | null;
  title: string;
  category: LandDocumentCategory;
  file: {
    url: string;
    key?: string | null;
    provider: "s3" | "cloudinary" | "external";
    mimeType?: string | null;
    sizeBytes?: number | null;
    originalFilename?: string | null;
  };
  issuedAt?: Date | null;
  expiresAt?: Date | null;
  notes?: string | null;
}

const landDocumentSchema = createTenantSchema<LandDocumentRecord>(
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
    title: {
      type: String,
      required: [true, "Document title is required"],
      trim: true,
      maxlength: 160,
    },
    category: {
      type: String,
      enum: [...LAND_DOCUMENT_CATEGORIES],
      default: "other",
      index: true,
    },
    file: {
      url: { type: String, required: true, trim: true, maxlength: 1000 },
      key: { type: String, trim: true, default: null },
      provider: {
        type: String,
        enum: ["s3", "cloudinary", "external"],
        default: "external",
      },
      mimeType: { type: String, trim: true, default: null },
      sizeBytes: { type: Number, min: 0, default: null },
      originalFilename: { type: String, trim: true, default: null },
    },
    issuedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      { fields: { organizationId: 1, farmId: 1, category: 1 } },
      { fields: { organizationId: 1, plotId: 1 } },
    ],
  }
);

export const LandDocumentModel = getOrCreateModel<LandDocumentRecord>(
  "LandDocument",
  landDocumentSchema
);
