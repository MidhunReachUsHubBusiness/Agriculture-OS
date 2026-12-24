import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface PriceListItemEntry {
  productId: Types.ObjectId;
  unitPrice: number;
  minQuantity: number;
  discountPercent: number;
}

export interface PriceListDocument extends TenantDocumentFields {
  code: string;
  name: string;
  customerId?: Types.ObjectId | null;
  currency: string;
  validFrom?: Date | null;
  validTo?: Date | null;
  items: PriceListItemEntry[];
  isActive: boolean;
  notes?: string | null;
}

const priceListSchema = createTenantSchema<PriceListDocument>(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    validFrom: { type: Date, default: null },
    validTo: { type: Date, default: null },
    items: {
      type: [
        {
          _id: false,
          productId: {
            type: Schema.Types.ObjectId,
            ref: "Product",
            required: true,
          },
          unitPrice: { type: Number, required: true, min: 0 },
          minQuantity: { type: Number, min: 0, default: 0 },
          discountPercent: { type: Number, min: 0, max: 100, default: 0 },
        },
      ],
      default: [],
    },
    isActive: { type: Boolean, default: true, index: true },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, code: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
    ],
  }
);

export const PriceListModel = getOrCreateModel<PriceListDocument>(
  "PriceList",
  priceListSchema
);
