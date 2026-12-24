import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  STORAGE_LOCATION_STATUSES,
  STORAGE_LOCATION_TYPES,
  type StorageLocationStatus,
  type StorageLocationType,
} from "@/modules/harvest/constants/harvest.constants";

export interface StorageLocationDocument extends TenantDocumentFields {
  warehouseId: Types.ObjectId;
  name: string;
  code: string;
  locationType: StorageLocationType;
  status: StorageLocationStatus;
  capacityKg: number;
  currentOccupancyKg: number;
  targetTempC?: number | null;
  targetHumidityPercent?: number | null;
  aisle?: string | null;
  row?: string | null;
  notes?: string | null;
}

const storageLocationSchema = createTenantSchema<StorageLocationDocument>(
  {
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Storage location name is required"],
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: [true, "Storage location code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    locationType: {
      type: String,
      enum: [...STORAGE_LOCATION_TYPES],
      default: "zone",
      index: true,
    },
    status: {
      type: String,
      enum: [...STORAGE_LOCATION_STATUSES],
      default: "active",
      index: true,
    },
    capacityKg: { type: Number, min: 0, default: 0 },
    currentOccupancyKg: { type: Number, min: 0, default: 0 },
    targetTempC: { type: Number, min: -60, max: 60, default: null },
    targetHumidityPercent: { type: Number, min: 0, max: 100, default: null },
    aisle: { type: String, trim: true, maxlength: 40, default: null },
    row: { type: String, trim: true, maxlength: 40, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, warehouseId: 1, code: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, status: 1 } },
    ],
  }
);

export const StorageLocationModel = getOrCreateModel<StorageLocationDocument>(
  "StorageLocation",
  storageLocationSchema
);
