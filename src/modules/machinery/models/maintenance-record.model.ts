import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  type MaintenanceStatus,
  type MaintenanceType,
} from "../constants/machinery.constants";

export interface MaintenancePartUsedLine {
  inventoryItemId?: Types.ObjectId | null;
  warehouseId?: Types.ObjectId | null;
  batchId?: Types.ObjectId | null;
  partName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  transactionId?: Types.ObjectId | null;
}

export interface MaintenanceRecordDocument extends TenantDocumentFields {
  recordNumber: string;
  equipmentId: Types.ObjectId;
  maintenanceType: MaintenanceType;
  status: MaintenanceStatus;
  scheduledDate: Date;
  completedDate?: Date | null;
  meterHoursAtService?: number | null;
  nextServiceDueHours?: number | null;
  nextServiceDueDate?: Date | null;
  performedBy?: string | null;
  vendorName?: string | null;
  laborCost: number;
  partsCost: number;
  totalCost: number;
  currency: string;
  partsUsed: MaintenancePartUsedLine[];
  issueDescription: string;
  workPerformed?: string | null;
  notes?: string | null;
}

const maintenanceRecordSchema =
  createTenantSchema<MaintenanceRecordDocument>(
    {
      recordNumber: {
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
      maintenanceType: {
        type: String,
        enum: [...MAINTENANCE_TYPES],
        default: "preventive",
        index: true,
      },
      status: {
        type: String,
        enum: [...MAINTENANCE_STATUSES],
        default: "scheduled",
        index: true,
      },
      scheduledDate: { type: Date, required: true, index: true },
      completedDate: { type: Date, default: null },
      meterHoursAtService: { type: Number, min: 0, default: null },
      nextServiceDueHours: { type: Number, min: 0, default: null },
      nextServiceDueDate: { type: Date, default: null },
      performedBy: { type: String, trim: true, maxlength: 140, default: null },
      vendorName: { type: String, trim: true, maxlength: 140, default: null },
      laborCost: { type: Number, min: 0, default: 0 },
      partsCost: { type: Number, min: 0, default: 0 },
      totalCost: { type: Number, min: 0, default: 0 },
      currency: { type: String, trim: true, uppercase: true, default: "USD" },
      partsUsed: {
        type: [
          {
            _id: false,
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
            batchId: {
              type: Schema.Types.ObjectId,
              ref: "InventoryBatch",
              default: null,
            },
            partName: { type: String, required: true, trim: true, maxlength: 160 },
            quantity: { type: Number, required: true, min: 0.0001 },
            unitCost: { type: Number, required: true, min: 0 },
            totalCost: { type: Number, required: true, min: 0 },
            transactionId: {
              type: Schema.Types.ObjectId,
              ref: "InventoryTransaction",
              default: null,
            },
          },
        ],
        default: [],
      },
      issueDescription: {
        type: String,
        required: true,
        trim: true,
        maxlength: 600,
      },
      workPerformed: { type: String, trim: true, maxlength: 1000, default: null },
      notes: { type: String, trim: true, maxlength: 1000, default: null },
    },
    {
      indexes: [
        {
          fields: { organizationId: 1, recordNumber: 1 },
          options: {
            unique: true,
            partialFilterExpression: { deletedAt: null },
          },
        },
        { fields: { organizationId: 1, equipmentId: 1, scheduledDate: -1 } },
      ],
    }
  );

export const MaintenanceRecordModel =
  getOrCreateModel<MaintenanceRecordDocument>(
    "MaintenanceRecord",
    maintenanceRecordSchema
  );
