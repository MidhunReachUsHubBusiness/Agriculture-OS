import { Types, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { EquipmentAllocationModel } from "@/modules/machinery/models/equipment-allocation.model";
import type { PaginatedResult, PaginationParams } from "@/types";
import {
  AttendanceModel,
  type AttendanceDocument,
} from "../models/attendance.model";
import { EmployeeModel, type EmployeeDocument } from "../models/employee.model";
import { LeaveModel, type LeaveDocument } from "../models/leave.model";
import {
  WageRecordModel,
  type WageRecordDocument,
} from "../models/wage-record.model";
import type {
  AttendanceCreatePayloadInput,
  AttendanceUpdatePayloadInput,
  EmployeeDocumentPayloadInput,
  EmployeePayloadInput,
  LeavePayloadInput,
  LeaveReviewPayloadInput,
  WageRecordPayloadInput,
  WageStatusUpdateInput,
} from "../schemas/workforce.schema";

export interface EmployeeDTO {
  id: string;
  organizationId: string;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  category: EmployeeDocument["category"];
  department: EmployeeDocument["department"];
  designation: string | null;
  assignedFarmId: string | null;
  assignedFarmName: string | null;
  employmentType: EmployeeDocument["employmentType"];
  hireDate: string;
  endDate: string | null;
  wageConfig: EmployeeDocument["wageConfig"];
  emergencyContact: EmployeeDocument["emergencyContact"];
  documents: {
    id: string;
    title: string;
    docType: string;
    fileUrl: string;
    mimeType: string | null;
    uploadedAt: string;
    uploadedByName: string;
  }[];
  status: EmployeeDocument["status"];
  notes: string | null;
  createdAt: string;
}

export interface AttendanceDTO {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  dateKey: string;
  attendanceDate: string;
  farmId: string | null;
  farmName: string | null;
  plotId: string | null;
  plotName: string | null;
  cultivationCycleId: string | null;
  cycleName: string | null;
  status: AttendanceDocument["status"];
  checkInAt: string | null;
  checkOutAt: string | null;
  regularHours: number;
  overtimeHours: number;
  totalHours: number;
  correctionCount: number;
  correctionHistory: {
    correctedAt: string;
    correctedByName: string;
    reason: string;
    previousStatus: string;
  }[];
  notes: string | null;
}

export interface LeaveDTO {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  leaveType: LeaveDocument["leaveType"];
  startDate: string;
  endDate: string;
  totalDays: number;
  isPaid: boolean;
  reason: string;
  status: LeaveDocument["status"];
  reviewedByName: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  notes: string | null;
  createdAt: string;
}

export interface WageRecordDTO {
  id: string;
  wageCode: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  employeeCategory: string;
  payBasis: WageRecordDocument["payBasis"];
  periodStart: string;
  periodEnd: string;
  farmId: string | null;
  farmName: string | null;
  plotId: string | null;
  plotName: string | null;
  cultivationCycleId: string | null;
  cycleName: string | null;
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
  workCompletedSummary: string | null;
  status: WageRecordDocument["status"];
  approvedByName: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  paymentMethod: string | null;
  paymentReference: string | null;
  notes: string | null;
  createdAt: string;
}

export interface WorkforceDashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  dailyWageWorkers: number;
  monthlyEmployees: number;
  todayAttendanceCount: number;
  todayOvertimeHours: number;
  pendingLeavesCount: number;
  totalLabourSpend: number;
  paidLabourSpend: number;
  labourByFarm: { farmName: string; totalCost: number; records: number }[];
  labourByCycle: { cycleName: string; totalCost: number; hours: number }[];
  headcountByDepartment: { department: string; count: number }[];
}

export async function requireTenantEmployee(
  organizationId: string,
  employeeId: string
): Promise<HydratedDocument<EmployeeDocument>> {
  const emp = await EmployeeModel.findOne({
    _id: new Types.ObjectId(employeeId),
    deletedAt: null,
  });
  if (!emp) {
    throw new NotFoundError("Employee not found");
  }
  assertRecordBelongsToTenant(emp.organizationId, organizationId);
  return emp;
}

async function resolveActorName(userId: string): Promise<string> {
  const user = await UserModel.findById(userId).select("name").lean();
  return user?.name ?? "Operator";
}

async function requireTenantFarmDoc(organizationId: string, farmId: string) {
  const farm = await FarmModel.findOne({
    _id: new Types.ObjectId(farmId),
    deletedAt: null,
  }).lean();
  if (!farm) throw new NotFoundError("Farm not found");
  assertRecordBelongsToTenant(farm.organizationId, organizationId);
  return farm;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toUtcMidnight(date: Date): Date {
  return new Date(`${toUtcDateKey(date)}T00:00:00.000Z`);
}

function computeWorkedHours(
  checkInAt: Date | null | undefined,
  checkOutAt: Date | null | undefined,
  standardHoursPerDay: number,
  explicitRegular?: number,
  explicitOvertime?: number
): { regularHours: number; overtimeHours: number; totalHours: number } {
  if (explicitRegular !== undefined || explicitOvertime !== undefined) {
    const reg = Number((explicitRegular ?? 0).toFixed(2));
    const ot = Number((explicitOvertime ?? 0).toFixed(2));
    return {
      regularHours: reg,
      overtimeHours: ot,
      totalHours: Number((reg + ot).toFixed(2)),
    };
  }
  if (!checkInAt || !checkOutAt) {
    return { regularHours: 0, overtimeHours: 0, totalHours: 0 };
  }
  const diffHours = Math.max(
    0,
    (checkOutAt.getTime() - checkInAt.getTime()) / (1000 * 60 * 60)
  );
  const rounded = Number(diffHours.toFixed(2));
  const reg = Number(Math.min(rounded, standardHoursPerDay).toFixed(2));
  const ot = Number(Math.max(0, rounded - standardHoursPerDay).toFixed(2));
  return { regularHours: reg, overtimeHours: ot, totalHours: rounded };
}

async function validateLandAndCycleLinks(
  organizationId: string,
  links: {
    farmId?: string | null;
    plotId?: string | null;
    cultivationCycleId?: string | null;
  }
): Promise<{
  farmId: Types.ObjectId | null;
  plotId: Types.ObjectId | null;
  cultivationCycleId: Types.ObjectId | null;
}> {
  let farmObjId: Types.ObjectId | null = null;
  let plotObjId: Types.ObjectId | null = null;
  let cycleObjId: Types.ObjectId | null = null;

  if (links.farmId) {
    const farm = await requireTenantFarmDoc(organizationId, links.farmId);
    farmObjId = farm._id;
  }
  if (links.plotId) {
    const plot = await PlotModel.findOne({
      _id: new Types.ObjectId(links.plotId),
      deletedAt: null,
    }).lean();
    if (!plot) throw new NotFoundError("Plot not found");
    assertRecordBelongsToTenant(plot.organizationId, organizationId);
    if (farmObjId && String(plot.farmId) !== String(farmObjId)) {
      throw new ValidationError("Selected plot does not belong to the chosen farm");
    }
    if (!farmObjId) farmObjId = plot.farmId;
    plotObjId = plot._id;
  }
  if (links.cultivationCycleId) {
    const cycle = await CultivationCycleModel.findOne({
      _id: new Types.ObjectId(links.cultivationCycleId),
      deletedAt: null,
    }).lean();
    if (!cycle) throw new NotFoundError("Cultivation cycle not found");
    assertRecordBelongsToTenant(cycle.organizationId, organizationId);
    cycleObjId = cycle._id;
    if (!farmObjId) farmObjId = cycle.farmId;
    if (!plotObjId) plotObjId = cycle.plotId;
  }

  return {
    farmId: farmObjId,
    plotId: plotObjId,
    cultivationCycleId: cycleObjId,
  };
}

// ============================================================================
// Employees
// ============================================================================

async function hydrateEmployees(
  organizationId: string,
  docs: EmployeeDocument[]
): Promise<EmployeeDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const farmIds = docs
    .map((d) => d.assignedFarmId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const farms =
    farmIds.length > 0
      ? await FarmModel.find({
          _id: { $in: farmIds },
          organizationId: orgObjId,
        })
          .select("name")
          .lean()
      : [];
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));

  return docs.map((d) => ({
    id: String(d._id),
    organizationId: String(d.organizationId),
    employeeCode: d.employeeCode,
    fullName: d.fullName,
    email: d.email ?? null,
    phone: d.phone ?? null,
    category: d.category,
    department: d.department,
    designation: d.designation ?? null,
    assignedFarmId: d.assignedFarmId ? String(d.assignedFarmId) : null,
    assignedFarmName: d.assignedFarmId
      ? farmMap.get(String(d.assignedFarmId)) ?? null
      : null,
    employmentType: d.employmentType,
    hireDate: d.hireDate.toISOString(),
    endDate: d.endDate ? d.endDate.toISOString() : null,
    wageConfig: d.wageConfig,
    emergencyContact: d.emergencyContact ?? {},
    documents: (d.documents ?? []).map((doc) => ({
      id: String(doc._id),
      title: doc.title,
      docType: doc.docType,
      fileUrl: doc.fileUrl,
      mimeType: doc.mimeType ?? null,
      uploadedAt: doc.uploadedAt.toISOString(),
      uploadedByName: doc.uploadedByName,
    })),
    status: d.status,
    notes: d.notes ?? null,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function listEmployees(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    category?: string;
    department?: string;
    status?: string;
    assignedFarmId?: string;
  } = {}
): Promise<PaginatedResult<EmployeeDTO>> {
  assertPermission(context.permissions, "employees.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "fullName",
    "employeeCode",
    "hireDate",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.category) filter.category = params.category;
  if (params.department) filter.department = params.department;
  if (params.status) filter.status = params.status;
  if (params.assignedFarmId) {
    filter.assignedFarmId = new Types.ObjectId(params.assignedFarmId);
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { fullName: { $regex: escaped, $options: "i" } },
      { employeeCode: { $regex: escaped, $options: "i" } },
      { designation: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    EmployeeModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    EmployeeModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateEmployees(
      context.organizationId,
      docs as EmployeeDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getEmployeeById(
  context: TenantContext,
  employeeId: string
): Promise<EmployeeDTO> {
  assertPermission(context.permissions, "employees.view");
  await connectToDatabase();

  const emp = await requireTenantEmployee(context.organizationId, employeeId);
  const [dto] = await hydrateEmployees(context.organizationId, [emp]);
  return dto;
}

export async function createEmployee(
  context: TenantContext,
  input: EmployeePayloadInput
): Promise<EmployeeDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const dup = await EmployeeModel.findOne(
    withTenantFilter(context.organizationId, {
      employeeCode: input.employeeCode,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Employee code "${input.employeeCode}" already exists`
    );
  }

  const farm = input.assignedFarmId
    ? await requireTenantFarmDoc(context.organizationId, input.assignedFarmId)
    : null;

  const created = await EmployeeModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    employeeCode: input.employeeCode,
    fullName: input.fullName.trim(),
    email: input.email || null,
    phone: input.phone || null,
    category: input.category,
    department: input.department,
    designation: input.designation || null,
    assignedFarmId: farm?._id ?? null,
    linkedMembershipId: input.linkedMembershipId
      ? new Types.ObjectId(input.linkedMembershipId)
      : null,
    employmentType: input.employmentType,
    hireDate: input.hireDate,
    endDate: input.endDate ?? null,
    wageConfig: input.wageConfig,
    emergencyContact: input.emergencyContact ?? {},
    status: input.status,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "employee.create",
    resourceType: "employee",
    resourceId: String(created._id),
    metadata: { employeeCode: created.employeeCode, fullName: created.fullName },
  });

  return getEmployeeById(context, String(created._id));
}

export async function updateEmployee(
  context: TenantContext,
  employeeId: string,
  input: EmployeePayloadInput
): Promise<EmployeeDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const emp = await requireTenantEmployee(context.organizationId, employeeId);
  if (input.employeeCode !== emp.employeeCode) {
    const dup = await EmployeeModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: emp._id },
        employeeCode: input.employeeCode,
      })
    ).lean();
    if (dup) {
      throw new ConflictError(
        `Employee code "${input.employeeCode}" already exists`
      );
    }
  }

  const farm = input.assignedFarmId
    ? await requireTenantFarmDoc(context.organizationId, input.assignedFarmId)
    : null;

  emp.employeeCode = input.employeeCode;
  emp.fullName = input.fullName.trim();
  emp.email = input.email || null;
  emp.phone = input.phone || null;
  emp.category = input.category;
  emp.department = input.department;
  emp.designation = input.designation || null;
  emp.assignedFarmId = farm?._id ?? null;
  emp.employmentType = input.employmentType;
  emp.hireDate = input.hireDate;
  emp.endDate = input.endDate ?? null;
  emp.wageConfig = input.wageConfig;
  emp.emergencyContact = input.emergencyContact ?? {};
  emp.status = input.status;
  emp.notes = input.notes || null;
  emp.updatedBy = new Types.ObjectId(context.userId);
  await emp.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "employee.update",
    resourceType: "employee",
    resourceId: String(emp._id),
    metadata: { employeeCode: emp.employeeCode, status: emp.status },
  });

  return getEmployeeById(context, String(emp._id));
}

export async function addEmployeeDocument(
  context: TenantContext,
  employeeId: string,
  input: EmployeeDocumentPayloadInput
): Promise<EmployeeDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const emp = await requireTenantEmployee(context.organizationId, employeeId);
  const actorName = await resolveActorName(context.userId);

  emp.documents.push({
    title: input.title.trim(),
    docType: input.docType,
    fileUrl: input.fileUrl.trim(),
    mimeType: input.mimeType || null,
    uploadedAt: new Date(),
    uploadedByName: actorName,
  });
  emp.updatedBy = new Types.ObjectId(context.userId);
  await emp.save();

  return getEmployeeById(context, String(emp._id));
}

export async function removeEmployeeDocument(
  context: TenantContext,
  employeeId: string,
  documentId: string
): Promise<EmployeeDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const emp = await requireTenantEmployee(context.organizationId, employeeId);
  emp.documents = emp.documents.filter((d) => String(d._id) !== documentId);
  emp.updatedBy = new Types.ObjectId(context.userId);
  await emp.save();

  return getEmployeeById(context, String(emp._id));
}

export async function deleteEmployee(
  context: TenantContext,
  employeeId: string
): Promise<void> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const emp = await requireTenantEmployee(context.organizationId, employeeId);
  const [wageCount, activeAllocCount] = await Promise.all([
    WageRecordModel.countDocuments(
      withTenantFilter(context.organizationId, {
        employeeId: emp._id,
        status: { $in: ["approved" as const, "paid" as const] },
      })
    ),
    EquipmentAllocationModel.countDocuments(
      withTenantFilter(context.organizationId, {
        operatorEmployeeId: emp._id,
        status: { $in: ["scheduled" as const, "active" as const] },
      })
    ),
  ]);

  if (wageCount > 0 || activeAllocCount > 0) {
    throw new ConflictError(
      `Cannot delete employee "${emp.fullName}" while ${wageCount} approved/paid wage record(s) or ${activeAllocCount} active equipment allocation(s) exist. Set status to terminated instead.`
    );
  }

  emp.deletedAt = new Date();
  emp.status = "terminated";
  emp.updatedBy = new Types.ObjectId(context.userId);
  await emp.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "employee.delete",
    resourceType: "employee",
    resourceId: String(emp._id),
  });
}

// ============================================================================
// Attendance
// ============================================================================

async function hydrateAttendance(
  organizationId: string,
  docs: AttendanceDocument[]
): Promise<AttendanceDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const empIds = Array.from(new Set(docs.map((d) => d.employeeId)));
  const farmIds = docs
    .map((d) => d.farmId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const plotIds = docs
    .map((d) => d.plotId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const cycleIds = docs
    .map((d) => d.cultivationCycleId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [emps, farms, plots, cycles] = await Promise.all([
    EmployeeModel.find({ _id: { $in: empIds }, organizationId: orgObjId })
      .select("fullName employeeCode")
      .lean(),
    farmIds.length > 0
      ? FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    plotIds.length > 0
      ? PlotModel.find({ _id: { $in: plotIds }, organizationId: orgObjId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    cycleIds.length > 0
      ? CultivationCycleModel.find({
          _id: { $in: cycleIds },
          organizationId: orgObjId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
  ]);

  const empMap = new Map(emps.map((e) => [String(e._id), e]));
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));

  return docs.map((d) => {
    const emp = empMap.get(String(d.employeeId));
    return {
      id: String(d._id),
      employeeId: String(d.employeeId),
      employeeName: emp?.fullName ?? "Employee",
      employeeCode: emp?.employeeCode ?? "",
      dateKey: d.dateKey,
      attendanceDate: d.attendanceDate.toISOString(),
      farmId: d.farmId ? String(d.farmId) : null,
      farmName: d.farmId ? farmMap.get(String(d.farmId)) ?? null : null,
      plotId: d.plotId ? String(d.plotId) : null,
      plotName: d.plotId ? plotMap.get(String(d.plotId)) ?? null : null,
      cultivationCycleId: d.cultivationCycleId
        ? String(d.cultivationCycleId)
        : null,
      cycleName: d.cultivationCycleId
        ? cycleMap.get(String(d.cultivationCycleId)) ?? null
        : null,
      status: d.status,
      checkInAt: d.checkInAt ? d.checkInAt.toISOString() : null,
      checkOutAt: d.checkOutAt ? d.checkOutAt.toISOString() : null,
      regularHours: d.regularHours,
      overtimeHours: d.overtimeHours,
      totalHours: d.totalHours,
      correctionCount: d.correctionHistory?.length ?? 0,
      correctionHistory: (d.correctionHistory ?? []).map((c) => ({
        correctedAt: c.correctedAt.toISOString(),
        correctedByName: c.correctedByName,
        reason: c.reason,
        previousStatus: c.previousStatus,
      })),
      notes: d.notes ?? null,
    };
  });
}

export async function listAttendanceRecords(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    employeeId?: string;
    farmId?: string;
    status?: string;
    dateFrom?: Date | null;
    dateTo?: Date | null;
  } = {}
): Promise<PaginatedResult<AttendanceDTO>> {
  assertPermission(context.permissions, "employees.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "attendanceDate",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.employeeId) {
    filter.employeeId = new Types.ObjectId(params.employeeId);
  }
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.status) filter.status = params.status;
  if (params.dateFrom || params.dateTo) {
    const range: Record<string, Date> = {};
    if (params.dateFrom) range.$gte = toUtcMidnight(params.dateFrom);
    if (params.dateTo) range.$lte = toUtcMidnight(params.dateTo);
    filter.attendanceDate = range;
  }

  const [docs, totalItems] = await Promise.all([
    AttendanceModel.find(filter)
      .sort({ attendanceDate: -1, createdAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    AttendanceModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateAttendance(
      context.organizationId,
      docs as AttendanceDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function recordAttendanceCheckIn(
  context: TenantContext,
  input: AttendanceCreatePayloadInput
): Promise<AttendanceDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const emp = await requireTenantEmployee(
    context.organizationId,
    input.employeeId
  );
  const dateKey = toUtcDateKey(input.attendanceDate);
  const existing = await AttendanceModel.findOne(
    withTenantFilter(context.organizationId, {
      employeeId: emp._id,
      dateKey,
    })
  ).lean();
  if (existing) {
    throw new ConflictError(
      `Attendance already logged for ${emp.fullName} on ${dateKey}`
    );
  }

  const links = await validateLandAndCycleLinks(context.organizationId, {
    farmId: input.farmId ?? (emp.assignedFarmId ? String(emp.assignedFarmId) : null),
    plotId: input.plotId,
    cultivationCycleId: input.cultivationCycleId,
  });

  if (input.checkInAt && input.checkOutAt && input.checkOutAt < input.checkInAt) {
    throw new ValidationError("Check-out time cannot be earlier than check-in time");
  }

  const hours = computeWorkedHours(
    input.checkInAt,
    input.checkOutAt,
    emp.wageConfig?.standardHoursPerDay ?? 8,
    input.regularHours,
    input.overtimeHours
  );

  const created = await AttendanceModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    employeeId: emp._id,
    dateKey,
    attendanceDate: toUtcMidnight(input.attendanceDate),
    farmId: links.farmId,
    plotId: links.plotId,
    cultivationCycleId: links.cultivationCycleId,
    status: input.status,
    checkInAt: input.checkInAt ?? null,
    checkOutAt: input.checkOutAt ?? null,
    regularHours: hours.regularHours,
    overtimeHours: hours.overtimeHours,
    totalHours: hours.totalHours,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "attendance.create",
    resourceType: "attendance",
    resourceId: String(created._id),
    metadata: { employeeId: String(emp._id), dateKey, status: created.status },
  });

  const [dto] = await hydrateAttendance(context.organizationId, [created]);
  return dto;
}

export async function updateAttendanceRecord(
  context: TenantContext,
  attendanceId: string,
  input: AttendanceUpdatePayloadInput
): Promise<AttendanceDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const record = await AttendanceModel.findOne({
    _id: new Types.ObjectId(attendanceId),
    deletedAt: null,
  });
  if (!record) {
    throw new NotFoundError("Attendance record not found");
  }
  assertRecordBelongsToTenant(record.organizationId, context.organizationId);

  const emp = await requireTenantEmployee(
    context.organizationId,
    String(record.employeeId)
  );
  const actorName = await resolveActorName(context.userId);

  if (input.action === "correct") {
    if (!input.correctionReason || !input.correctionReason.trim()) {
      throw new ValidationError(
        "A correction reason is required when editing attendance"
      );
    }
    record.correctionHistory.push({
      correctedAt: new Date(),
      correctedByUserId: new Types.ObjectId(context.userId),
      correctedByName: actorName,
      reason: input.correctionReason.trim(),
      previousStatus: record.status,
      previousCheckInAt: record.checkInAt ?? null,
      previousCheckOutAt: record.checkOutAt ?? null,
    });
  }

  if (input.status !== undefined) record.status = input.status;
  if (input.checkInAt !== undefined) record.checkInAt = input.checkInAt;
  if (input.checkOutAt !== undefined) {
    record.checkOutAt = input.checkOutAt;
  } else if (input.action === "check_out" && !record.checkOutAt) {
    record.checkOutAt = new Date();
  }

  if (
    record.checkInAt &&
    record.checkOutAt &&
    record.checkOutAt < record.checkInAt
  ) {
    throw new ValidationError(
      "Check-out time cannot be earlier than check-in time"
    );
  }

  const hours = computeWorkedHours(
    record.checkInAt,
    record.checkOutAt,
    emp.wageConfig?.standardHoursPerDay ?? 8,
    input.regularHours,
    input.overtimeHours
  );
  record.regularHours = hours.regularHours;
  record.overtimeHours = hours.overtimeHours;
  record.totalHours = hours.totalHours;
  if (input.notes !== undefined) record.notes = input.notes || null;
  record.updatedBy = new Types.ObjectId(context.userId);
  await record.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: `attendance.${input.action}`,
    resourceType: "attendance",
    resourceId: String(record._id),
    metadata: { dateKey: record.dateKey, totalHours: record.totalHours },
  });

  const [dto] = await hydrateAttendance(context.organizationId, [record]);
  return dto;
}

// ============================================================================
// Leaves
// ============================================================================

export async function listLeaveRecords(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    employeeId?: string;
    status?: string;
    leaveType?: string;
  } = {}
): Promise<PaginatedResult<LeaveDTO>> {
  assertPermission(context.permissions, "employees.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["startDate", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.employeeId) {
    filter.employeeId = new Types.ObjectId(params.employeeId);
  }
  if (params.status) filter.status = params.status;
  if (params.leaveType) filter.leaveType = params.leaveType;

  const [docs, totalItems] = await Promise.all([
    LeaveModel.find(filter)
      .sort({ startDate: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    LeaveModel.countDocuments(filter),
  ]);

  const empIds = Array.from(new Set(docs.map((d) => d.employeeId)));
  const emps =
    empIds.length > 0
      ? await EmployeeModel.find({
          _id: { $in: empIds },
          organizationId: new Types.ObjectId(context.organizationId),
        })
          .select("fullName employeeCode")
          .lean()
      : [];
  const empMap = new Map(emps.map((e) => [String(e._id), e]));

  return {
    items: (docs as LeaveDocument[]).map((d) => {
      const emp = empMap.get(String(d.employeeId));
      return {
        id: String(d._id),
        employeeId: String(d.employeeId),
        employeeName: emp?.fullName ?? "Employee",
        employeeCode: emp?.employeeCode ?? "",
        leaveType: d.leaveType,
        startDate: d.startDate.toISOString(),
        endDate: d.endDate.toISOString(),
        totalDays: d.totalDays,
        isPaid: d.isPaid,
        reason: d.reason,
        status: d.status,
        reviewedByName: d.reviewedByName ?? null,
        reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
        rejectionReason: d.rejectionReason ?? null,
        notes: d.notes ?? null,
        createdAt: d.createdAt.toISOString(),
      };
    }),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createLeaveRequest(
  context: TenantContext,
  input: LeavePayloadInput
): Promise<LeaveDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const emp = await requireTenantEmployee(
    context.organizationId,
    input.employeeId
  );

  const dayCount =
    Math.floor(
      (toUtcMidnight(input.endDate).getTime() -
        toUtcMidnight(input.startDate).getTime()) /
        (1000 * 60 * 60 * 24)
    ) + 1;

  const created = await LeaveModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    employeeId: emp._id,
    leaveType: input.leaveType,
    startDate: toUtcMidnight(input.startDate),
    endDate: toUtcMidnight(input.endDate),
    totalDays: Math.max(1, dayCount),
    isPaid: input.isPaid,
    reason: input.reason.trim(),
    status: "pending",
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "leave.create",
    resourceType: "leave",
    resourceId: String(created._id),
    metadata: { employeeId: String(emp._id), totalDays: created.totalDays },
  });

  const list = await listLeaveRecords(context, {
    employeeId: String(emp._id),
    limit: 50,
  });
  return list.items.find((l) => l.id === String(created._id))!;
}

export async function reviewLeaveRequest(
  context: TenantContext,
  leaveId: string,
  input: LeaveReviewPayloadInput
): Promise<LeaveDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const leave = await LeaveModel.findOne({
    _id: new Types.ObjectId(leaveId),
    deletedAt: null,
  });
  if (!leave) {
    throw new NotFoundError("Leave record not found");
  }
  assertRecordBelongsToTenant(leave.organizationId, context.organizationId);

  if (leave.status !== "pending" && input.decision !== "cancelled") {
    throw new ConflictError(
      `Leave request has already been ${leave.status}`
    );
  }

  const actorName = await resolveActorName(context.userId);
  leave.status = input.decision;
  leave.reviewedByUserId = new Types.ObjectId(context.userId);
  leave.reviewedByName = actorName;
  leave.reviewedAt = new Date();
  leave.rejectionReason =
    input.decision === "rejected" ? input.rejectionReason || null : null;
  if (input.notes) leave.notes = input.notes;
  leave.updatedBy = new Types.ObjectId(context.userId);
  await leave.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: `leave.${input.decision}`,
    resourceType: "leave",
    resourceId: String(leave._id),
  });

  const list = await listLeaveRecords(context, {
    employeeId: String(leave.employeeId),
    limit: 50,
  });
  return list.items.find((l) => l.id === String(leave._id))!;
}

// ============================================================================
// Labour & Wage Records
// ============================================================================

async function hydrateWageRecords(
  organizationId: string,
  docs: WageRecordDocument[]
): Promise<WageRecordDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const empIds = Array.from(new Set(docs.map((d) => d.employeeId)));
  const farmIds = docs
    .map((d) => d.farmId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const plotIds = docs
    .map((d) => d.plotId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const cycleIds = docs
    .map((d) => d.cultivationCycleId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [emps, farms, plots, cycles] = await Promise.all([
    EmployeeModel.find({ _id: { $in: empIds }, organizationId: orgObjId })
      .select("fullName employeeCode category")
      .lean(),
    farmIds.length > 0
      ? FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    plotIds.length > 0
      ? PlotModel.find({ _id: { $in: plotIds }, organizationId: orgObjId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    cycleIds.length > 0
      ? CultivationCycleModel.find({
          _id: { $in: cycleIds },
          organizationId: orgObjId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
  ]);

  const empMap = new Map(emps.map((e) => [String(e._id), e]));
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));

  return docs.map((d) => {
    const emp = empMap.get(String(d.employeeId));
    return {
      id: String(d._id),
      wageCode: d.wageCode,
      employeeId: String(d.employeeId),
      employeeName: emp?.fullName ?? "Employee",
      employeeCode: emp?.employeeCode ?? "",
      employeeCategory: emp?.category ?? "daily_wage",
      payBasis: d.payBasis,
      periodStart: d.periodStart.toISOString(),
      periodEnd: d.periodEnd.toISOString(),
      farmId: d.farmId ? String(d.farmId) : null,
      farmName: d.farmId ? farmMap.get(String(d.farmId)) ?? null : null,
      plotId: d.plotId ? String(d.plotId) : null,
      plotName: d.plotId ? plotMap.get(String(d.plotId)) ?? null : null,
      cultivationCycleId: d.cultivationCycleId
        ? String(d.cultivationCycleId)
        : null,
      cycleName: d.cultivationCycleId
        ? cycleMap.get(String(d.cultivationCycleId)) ?? null
        : null,
      daysWorked: d.daysWorked,
      regularHours: d.regularHours,
      overtimeHours: d.overtimeHours,
      baseRate: d.baseRate,
      regularPay: d.regularPay,
      overtimePay: d.overtimePay,
      bonusAmount: d.bonusAmount,
      deductionAmount: d.deductionAmount,
      totalGrossPay: d.totalGrossPay,
      currency: d.currency,
      workCompletedSummary: d.workCompletedSummary ?? null,
      status: d.status,
      approvedByName: d.approvedByName ?? null,
      approvedAt: d.approvedAt ? d.approvedAt.toISOString() : null,
      paidAt: d.paidAt ? d.paidAt.toISOString() : null,
      paymentMethod: d.paymentMethod ?? null,
      paymentReference: d.paymentReference ?? null,
      notes: d.notes ?? null,
      createdAt: d.createdAt.toISOString(),
    };
  });
}

export async function listWageRecords(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    employeeId?: string;
    farmId?: string;
    cultivationCycleId?: string;
    status?: string;
  } = {}
): Promise<PaginatedResult<WageRecordDTO>> {
  assertPermission(context.permissions, "employees.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["periodStart", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.employeeId) {
    filter.employeeId = new Types.ObjectId(params.employeeId);
  }
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { wageCode: { $regex: escaped, $options: "i" } },
      { workCompletedSummary: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    WageRecordModel.find(filter)
      .sort({ periodStart: -1, createdAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    WageRecordModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateWageRecords(
      context.organizationId,
      docs as WageRecordDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createWageRecord(
  context: TenantContext,
  input: WageRecordPayloadInput
): Promise<WageRecordDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const dup = await WageRecordModel.findOne(
    withTenantFilter(context.organizationId, { wageCode: input.wageCode })
  ).lean();
  if (dup) {
    throw new ConflictError(`Wage code "${input.wageCode}" already exists`);
  }

  const emp = await requireTenantEmployee(
    context.organizationId,
    input.employeeId
  );
  const links = await validateLandAndCycleLinks(context.organizationId, {
    farmId: input.farmId ?? (emp.assignedFarmId ? String(emp.assignedFarmId) : null),
    plotId: input.plotId,
    cultivationCycleId: input.cultivationCycleId,
  });

  const payBasis = input.payBasis ?? emp.wageConfig.payBasis;
  const baseRate = emp.wageConfig.baseRate;
  const otRate = emp.wageConfig.overtimeHourlyRate;

  let regularPay = 0;
  if (payBasis === "monthly") {
    regularPay = baseRate;
  } else if (payBasis === "daily") {
    regularPay = input.daysWorked * baseRate;
  } else {
    regularPay = input.regularHours * baseRate;
  }

  regularPay = Number(regularPay.toFixed(2));
  const overtimePay = Number((input.overtimeHours * otRate).toFixed(2));
  const totalGrossPay = Number(
    Math.max(
      0,
      regularPay + overtimePay + input.bonusAmount - input.deductionAmount
    ).toFixed(2)
  );

  const created = await WageRecordModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    wageCode: input.wageCode,
    employeeId: emp._id,
    payBasis,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    farmId: links.farmId,
    plotId: links.plotId,
    cultivationCycleId: links.cultivationCycleId,
    daysWorked: input.daysWorked,
    regularHours: input.regularHours,
    overtimeHours: input.overtimeHours,
    baseRate,
    regularPay,
    overtimePay,
    bonusAmount: input.bonusAmount,
    deductionAmount: input.deductionAmount,
    totalGrossPay,
    currency: emp.wageConfig.currency || "USD",
    workCompletedSummary: input.workCompletedSummary || null,
    status: "draft",
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "wage.create",
    resourceType: "wage",
    resourceId: String(created._id),
    metadata: {
      wageCode: created.wageCode,
      employeeId: String(emp._id),
      totalGrossPay,
    },
  });

  const [dto] = await hydrateWageRecords(context.organizationId, [created]);
  return dto;
}

export async function updateWageRecordStatus(
  context: TenantContext,
  wageId: string,
  input: WageStatusUpdateInput
): Promise<WageRecordDTO> {
  assertPermission(context.permissions, "employees.manage");
  await connectToDatabase();

  const wage = await WageRecordModel.findOne({
    _id: new Types.ObjectId(wageId),
    deletedAt: null,
  });
  if (!wage) {
    throw new NotFoundError("Wage record not found");
  }
  assertRecordBelongsToTenant(wage.organizationId, context.organizationId);

  if (wage.status === "paid" && input.status !== "paid") {
    throw new ConflictError("Paid wage records cannot change status");
  }

  const actorName = await resolveActorName(context.userId);
  wage.status = input.status;
  if (input.status === "approved") {
    wage.approvedByUserId = new Types.ObjectId(context.userId);
    wage.approvedByName = actorName;
    wage.approvedAt = new Date();
  }
  if (input.status === "paid") {
    if (!wage.approvedAt) {
      wage.approvedByUserId = new Types.ObjectId(context.userId);
      wage.approvedByName = actorName;
      wage.approvedAt = new Date();
    }
    wage.paidAt = new Date();
    if (input.paymentMethod) wage.paymentMethod = input.paymentMethod;
    if (input.paymentReference) wage.paymentReference = input.paymentReference;
  }
  if (input.notes) wage.notes = input.notes;
  wage.updatedBy = new Types.ObjectId(context.userId);
  await wage.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: `wage.${input.status}`,
    resourceType: "wage",
    resourceId: String(wage._id),
    metadata: { wageCode: wage.wageCode, totalGrossPay: wage.totalGrossPay },
  });

  const [dto] = await hydrateWageRecords(context.organizationId, [wage]);
  return dto;
}

// ============================================================================
// Dashboard & Labour Cost Analytics
// ============================================================================

export async function getWorkforceDashboardStats(
  context: TenantContext
): Promise<WorkforceDashboardStats> {
  assertPermission(context.permissions, "employees.view");
  await connectToDatabase();

  const orgObjId = new Types.ObjectId(context.organizationId);
  const todayKey = toUtcDateKey(new Date());

  const [employees, todayAttendance, pendingLeavesCount, wages, farms, cycles] =
    await Promise.all([
      EmployeeModel.find(withTenantFilter(context.organizationId)).lean(),
      AttendanceModel.find(
        withTenantFilter(context.organizationId, { dateKey: todayKey })
      ).lean(),
      LeaveModel.countDocuments(
        withTenantFilter(context.organizationId, { status: "pending" as const })
      ),
      WageRecordModel.find(
        withTenantFilter(context.organizationId, {
          status: { $ne: "cancelled" as const },
        })
      ).lean(),
      FarmModel.find({ organizationId: orgObjId, deletedAt: null })
        .select("name")
        .lean(),
      CultivationCycleModel.find({ organizationId: orgObjId, deletedAt: null })
        .select("name")
        .lean(),
    ]);

  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));

  const deptMap = new Map<string, number>();
  for (const e of employees) {
    deptMap.set(e.department, (deptMap.get(e.department) ?? 0) + 1);
  }

  const farmSpendMap = new Map<string, { totalCost: number; records: number }>();
  const cycleSpendMap = new Map<string, { totalCost: number; hours: number }>();
  let totalLabourSpend = 0;
  let paidLabourSpend = 0;

  for (const w of wages) {
    totalLabourSpend += w.totalGrossPay;
    if (w.status === "paid") paidLabourSpend += w.totalGrossPay;

    const fName = w.farmId
      ? farmMap.get(String(w.farmId)) ?? "Unassigned Farm"
      : "Unassigned Farm";
    const fEntry = farmSpendMap.get(fName) ?? { totalCost: 0, records: 0 };
    fEntry.totalCost += w.totalGrossPay;
    fEntry.records += 1;
    farmSpendMap.set(fName, fEntry);

    if (w.cultivationCycleId) {
      const cName = cycleMap.get(String(w.cultivationCycleId)) ?? "Cycle";
      const cEntry = cycleSpendMap.get(cName) ?? { totalCost: 0, hours: 0 };
      cEntry.totalCost += w.totalGrossPay;
      cEntry.hours += w.regularHours + w.overtimeHours;
      cycleSpendMap.set(cName, cEntry);
    }
  }

  return {
    totalEmployees: employees.length,
    activeEmployees: employees.filter((e) => e.status === "active").length,
    dailyWageWorkers: employees.filter(
      (e) => e.wageConfig?.payBasis === "daily"
    ).length,
    monthlyEmployees: employees.filter(
      (e) => e.wageConfig?.payBasis === "monthly"
    ).length,
    todayAttendanceCount: todayAttendance.filter(
      (a) => a.status === "present" || a.status === "late" || a.status === "half_day"
    ).length,
    todayOvertimeHours: Number(
      todayAttendance
        .reduce((s, a) => s + (a.overtimeHours ?? 0), 0)
        .toFixed(2)
    ),
    pendingLeavesCount,
    totalLabourSpend: Number(totalLabourSpend.toFixed(2)),
    paidLabourSpend: Number(paidLabourSpend.toFixed(2)),
    labourByFarm: Array.from(farmSpendMap.entries()).map(([farmName, v]) => ({
      farmName,
      totalCost: Number(v.totalCost.toFixed(2)),
      records: v.records,
    })),
    labourByCycle: Array.from(cycleSpendMap.entries()).map(([cycleName, v]) => ({
      cycleName,
      totalCost: Number(v.totalCost.toFixed(2)),
      hours: Number(v.hours.toFixed(2)),
    })),
    headcountByDepartment: Array.from(deptMap.entries()).map(
      ([department, count]) => ({ department, count })
    ),
  };
}
