import { z } from "zod";
import {
  emailSchema,
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import {
  ATTENDANCE_STATUSES,
  EMPLOYEE_CATEGORIES,
  EMPLOYEE_DEPARTMENTS,
  EMPLOYEE_DOCUMENT_TYPES,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  LEAVE_STATUSES,
  LEAVE_TYPES,
  WAGE_PAY_BASES,
  WAGE_RECORD_STATUSES,
} from "../constants/workforce.constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalEmail = z
  .union([emailSchema, z.literal(""), z.null()])
  .optional();

const optionalObjectId = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  objectIdSchema.nullable().optional()
);

const optionalDate = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.date().nullable().optional()
);

export const employeePayloadSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  fullName: nonEmptyStringSchema("Full name", 140),
  email: optionalEmail,
  phone: optionalText(40),
  category: z.enum(EMPLOYEE_CATEGORIES).default("daily_wage"),
  department: z.enum(EMPLOYEE_DEPARTMENTS).default("field_operations"),
  designation: optionalText(120),
  assignedFarmId: optionalObjectId,
  linkedMembershipId: optionalObjectId,
  employmentType: z.enum(EMPLOYMENT_TYPES).default("full_time"),
  hireDate: z.coerce.date(),
  endDate: optionalDate,
  wageConfig: z.object({
    payBasis: z.enum(WAGE_PAY_BASES).default("daily"),
    baseRate: z.coerce.number().finite().min(0),
    overtimeHourlyRate: z.coerce.number().finite().min(0).default(0),
    currency: z.string().trim().length(3).toUpperCase().default("USD"),
    standardHoursPerDay: z.coerce.number().finite().min(1).max(24).default(8),
  }),
  emergencyContact: z
    .object({
      name: optionalText(120),
      phone: optionalText(40),
      relationship: optionalText(60),
    })
    .default({}),
  status: z.enum(EMPLOYEE_STATUSES).default("active"),
  notes: optionalNotesSchema,
});

export const employeeDocumentPayloadSchema = z.object({
  title: nonEmptyStringSchema("Document title", 160),
  docType: z.enum(EMPLOYEE_DOCUMENT_TYPES).default("other"),
  fileUrl: z
    .string()
    .trim()
    .url("Must be a valid URL")
    .max(600),
  mimeType: optionalText(100),
});

export const attendanceCreatePayloadSchema = z.object({
  employeeId: objectIdSchema,
  attendanceDate: z.coerce.date(),
  farmId: optionalObjectId,
  plotId: optionalObjectId,
  cultivationCycleId: optionalObjectId,
  status: z.enum(ATTENDANCE_STATUSES).default("present"),
  checkInAt: optionalDate,
  checkOutAt: optionalDate,
  regularHours: z.coerce.number().finite().min(0).max(24).optional(),
  overtimeHours: z.coerce.number().finite().min(0).max(24).optional(),
  notes: optionalNotesSchema,
});

export const attendanceUpdatePayloadSchema = z.object({
  action: z.enum(["check_out", "correct"]),
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  checkInAt: optionalDate,
  checkOutAt: optionalDate,
  regularHours: z.coerce.number().finite().min(0).max(24).optional(),
  overtimeHours: z.coerce.number().finite().min(0).max(24).optional(),
  correctionReason: optionalText(400),
  notes: optionalNotesSchema,
});

export const leavePayloadSchema = z
  .object({
    employeeId: objectIdSchema,
    leaveType: z.enum(LEAVE_TYPES),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    isPaid: z.boolean().default(true),
    reason: nonEmptyStringSchema("Leave reason", 500),
    notes: optionalNotesSchema,
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const leaveReviewPayloadSchema = z
  .object({
    decision: z.enum(["approved", "rejected", "cancelled"]),
    rejectionReason: optionalText(500),
    notes: optionalNotesSchema,
  })
  .refine(
    (d) =>
      d.decision !== "rejected" ||
      (d.rejectionReason && d.rejectionReason.trim().length > 0),
    {
      message: "Rejection reason is required when rejecting leave",
      path: ["rejectionReason"],
    }
  );

export const wageRecordPayloadSchema = z
  .object({
    wageCode: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((s) => s.toUpperCase()),
    employeeId: objectIdSchema,
    payBasis: z.enum(WAGE_PAY_BASES).optional(),
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
    farmId: optionalObjectId,
    plotId: optionalObjectId,
    cultivationCycleId: optionalObjectId,
    daysWorked: z.coerce.number().finite().min(0).default(0),
    regularHours: z.coerce.number().finite().min(0).default(0),
    overtimeHours: z.coerce.number().finite().min(0).default(0),
    bonusAmount: z.coerce.number().finite().min(0).default(0),
    deductionAmount: z.coerce.number().finite().min(0).default(0),
    workCompletedSummary: optionalText(500),
    notes: optionalNotesSchema,
  })
  .refine((d) => d.periodEnd >= d.periodStart, {
    message: "Period end must be on or after period start",
    path: ["periodEnd"],
  });

export const wageStatusUpdateSchema = z.object({
  status: z.enum(["approved", "paid", "cancelled"]),
  paymentMethod: optionalText(60),
  paymentReference: optionalText(80),
  notes: optionalNotesSchema,
});

export const employeeListQuerySchema = paginationQuerySchema.extend({
  category: z.enum(EMPLOYEE_CATEGORIES).optional(),
  department: z.enum(EMPLOYEE_DEPARTMENTS).optional(),
  status: z.enum(EMPLOYEE_STATUSES).optional(),
  assignedFarmId: objectIdSchema.optional(),
});

export const attendanceListQuerySchema = paginationQuerySchema.extend({
  employeeId: objectIdSchema.optional(),
  farmId: objectIdSchema.optional(),
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  dateFrom: optionalDate,
  dateTo: optionalDate,
});

export const leaveListQuerySchema = paginationQuerySchema.extend({
  employeeId: objectIdSchema.optional(),
  status: z.enum(LEAVE_STATUSES).optional(),
  leaveType: z.enum(LEAVE_TYPES).optional(),
});

export const wageListQuerySchema = paginationQuerySchema.extend({
  employeeId: objectIdSchema.optional(),
  farmId: objectIdSchema.optional(),
  cultivationCycleId: objectIdSchema.optional(),
  status: z.enum(WAGE_RECORD_STATUSES).optional(),
});

export type EmployeePayloadInput = z.infer<typeof employeePayloadSchema>;
export type EmployeeDocumentPayloadInput = z.infer<
  typeof employeeDocumentPayloadSchema
>;
export type AttendanceCreatePayloadInput = z.infer<
  typeof attendanceCreatePayloadSchema
>;
export type AttendanceUpdatePayloadInput = z.infer<
  typeof attendanceUpdatePayloadSchema
>;
export type LeavePayloadInput = z.infer<typeof leavePayloadSchema>;
export type LeaveReviewPayloadInput = z.infer<typeof leaveReviewPayloadSchema>;
export type WageRecordPayloadInput = z.infer<typeof wageRecordPayloadSchema>;
export type WageStatusUpdateInput = z.infer<typeof wageStatusUpdateSchema>;
