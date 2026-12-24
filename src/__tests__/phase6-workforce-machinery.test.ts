import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));
import { INITIAL_ROLE_MAP, PERMISSIONS, type InitialRoleSlug } from "@/lib/auth";
import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import { ConflictError, ForbiddenError, ValidationError } from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import * as auditService from "@/modules/auth/services/audit.service";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryItemModel } from "@/modules/inventory/models/inventory-item.model";
import { InventoryTransactionModel } from "@/modules/inventory/models/inventory-transaction.model";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import { EquipmentAllocationModel } from "@/modules/machinery/models/equipment-allocation.model";
import { EquipmentModel } from "@/modules/machinery/models/equipment.model";
import { FuelRecordModel } from "@/modules/machinery/models/fuel-record.model";
import { MaintenanceRecordModel } from "@/modules/machinery/models/maintenance-record.model";
import {
  completeEquipmentAllocation,
  createFuelRecord,
  createMaintenanceRecord,
  deleteEquipment,
  getEquipmentById,
} from "@/modules/machinery/services/machinery.service";
import { AttendanceModel } from "@/modules/workforce/models/attendance.model";
import { EmployeeModel } from "@/modules/workforce/models/employee.model";
import { WageRecordModel } from "@/modules/workforce/models/wage-record.model";
import {
  leavePayloadSchema,
  leaveReviewPayloadSchema,
  wageRecordPayloadSchema,
} from "@/modules/workforce/schemas/workforce.schema";
import {
  createWageRecord,
  deleteEmployee,
  getEmployeeById,
  recordAttendanceCheckIn,
  updateAttendanceRecord,
} from "@/modules/workforce/services/workforce.service";

function makeQueryMock<T>(value: T) {
  const query = {
    select: () => query,
    sort: () => query,
    skip: () => query,
    limit: () => query,
    session: () => query,
    lean: async () => value,
    then: (
      onFulfilled?: (v: T) => unknown,
      onRejected?: (e: unknown) => unknown
    ) => Promise.resolve(value).then(onFulfilled, onRejected),
  };
  return query;
}

const ROLE_NAME_TO_SLUG: Record<string, InitialRoleSlug> = {
  "Organization Owner": "organization-owner",
  Admin: "admin",
  "Farm Manager": "farm-manager",
  "Agriculture Supervisor": "agriculture-supervisor",
  "Field Worker": "field-worker",
  "Inventory Manager": "inventory-manager",
  Accountant: "accountant",
  "Sales Manager": "sales-manager",
  "Warehouse Manager": "warehouse-manager",
};

const makeContext = (
  orgId: string,
  roleName: string = "Farm Manager"
): TenantContext => {
  const slug = ROLE_NAME_TO_SLUG[roleName] ?? "farm-manager";
  const role = INITIAL_ROLE_MAP[slug];
  return {
    userId: String(new Types.ObjectId()),
    organizationId: orgId,
    roleId: String(new Types.ObjectId()),
    roleName: role.name,
    permissions:
      roleName === "Organization Owner"
        ? [...PERMISSIONS]
        : [...role.permissions],
  };
};

describe("Phase 6 - Workforce & Machinery Schemas", () => {
  it("validates leave date order, rejection reason, and wage period bounds", () => {
    const empId = String(new Types.ObjectId());
    expect(
      leavePayloadSchema.safeParse({
        employeeId: empId,
        leaveType: "annual",
        startDate: "2026-07-10",
        endDate: "2026-07-05",
        reason: "Holiday",
      }).success
    ).toBe(false);

    expect(
      leaveReviewPayloadSchema.safeParse({
        decision: "rejected",
        rejectionReason: "",
      }).success
    ).toBe(false);

    const validWage = wageRecordPayloadSchema.parse({
      wageCode: "wag-2026-01",
      employeeId: empId,
      periodStart: "2026-07-01",
      periodEnd: "2026-07-07",
      daysWorked: 5,
    });
    expect(validWage.wageCode).toBe("WAG-2026-01");
  });
});

describe("Phase 6 - RBAC & Tenant Isolation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks Field Worker from managing employees, wages, or machinery", async () => {
    const workerCtx = makeContext(String(new Types.ObjectId()), "Field Worker");

    await expect(
      deleteEmployee(workerCtx, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteEquipment(workerCtx, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);
  });

  it("blocks cross-organization access to employees and equipment", async () => {
    const orgA = String(new Types.ObjectId());
    const orgB = new Types.ObjectId();
    const ctxA = makeContext(orgA, "Organization Owner");

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(EmployeeModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgB,
      fullName: "Foreign Worker",
    } as never);
    vi.spyOn(EquipmentModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgB,
      name: "Foreign Tractor",
    } as never);

    await expect(
      getEmployeeById(ctxA, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);

    await expect(
      getEquipmentById(ctxA, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("Phase 6 - Attendance, Overtime, Labour Costing & Deletion Safeguards", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes regular and overtime hours on attendance check-in and records audit history on correction", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const empId = new Types.ObjectId();
    const attId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(EmployeeModel, "findOne").mockResolvedValue({
      _id: empId,
      organizationId: orgId,
      fullName: "Mateo Silva",
      employeeCode: "EMP-101",
      wageConfig: { standardHoursPerDay: 8 },
    } as never);
    vi.spyOn(EmployeeModel, "find").mockReturnValue(
      makeQueryMock([
        { _id: empId, fullName: "Mateo Silva", employeeCode: "EMP-101" },
      ]) as never
    );
    vi.spyOn(AttendanceModel, "findOne").mockReturnValueOnce(
      makeQueryMock(null) as never
    );
    const attCreateSpy = vi
      .spyOn(AttendanceModel, "create")
      .mockImplementation(async (doc) => ({
        ...(doc as object),
        _id: attId,
        correctionHistory: [],
      }) as never);

    const created = await recordAttendanceCheckIn(ctx, {
      employeeId: String(empId),
      attendanceDate: new Date("2026-07-01"),
      status: "present",
      checkInAt: new Date("2026-07-01T07:00:00.000Z"),
      checkOutAt: new Date("2026-07-01T17:00:00.000Z"),
    });

    expect(attCreateSpy).toHaveBeenCalledTimes(1);
    expect(created.regularHours).toBe(8);
    expect(created.overtimeHours).toBe(2);
    expect(created.totalHours).toBe(10);

    const existingDoc = {
      _id: attId,
      organizationId: orgId,
      employeeId: empId,
      dateKey: "2026-07-01",
      attendanceDate: new Date("2026-07-01T00:00:00.000Z"),
      status: "present" as const,
      checkInAt: new Date("2026-07-01T07:00:00.000Z"),
      checkOutAt: new Date("2026-07-01T17:00:00.000Z"),
      regularHours: 8,
      overtimeHours: 2,
      totalHours: 10,
      correctionHistory: [] as Array<Record<string, unknown>>,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(AttendanceModel, "findOne").mockResolvedValueOnce(
      existingDoc as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Marcus Vance" }) as never
    );

    const corrected = await updateAttendanceRecord(ctx, String(attId), {
      action: "correct",
      status: "half_day",
      regularHours: 4,
      overtimeHours: 0,
      correctionReason: "Left early for clinic visit",
    });

    expect(corrected.correctionCount).toBe(1);
    expect(corrected.totalHours).toBe(4);
  });

  it("calculates daily/monthly/hourly wage linked to farm, plot, and cultivation cycle", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const empId = new Types.ObjectId();
    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cycleId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(WageRecordModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    vi.spyOn(EmployeeModel, "findOne").mockResolvedValue({
      _id: empId,
      organizationId: orgId,
      fullName: "Mateo Silva",
      employeeCode: "EMP-101",
      category: "daily_wage",
      wageConfig: {
        payBasis: "daily",
        baseRate: 120,
        overtimeHourlyRate: 25,
        currency: "USD",
        standardHoursPerDay: 8,
      },
    } as never);
    vi.spyOn(FarmModel, "findOne").mockReturnValue(
      makeQueryMock({
        _id: farmId,
        organizationId: orgId,
        name: "North Valley",
      }) as never
    );
    vi.spyOn(PlotModel, "findOne").mockReturnValue(
      makeQueryMock({
        _id: plotId,
        organizationId: orgId,
        farmId,
        name: "North Block",
      }) as never
    );
    vi.spyOn(CultivationCycleModel, "findOne").mockReturnValue(
      makeQueryMock({
        _id: cycleId,
        organizationId: orgId,
        farmId,
        plotId,
        name: "Wheat 2026",
      }) as never
    );
    vi.spyOn(EmployeeModel, "find").mockReturnValue(
      makeQueryMock([
        {
          _id: empId,
          fullName: "Mateo Silva",
          employeeCode: "EMP-101",
          category: "daily_wage",
        },
      ]) as never
    );
    vi.spyOn(FarmModel, "find").mockReturnValue(
      makeQueryMock([{ _id: farmId, name: "North Valley" }]) as never
    );
    vi.spyOn(PlotModel, "find").mockReturnValue(
      makeQueryMock([{ _id: plotId, name: "North Block" }]) as never
    );
    vi.spyOn(CultivationCycleModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cycleId, name: "Wheat 2026" }]) as never
    );
    vi.spyOn(WageRecordModel, "create").mockImplementation(async (doc) => ({
      ...(doc as object),
      _id: new Types.ObjectId(),
      createdAt: new Date("2026-07-07T12:00:00Z"),
    }) as never);

    const wage = await createWageRecord(ctx, {
      wageCode: "WAG-2026-10",
      employeeId: String(empId),
      periodStart: new Date("2026-07-01"),
      periodEnd: new Date("2026-07-05"),
      farmId: String(farmId),
      plotId: String(plotId),
      cultivationCycleId: String(cycleId),
      daysWorked: 4,
      regularHours: 32,
      overtimeHours: 2,
      bonusAmount: 20,
      deductionAmount: 0,
      workCompletedSummary: "Weeding & drip flush",
    });

    expect(wage.regularPay).toBe(480);
    expect(wage.overtimePay).toBe(50);
    expect(wage.totalGrossPay).toBe(550);
    expect(wage.farmName).toBe("North Valley");
    expect(wage.cycleName).toBe("Wheat 2026");
  });

  it("blocks deleting employees with paid/approved wages or equipment with active allocations", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Organization Owner");

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(EmployeeModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgId,
      fullName: "Mateo Silva",
    } as never);
    vi.spyOn(WageRecordModel, "countDocuments").mockResolvedValue(1);
    vi.spyOn(EquipmentAllocationModel, "countDocuments").mockResolvedValue(0);

    await expect(
      deleteEmployee(ctx, String(new Types.ObjectId()))
    ).rejects.toThrow(ConflictError);

    vi.spyOn(EquipmentModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Tractor 01",
    } as never);
    vi.spyOn(EquipmentAllocationModel, "countDocuments").mockResolvedValue(1);
    vi.spyOn(MaintenanceRecordModel, "countDocuments").mockResolvedValue(0);

    await expect(
      deleteEquipment(ctx, String(new Types.ObjectId()))
    ).rejects.toThrow(ConflictError);
  });
});

describe("Phase 6 - Machinery Operating Hours, Fuel Efficiency & Spare Parts Inventory Sync", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates endMeterHours >= startMeterHours and updates equipment meter hours & fuel efficiency", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const eqId = new Types.ObjectId();
    const allocId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();

    vi.spyOn(EquipmentAllocationModel, "findOne").mockResolvedValue({
      _id: allocId,
      organizationId: orgId,
      equipmentId: eqId,
      startMeterHours: 1200,
      status: "active",
    } as never);

    await expect(
      completeEquipmentAllocation(ctx, String(allocId), {
        endMeterHours: 1150,
      })
    ).rejects.toThrow(ValidationError);

    vi.spyOn(FuelRecordModel, "findOne")
      .mockReturnValueOnce(makeQueryMock(null) as never)
      .mockReturnValueOnce(makeQueryMock({ meterHoursAtFill: 1200 }) as never);
    const eqDoc = {
      _id: eqId,
      organizationId: orgId,
      name: "John Deere 6155M",
      equipmentCode: "EQ-TRC-01",
      currentMeterHours: 1200,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(EquipmentModel, "findOne").mockResolvedValue(eqDoc as never);
    vi.spyOn(EquipmentModel, "find").mockReturnValue(
      makeQueryMock([eqDoc]) as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Marcus" }) as never
    );
    vi.spyOn(FuelRecordModel, "create").mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
    });

    const fuel = await createFuelRecord(ctx, {
      fuelCode: "FUEL-09",
      equipmentId: String(eqId),
      fueledAt: new Date("2026-07-02"),
      quantityLiters: 100,
      unitCost: 1.5,
      currency: "USD",
      meterHoursAtFill: 1210,
    });

    expect(fuel.hoursSinceLastFill).toBe(10);
    expect(fuel.fuelEfficiencyLitersPerHour).toBe(10);
    expect(fuel.totalCost).toBe(150);
    expect(eqDoc.currentMeterHours).toBe(1210);
  });

  it("deducts spare parts from inventory atomically when creating a maintenance record", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const eqId = new Types.ObjectId();
    const itemId = new Types.ObjectId();
    const whId = new Types.ObjectId();

    const batchDoc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      itemId,
      warehouseId: whId,
      batchNumber: "PART-01",
      quantityOnHand: 10,
      unitCost: 45,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(MaintenanceRecordModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    const eqDoc = {
      _id: eqId,
      organizationId: orgId,
      name: "John Deere 6155M",
      equipmentCode: "EQ-TRC-01",
      currentMeterHours: 1210,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(EquipmentModel, "findOne").mockResolvedValue(eqDoc as never);
    vi.spyOn(EquipmentModel, "find").mockReturnValue(
      makeQueryMock([eqDoc]) as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Marcus" }) as never
    );
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: itemId,
      organizationId: orgId,
      name: "Hydraulic Oil Filter",
      unit: "units",
      standardUnitCost: 45,
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockResolvedValue({
      _id: whId,
      organizationId: orgId,
      name: "Main Store",
      code: "WH-MAIN",
    } as never);
    vi.spyOn(OrganizationModel, "findById").mockReturnValue(
      makeQueryMock({ preferences: { allowNegativeInventory: false } }) as never
    );
    vi.spyOn(InventoryBatchModel, "find").mockReturnValue(
      makeQueryMock([batchDoc]) as never
    );
    const txnSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
      });
    vi.spyOn(MaintenanceRecordModel, "create").mockImplementation(
      async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({
          ...d,
          _id: new Types.ObjectId(),
          createdAt: new Date("2026-07-03T10:00:00Z"),
        })) as never;
      }
    );

    const maint = await createMaintenanceRecord(ctx, {
      recordNumber: "MNT-2026-09",
      equipmentId: String(eqId),
      maintenanceType: "repair",
      initialStatus: "completed",
      scheduledDate: new Date("2026-07-03"),
      laborCost: 100,
      currency: "USD",
      issueDescription: "Hydraulic filter replacement",
      partsUsed: [
        {
          inventoryItemId: String(itemId),
          warehouseId: String(whId),
          partName: "Hydraulic Oil Filter",
          quantity: 2,
          unitCost: 45,
        },
      ],
    });

    expect(batchDoc.quantityOnHand).toBe(8);
    expect(txnSpy).toHaveBeenCalledTimes(1);
    expect(maint.partsCost).toBe(90);
    expect(maint.totalCost).toBe(190);
  });
});
