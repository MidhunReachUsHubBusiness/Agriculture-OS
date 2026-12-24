import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface ProductDocument extends TenantDocumentFields {
  sku: string;
  name: string;
  description?: string | null;
  cropId?: Types.ObjectId | null;
  inventoryItemId?: Types.ObjectId | null;
  unit: string;
  basePrice: number;
  taxRatePercent: number;
  currency: string;
  requiresBatchTraceability: boolean;
  isActive: boolean;
}

const productSchema = createTenantSchema<ProductDocument>(
  {
    sku: {
      type: String,
      required: [true, "Product SKU is required"],
      trim: true,
      uppercase: true,
      maxlength: 60,
    },
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: 160,
    },
    description: { type: String, trim: true, maxlength: 1000, default: null },
    cropId: { type: Schema.Types.ObjectId, ref: "Crop", default: null },
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryItem",
      default: null,
      index: true,
    },
    unit: { type: String, required: true, trim: true, default: "kg" },
    basePrice: { type: Number, required: true, min: 0 },
    taxRatePercent: { type: Number, min: 0, max: 100, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    requiresBatchTraceability: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, sku: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
    ],
  }
);

export const ProductModel = getOrCreateModel<ProductDocument>(
  "Product",
  productSchema
);
