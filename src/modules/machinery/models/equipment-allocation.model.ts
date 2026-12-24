import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  ALLOCATION_STATUSES,
  type AllocationStatus,
} from "../constants/machinery.constants";

export interface EquipmentAllocationDocument extends TenantDocumentFields {
  allocationCode: string;
  equipmentId: Types.ObjectId;
  farmId: Types.ObjectId;
  plotId?: Types.ObjectId | null;
  cultivationCycleId?: Types.ObjectId | null;
  operatorEmployeeId?: Types.ObjectId | null;
  operatorName?: string | null;
  taskDescription: string;
  allocatedFrom: Date;
  allocatedTo?: Date | null;
  returnedAt?: Date | null;
  startMeterHours: number;
  endMeterHours?: number | null;
  operatingHoursLogged: number;
  status: AllocationStatus;
  notes?: string | null;
}

const equipmentAllocationSchema =
  createTenantSchema<EquipmentAllocationDocument>(
    {
      allocationCode: {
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
      farmId: {
        type: Schema.Types.ObjectId,
        ref: "Farm",
        required: true,
        index: true,
      },
      plotId: { type: Schema.Types.ObjectId, ref: "Plot", default: null },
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
      operatorName: { type: String, trim: true, maxlength: 120, default: null },
      taskDescription: {
        type: String,
        required: true,
        trim: true,
        maxlength: 300,
      },
      allocatedFrom: { type: Date, required: true, index: true },
      allocatedTo: { type: Date, default: null },
      returnedAt: { type: Date, default: null },
      startMeterHours: { type: Number, min: 0, default: 0 },
      endMeterHours: { type: Number, min: 0, default: null },
      operatingHoursLogged: { type: Number, min: 0, default: 0 },
      status: {
        type: String,
        enum: [...ALLOCATION_STATUSES],
        default: "active",
        index: true,
      },
      notes: { type: String, trim: true, maxlength: 1000, default: null },
    },
    {
      indexes: [
        {
          fields: { organizationId: 1, allocationCode: 1 },
          options: {
            unique: true,
            partialFilterExpression: { deletedAt: null },
          },
        },
        { fields: { organizationId: 1, equipmentId: 1, status: 1 } },
      ],
    }
  );

export const EquipmentAllocationModel =
  getOrCreateModel<EquipmentAllocationDocument>(
    "EquipmentAllocation",
    equipmentAllocationSchema
  );
