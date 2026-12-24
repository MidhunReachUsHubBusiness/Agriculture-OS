import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  FUEL_TYPES,
  type EquipmentCategory,
  type EquipmentStatus,
  type FuelType,
} from "../constants/machinery.constants";

export interface EquipmentDocument extends TenantDocumentFields {
  equipmentCode: string;
  name: string;
  category: EquipmentCategory;
  make?: string | null;
  modelName?: string | null;
  serialNumber?: string | null;
  year?: number | null;
  registrationNumber?: string | null;
  fuelType: FuelType;
  assignedFarmId?: Types.ObjectId | null;
  status: EquipmentStatus;
  currentMeterHours: number;
  nextServiceDueHours?: number | null;
  nextServiceDueDate?: Date | null;
  purchaseDate?: Date | null;
  purchaseCost?: number | null;
  currency: string;
  notes?: string | null;
}

const equipmentSchema = createTenantSchema<EquipmentDocument>(
  {
    equipmentCode: {
      type: String,
      required: [true, "Equipment code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: [true, "Equipment name is required"],
      trim: true,
      maxlength: 160,
    },
    category: {
      type: String,
      enum: [...EQUIPMENT_CATEGORIES],
      default: "tractor",
      index: true,
    },
    make: { type: String, trim: true, maxlength: 80, default: null },
    modelName: { type: String, trim: true, maxlength: 80, default: null },
    serialNumber: { type: String, trim: true, maxlength: 100, default: null },
    year: { type: Number, min: 1950, max: 2100, default: null },
    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 60,
      default: null,
    },
    fuelType: {
      type: String,
      enum: [...FUEL_TYPES],
      default: "diesel",
    },
    assignedFarmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: [...EQUIPMENT_STATUSES],
      default: "available",
      index: true,
    },
    currentMeterHours: { type: Number, min: 0, default: 0 },
    nextServiceDueHours: { type: Number, min: 0, default: null },
    nextServiceDueDate: { type: Date, default: null },
    purchaseDate: { type: Date, default: null },
    purchaseCost: { type: Number, min: 0, default: null },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, equipmentCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, category: 1, status: 1 } },
      { fields: { organizationId: 1, assignedFarmId: 1, status: 1 } },
    ],
  }
);

export const EquipmentModel = getOrCreateModel<EquipmentDocument>(
  "Equipment",
  equipmentSchema
);
