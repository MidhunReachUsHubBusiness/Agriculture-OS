import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface FuelRecordDocument extends TenantDocumentFields {
  fuelCode: string;
  equipmentId: Types.ObjectId;
  farmId?: Types.ObjectId | null;
  cultivationCycleId?: Types.ObjectId | null;
  operatorEmployeeId?: Types.ObjectId | null;
  fueledAt: Date;
  quantityLiters: number;
  unitCost: number;
  totalCost: number;
  currency: string;
  meterHoursAtFill: number;
  previousMeterHours?: number | null;
  hoursSinceLastFill?: number | null;
  fuelEfficiencyLitersPerHour?: number | null;
  inventoryItemId?: Types.ObjectId | null;
  warehouseId?: Types.ObjectId | null;
  transactionId?: Types.ObjectId | null;
  supplierOrStation?: string | null;
  notes?: string | null;
}

const fuelRecordSchema = createTenantSchema<FuelRecordDocument>(
  {
    fuelCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    equipmentId: {
      type: Schema.Types.ObjectId,
      ref: "Equipment",
      required: true,
      index: true,
    },
    farmId: { type: Schema.Types.ObjectId, ref: "Farm", default: null, index: true },
    cultivationCycleId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationCycle",
      default: null,
      index: true,
    },
    operatorEmployeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    fueledAt: { type: Date, required: true, default: Date.now, index: true },
    quantityLiters: { type: Number, required: true, min: 0.01 },
    unitCost: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    meterHoursAtFill: { type: Number, required: true, min: 0 },
    previousMeterHours: { type: Number, min: 0, default: null },
    hoursSinceLastFill: { type: Number, min: 0, default: null },
    fuelEfficiencyLitersPerHour: { type: Number, min: 0, default: null },
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryItem",
      default: null,
    },
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      default: null,
    },
    transactionId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryTransaction",
      default: null,
    },
    supplierOrStation: {
      type: String,
      trim: true,
      maxlength: 140,
      default: null,
    },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, fuelCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, equipmentId: 1, fueledAt: -1 } },
    ],
  }
);

export const FuelRecordModel = getOrCreateModel<FuelRecordDocument>(
  "FuelRecord",
  fuelRecordSchema
);
