export const EMPLOYEE_CATEGORIES = [
  "permanent",
  "seasonal",
  "daily_wage",
  "contractor",
  "supervisor",
  "operator",
] as const;

export type EmployeeCategory = (typeof EMPLOYEE_CATEGORIES)[number];

export const EMPLOYEE_DEPARTMENTS = [
  "agronomy",
  "field_operations",
  "irrigation",
  "machinery_fleet",
  "warehouse_logistics",
  "administration",
  "finance",
] as const;

export type EmployeeDepartment = (typeof EMPLOYEE_DEPARTMENTS)[number];

export const EMPLOYMENT_TYPES = [
  "full_time",
  "part_time",
  "seasonal",
  "daily_casual",
] as const;

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYEE_STATUSES = [
  "active",
  "on_leave",
  "suspended",
  "terminated",
] as const;

export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export const WAGE_PAY_BASES = ["daily", "monthly", "hourly"] as const;
export type WagePayBasis = (typeof WAGE_PAY_BASES)[number];

export const EMPLOYEE_DOCUMENT_TYPES = [
  "national_id",
  "contract",
  "license",
  "safety_certification",
  "medical",
  "other",
] as const;

export type EmployeeDocumentType = (typeof EMPLOYEE_DOCUMENT_TYPES)[number];

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "half_day",
  "late",
  "on_leave",
] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const LEAVE_TYPES = [
  "annual",
  "sick",
  "casual",
  "unpaid",
  "emergency",
  "maternity_paternity",
] as const;

export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "cancelled",
] as const;

export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const WAGE_RECORD_STATUSES = [
  "draft",
  "approved",
  "paid",
  "cancelled",
] as const;

export type WageRecordStatus = (typeof WAGE_RECORD_STATUSES)[number];

export function formatWorkforceLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
