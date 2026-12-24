import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  ATTENDANCE_STATUSES,
  type AttendanceStatus,
} from "../constants/workforce.constants";

export interface AttendanceCorrectionEntry {
  _id?: Types.ObjectId;
  correctedAt: Date;
  correctedByUserId: Types.ObjectId;
  correctedByName: string;
  reason: string;
  previousStatus: AttendanceStatus;
  previousCheckInAt?: Date | null;
  previousCheckOutAt?: Date | null;
}

export interface AttendanceDocument extends TenantDocumentFields {
  employeeId: Types.ObjectId;
  dateKey: string; // YYYY-MM-DD
  attendanceDate: Date;
  farmId?: Types.ObjectId | null;
  plotId?: Types.ObjectId | null;
  cultivationCycleId?: Types.ObjectId | null;
  status: AttendanceStatus;
  checkInAt?: Date | null;
  checkOutAt?: Date | null;
  regularHours: number;
  overtimeHours: number;
  totalHours: number;
  correctionHistory: AttendanceCorrectionEntry[];
  notes?: string | null;
}

const attendanceSchema = createTenantSchema<AttendanceDocument>(
  {
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    attendanceDate: { type: Date, required: true, index: true },
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      default: null,
      index: true,
    },
    plotId: {
      type: Schema.Types.ObjectId,
      ref: "Plot",
      default: null,
    },
    cultivationCycleId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationCycle",
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: [...ATTENDANCE_STATUSES],
      default: "present",
      index: true,
    },
    checkInAt: { type: Date, default: null },
    checkOutAt: { type: Date, default: null },
    regularHours: { type: Number, min: 0, default: 0 },
    overtimeHours: { type: Number, min: 0, default: 0 },
    totalHours: { type: Number, min: 0, default: 0 },
    correctionHistory: {
      type: [
        {
          correctedAt: { type: Date, required: true, default: Date.now },
          correctedByUserId: { type: Schema.Types.ObjectId, required: true },
          correctedByName: { type: String, required: true, trim: true, maxlength: 120 },
          reason: { type: String, required: true, trim: true, maxlength: 400 },
          previousStatus: { type: String, enum: [...ATTENDANCE_STATUSES], required: true },
          previousCheckInAt: { type: Date, default: null },
          previousCheckOutAt: { type: Date, default: null },
        },
      ],
      default: [],
    },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, employeeId: 1, dateKey: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, attendanceDate: -1, status: 1 } },
    ],
  }
);

export const AttendanceModel = getOrCreateModel<AttendanceDocument>(
  "Attendance",
  attendanceSchema
);
