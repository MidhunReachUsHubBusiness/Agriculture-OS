import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  EMPLOYEE_CATEGORIES,
  EMPLOYEE_DEPARTMENTS,
  EMPLOYEE_DOCUMENT_TYPES,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  WAGE_PAY_BASES,
  type EmployeeCategory,
  type EmployeeDepartment,
  type EmployeeDocumentType,
  type EmployeeStatus,
  type EmploymentType,
  type WagePayBasis,
} from "../constants/workforce.constants";

export interface EmployeeDocumentAttachment {
  _id?: Types.ObjectId;
  title: string;
  docType: EmployeeDocumentType;
  fileUrl: string;
  mimeType?: string | null;
  uploadedAt: Date;
  uploadedByName: string;
}

export interface EmployeeDocument extends TenantDocumentFields {
  employeeCode: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  category: EmployeeCategory;
  department: EmployeeDepartment;
  designation?: string | null;
  assignedFarmId?: Types.ObjectId | null;
  linkedMembershipId?: Types.ObjectId | null;
  employmentType: EmploymentType;
  hireDate: Date;
  endDate?: Date | null;
  wageConfig: {
    payBasis: WagePayBasis;
    baseRate: number;
    overtimeHourlyRate: number;
    currency: string;
    standardHoursPerDay: number;
  };
  emergencyContact: {
    name?: string | null;
    phone?: string | null;
    relationship?: string | null;
  };
  documents: EmployeeDocumentAttachment[];
  status: EmployeeStatus;
  notes?: string | null;
}

const employeeSchema = createTenantSchema<EmployeeDocument>(
  {
    employeeCode: {
      type: String,
      required: [true, "Employee code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    fullName: {
      type: String,
      required: [true, "Employee full name is required"],
      trim: true,
      maxlength: 140,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 160,
      default: null,
    },
    phone: { type: String, trim: true, maxlength: 40, default: null },
    category: {
      type: String,
      enum: [...EMPLOYEE_CATEGORIES],
      default: "daily_wage",
      index: true,
    },
    department: {
      type: String,
      enum: [...EMPLOYEE_DEPARTMENTS],
      default: "field_operations",
      index: true,
    },
    designation: { type: String, trim: true, maxlength: 120, default: null },
    assignedFarmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      default: null,
      index: true,
    },
    linkedMembershipId: {
      type: Schema.Types.ObjectId,
      ref: "Membership",
      default: null,
    },
    employmentType: {
      type: String,
      enum: [...EMPLOYMENT_TYPES],
      default: "full_time",
    },
    hireDate: { type: Date, required: true, default: Date.now },
    endDate: { type: Date, default: null },
    wageConfig: {
      payBasis: {
        type: String,
        enum: [...WAGE_PAY_BASES],
        default: "daily",
      },
      baseRate: { type: Number, min: 0, default: 0 },
      overtimeHourlyRate: { type: Number, min: 0, default: 0 },
      currency: { type: String, trim: true, uppercase: true, default: "USD" },
      standardHoursPerDay: { type: Number, min: 1, max: 24, default: 8 },
    },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 120, default: null },
      phone: { type: String, trim: true, maxlength: 40, default: null },
      relationship: { type: String, trim: true, maxlength: 60, default: null },
    },
    documents: {
      type: [
        {
          title: { type: String, required: true, trim: true, maxlength: 160 },
          docType: {
            type: String,
            enum: [...EMPLOYEE_DOCUMENT_TYPES],
            default: "other",
          },
          fileUrl: { type: String, required: true, trim: true, maxlength: 600 },
          mimeType: { type: String, trim: true, maxlength: 100, default: null },
          uploadedAt: { type: Date, default: Date.now },
          uploadedByName: { type: String, required: true, trim: true, maxlength: 120 },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: [...EMPLOYEE_STATUSES],
      default: "active",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, employeeCode: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, department: 1, status: 1 } },
      { fields: { organizationId: 1, assignedFarmId: 1, status: 1 } },
    ],
  }
);

export const EmployeeModel = getOrCreateModel<EmployeeDocument>(
  "Employee",
  employeeSchema
);
