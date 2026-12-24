import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  LEAVE_STATUSES,
  LEAVE_TYPES,
  type LeaveStatus,
  type LeaveType,
} from "../constants/workforce.constants";

export interface LeaveDocument extends TenantDocumentFields {
  employeeId: Types.ObjectId;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  totalDays: number;
  isPaid: boolean;
  reason: string;
  status: LeaveStatus;
  reviewedByUserId?: Types.ObjectId | null;
  reviewedByName?: string | null;
  reviewedAt?: Date | null;
  rejectionReason?: string | null;
  notes?: string | null;
}

const leaveSchema = createTenantSchema<LeaveDocument>(
  {
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    leaveType: {
      type: String,
      enum: [...LEAVE_TYPES],
      required: true,
      index: true,
    },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    totalDays: { type: Number, required: true, min: 0.5 },
    isPaid: { type: Boolean, default: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: [...LEAVE_STATUSES],
      default: "pending",
      index: true,
    },
    reviewedByUserId: { type: Schema.Types.ObjectId, default: null },
    reviewedByName: { type: String, trim: true, maxlength: 120, default: null },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      { fields: { organizationId: 1, employeeId: 1, startDate: -1 } },
      { fields: { organizationId: 1, status: 1, startDate: -1 } },
    ],
  }
);

export const LeaveModel = getOrCreateModel<LeaveDocument>("Leave", leaveSchema);
