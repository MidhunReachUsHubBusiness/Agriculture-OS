import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  WAGE_PAY_BASES,
  WAGE_RECORD_STATUSES,
  type WagePayBasis,
  type WageRecordStatus,
} from "../constants/workforce.constants";

export interface WageRecordDocument extends TenantDocumentFields {
  wageCode: string;
  employeeId: Types.ObjectId;
  payBasis: WagePayBasis;
  periodStart: Date;
  periodEnd: Date;
  farmId?: Types.ObjectId | null;
  plotId?: Types.ObjectId | null;
  cultivationCycleId?: Types.ObjectId | null;
  daysWorked: number;
  regularHours: number;
  overtimeHours: number;
  baseRate: number;
  regularPay: number;
  overtimePay: number;
  bonusAmount: number;
  deductionAmount: number;
  totalGrossPay: number;
  currency: string;
  workCompletedSummary?: string | null;
  status: WageRecordStatus;
  approvedByUserId?: Types.ObjectId | null;
  approvedByName?: string | null;
  approvedAt?: Date | null;
  paidAt?: Date | null;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  notes?: string | null;
}

const wageRecordSchema = createTenantSchema<WageRecordDocument>(
  {
    wageCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    payBasis: {
      type: String,
      enum: [...WAGE_PAY_BASES],
      required: true,
    },
    periodStart: { type: Date, required: true, index: true },
    periodEnd: { type: Date, required: true },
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
      index: true,
    },
    cultivationCycleId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationCycle",
      default: null,
      index: true,
    },
    daysWorked: { type: Number, min: 0, default: 0 },
    regularHours: { type: Number, min: 0, default: 0 },
    overtimeHours: { type: Number, min: 0, default: 0 },
    baseRate: { type: Number, min: 0, required: true },
    regularPay: { type: Number, min: 0, required: true },
    overtimePay: { type: Number, min: 0, default: 0 },
    bonusAmount: { type: Number, min: 0, default: 0 },
    deductionAmount: { type: Number, min: 0, default: 0 },
    totalGrossPay: { type: Number, min: 0, required: true },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    workCompletedSummary: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    status: {
      type: String,
      enum: [...WAGE_RECORD_STATUSES],
      default: "draft",
      index: true,
    },
    approvedByUserId: { type: Schema.Types.ObjectId, default: null },
    approvedByName: { type: String, trim: true, maxlength: 120, default: null },
    approvedAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    paymentMethod: { type: String, trim: true, maxlength: 60, default: null },
    paymentReference: { type: String, trim: true, maxlength: 80, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, wageCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, farmId: 1, periodStart: -1 } },
      { fields: { organizationId: 1, cultivationCycleId: 1, periodStart: -1 } },
    ],
  }
);

export const WageRecordModel = getOrCreateModel<WageRecordDocument>(
  "WageRecord",
  wageRecordSchema
);
