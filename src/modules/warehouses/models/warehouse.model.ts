import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  WAREHOUSE_STATUSES,
  WAREHOUSE_TYPES,
  type WarehouseStatus,
  type WarehouseType,
} from "@/modules/inventory/constants/inventory.constants";

export interface WarehouseDocument extends TenantDocumentFields {
  name: string;
  code: string;
  type: WarehouseType;
  status: WarehouseStatus;
  farmId?: Types.ObjectId | null;
  address?: string | null;
  capacity: {
    value?: number | null;
    unit?: string | null;
  };
  temperatureControlled: boolean;
  targetTempC?: number | null;
  managerName?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
}

const warehouseSchema = createTenantSchema<WarehouseDocument>(
  {
    name: {
      type: String,
      required: [true, "Warehouse name is required"],
      trim: true,
      maxlength: 140,
    },
    code: {
      type: String,
      required: [true, "Warehouse code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    type: {
      type: String,
      enum: [...WAREHOUSE_TYPES],
      default: "main",
      index: true,
    },
    status: {
      type: String,
      enum: [...WAREHOUSE_STATUSES],
      default: "active",
      index: true,
    },
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      default: null,
      index: true,
    },
    address: { type: String, trim: true, maxlength: 300, default: null },
    capacity: {
      value: { type: Number, min: 0, default: null },
      unit: { type: String, trim: true, maxlength: 40, default: null },
    },
    temperatureControlled: { type: Boolean, default: false },
    targetTempC: { type: Number, min: -60, max: 60, default: null },
    managerName: { type: String, trim: true, maxlength: 120, default: null },
    contactPhone: { type: String, trim: true, maxlength: 40, default: null },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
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
      { fields: { organizationId: 1, status: 1, type: 1 } },
    ],
  }
);

export const WarehouseModel = getOrCreateModel<WarehouseDocument>(
  "Warehouse",
  warehouseSchema
);
