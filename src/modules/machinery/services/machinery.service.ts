import { Types, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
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
import {
  applyInventoryMovementTx,
  requireTenantInventoryItem,
} from "@/modules/inventory/services/stock-ledger.service";
import { requireTenantEmployee } from "@/modules/workforce/services/workforce.service";
import type { PaginatedResult, PaginationParams } from "@/types";
import {
  EquipmentAllocationModel,
  type EquipmentAllocationDocument,
} from "../models/equipment-allocation.model";
import { EquipmentModel, type EquipmentDocument } from "../models/equipment.model";
import { FuelRecordModel, type FuelRecordDocument } from "../models/fuel-record.model";
import {
  MaintenanceRecordModel,
  type MaintenancePartUsedLine,
  type MaintenanceRecordDocument,
} from "../models/maintenance-record.model";
import type {
  EquipmentAllocationCompleteInput,
  EquipmentAllocationPayloadInput,
  EquipmentPayloadInput,
  FuelRecordPayloadInput,
  MaintenanceCompletePayloadInput,
  MaintenanceRecordPayloadInput,
} from "../schemas/machinery.schema";

export interface EquipmentDTO {
  id: string;
  organizationId: string;
  equipmentCode: string;
  name: string;
  category: EquipmentDocument["category"];
  make: string | null;
  modelName: string | null;
  serialNumber: string | null;
  year: number | null;
  registrationNumber: string | null;
  fuelType: EquipmentDocument["fuelType"];
  assignedFarmId: string | null;
  assignedFarmName: string | null;
  status: EquipmentDocument["status"];
  currentMeterHours: number;
  nextServiceDueHours: number | null;
  nextServiceDueDate: string | null;
  serviceDueSoon: boolean;
  purchaseDate: string | null;
  purchaseCost: number | null;
  currency: string;
  notes: string | null;
  createdAt: string;
}

export interface EquipmentAllocationDTO {
  id: string;
  allocationCode: string;
  equipmentId: string;
  equipmentName: string;
  equipmentCode: string;
  farmId: string;
  farmName: string;
  plotId: string | null;
  plotName: string | null;
  cultivationCycleId: string | null;
  cycleName: string | null;
  operatorEmployeeId: string | null;
  operatorName: string | null;
  taskDescription: string;
  allocatedFrom: string;
  allocatedTo: string | null;
  returnedAt: string | null;
  startMeterHours: number;
  endMeterHours: number | null;
  operatingHoursLogged: number;
  status: EquipmentAllocationDocument["status"];
  notes: string | null;
  createdAt: string;
}

export interface MaintenanceRecordDTO {
  id: string;
  recordNumber: string;
  equipmentId: string;
  equipmentName: string;
  equipmentCode: string;
  maintenanceType: MaintenanceRecordDocument["maintenanceType"];
  status: MaintenanceRecordDocument["status"];
  scheduledDate: string;
  completedDate: string | null;
  meterHoursAtService: number | null;
  nextServiceDueHours: number | null;
  nextServiceDueDate: string | null;
  performedBy: string | null;
  vendorName: string | null;
  laborCost: number;
  partsCost: number;
  totalCost: number;
  currency: string;
  partsUsed: {
    partName: string;
    quantity: number;
    unitCost: number;
    totalCost: number;
    inventoryItemId: string | null;
    warehouseId: string | null;
  }[];
  issueDescription: string;
  workPerformed: string | null;
  notes: string | null;
  createdAt: string;
}

export interface FuelRecordDTO {
  id: string;
  fuelCode: string;
  equipmentId: string;
  equipmentName: string;
  equipmentCode: string;
  farmId: string | null;
  farmName: string | null;
  cultivationCycleId: string | null;
  cycleName: string | null;
  fueledAt: string;
  quantityLiters: number;
  unitCost: number;
  totalCost: number;
  currency: string;
  meterHoursAtFill: number;
  previousMeterHours: number | null;
  hoursSinceLastFill: number | null;
  fuelEfficiencyLitersPerHour: number | null;
  supplierOrStation: string | null;
  notes: string | null;
}

export interface MachineryDashboardStats {
  totalEquipment: number;
  availableCount: number;
  allocatedCount: number;
  maintenanceCount: number;
  serviceDueCount: number;
  totalOperatingHours: number;
  totalFuelLiters: number;
  totalFuelCost: number;
  totalMaintenanceCost: number;
  costByEquipment: {
    equipmentName: string;
    maintenanceCost: number;
    fuelCost: number;
  }[];
  statusBreakdown: { status: string; count: number }[];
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

export async function requireTenantEquipment(
  organizationId: string,
  equipmentId: string
): Promise<HydratedDocument<EquipmentDocument>> {
  const eq = await EquipmentModel.findOne({
    _id: new Types.ObjectId(equipmentId),
    deletedAt: null,
  });
  if (!eq) {
    throw new NotFoundError("Equipment not found");
  }
  assertRecordBelongsToTenant(eq.organizationId, organizationId);
  return eq;
}

async function resolveActorName(userId: string): Promise<string> {
  const user = await UserModel.findById(userId).select("name").lean();
  return user?.name ?? "Operator";
}

// ============================================================================
// Equipment Registry
// ============================================================================

async function hydrateEquipment(
  organizationId: string,
  docs: EquipmentDocument[]
): Promise<EquipmentDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const farmIds = docs
    .map((d) => d.assignedFarmId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const farms =
    farmIds.length > 0
      ? await FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjId })
          .select("name")
          .lean()
      : [];
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  return docs.map((d) => {
    const dueByHours =
      d.nextServiceDueHours != null &&
      d.currentMeterHours >= d.nextServiceDueHours - 20;
    const dueByDate =
      d.nextServiceDueDate != null && d.nextServiceDueDate <= in14Days;

    return {
      id: String(d._id),
      organizationId: String(d.organizationId),
      equipmentCode: d.equipmentCode,
      name: d.name,
      category: d.category,
      make: d.make ?? null,
      modelName: d.modelName ?? null,
      serialNumber: d.serialNumber ?? null,
      year: d.year ?? null,
      registrationNumber: d.registrationNumber ?? null,
      fuelType: d.fuelType,
      assignedFarmId: d.assignedFarmId ? String(d.assignedFarmId) : null,
      assignedFarmName: d.assignedFarmId
        ? farmMap.get(String(d.assignedFarmId)) ?? null
        : null,
      status: d.status,
      currentMeterHours: d.currentMeterHours,
      nextServiceDueHours: d.nextServiceDueHours ?? null,
      nextServiceDueDate: d.nextServiceDueDate
        ? d.nextServiceDueDate.toISOString()
        : null,
      serviceDueSoon: Boolean(dueByHours || dueByDate),
      purchaseDate: d.purchaseDate ? d.purchaseDate.toISOString() : null,
      purchaseCost: d.purchaseCost ?? null,
      currency: d.currency,
      notes: d.notes ?? null,
      createdAt: d.createdAt.toISOString(),
    };
  });
}

export async function listEquipment(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    category?: string;
    status?: string;
    assignedFarmId?: string;
  } = {}
): Promise<PaginatedResult<EquipmentDTO>> {
  assertPermission(context.permissions, "machinery.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "name",
    "equipmentCode",
    "currentMeterHours",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.category) filter.category = params.category;
  if (params.status) filter.status = params.status;
  if (params.assignedFarmId) {
    filter.assignedFarmId = new Types.ObjectId(params.assignedFarmId);
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { equipmentCode: { $regex: escaped, $options: "i" } },
      { registrationNumber: { $regex: escaped, $options: "i" } },
      { make: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    EquipmentModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    EquipmentModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateEquipment(
      context.organizationId,
      docs as EquipmentDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getEquipmentById(
  context: TenantContext,
  equipmentId: string
): Promise<EquipmentDTO> {
  assertPermission(context.permissions, "machinery.view");
  await connectToDatabase();

  const eq = await requireTenantEquipment(context.organizationId, equipmentId);
  const [dto] = await hydrateEquipment(context.organizationId, [eq]);
  return dto;
}

export async function createEquipment(
  context: TenantContext,
  input: EquipmentPayloadInput
): Promise<EquipmentDTO> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const dup = await EquipmentModel.findOne(
    withTenantFilter(context.organizationId, {
      equipmentCode: input.equipmentCode,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Equipment code "${input.equipmentCode}" already exists`
    );
  }

  const farm = input.assignedFarmId
    ? await requireTenantFarmDoc(context.organizationId, input.assignedFarmId)
    : null;

  const created = await EquipmentModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    equipmentCode: input.equipmentCode,
    name: input.name.trim(),
    category: input.category,
    make: input.make || null,
    modelName: input.modelName || null,
    serialNumber: input.serialNumber || null,
    year: input.year ?? null,
    registrationNumber: input.registrationNumber
      ? input.registrationNumber.trim().toUpperCase()
      : null,
    fuelType: input.fuelType,
    assignedFarmId: farm?._id ?? null,
    status: input.status,
    currentMeterHours: input.currentMeterHours,
    nextServiceDueHours: input.nextServiceDueHours ?? null,
    nextServiceDueDate: input.nextServiceDueDate ?? null,
    purchaseDate: input.purchaseDate ?? null,
    purchaseCost: input.purchaseCost ?? null,
    currency: input.currency,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "equipment.create",
    resourceType: "equipment",
    resourceId: String(created._id),
    metadata: { equipmentCode: created.equipmentCode, name: created.name },
  });

  return getEquipmentById(context, String(created._id));
}

export async function updateEquipment(
  context: TenantContext,
  equipmentId: string,
  input: EquipmentPayloadInput
): Promise<EquipmentDTO> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const eq = await requireTenantEquipment(context.organizationId, equipmentId);
  if (input.equipmentCode !== eq.equipmentCode) {
    const dup = await EquipmentModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: eq._id },
        equipmentCode: input.equipmentCode,
      })
    ).lean();
    if (dup) {
      throw new ConflictError(
        `Equipment code "${input.equipmentCode}" already exists`
      );
    }
  }

  const farm = input.assignedFarmId
    ? await requireTenantFarmDoc(context.organizationId, input.assignedFarmId)
    : null;

  eq.equipmentCode = input.equipmentCode;
  eq.name = input.name.trim();
  eq.category = input.category;
  eq.make = input.make || null;
  eq.modelName = input.modelName || null;
  eq.serialNumber = input.serialNumber || null;
  eq.year = input.year ?? null;
  eq.registrationNumber = input.registrationNumber
    ? input.registrationNumber.trim().toUpperCase()
    : null;
  eq.fuelType = input.fuelType;
  eq.assignedFarmId = farm?._id ?? null;
  eq.status = input.status;
  eq.currentMeterHours = input.currentMeterHours;
  eq.nextServiceDueHours = input.nextServiceDueHours ?? null;
  eq.nextServiceDueDate = input.nextServiceDueDate ?? null;
  eq.purchaseDate = input.purchaseDate ?? null;
  eq.purchaseCost = input.purchaseCost ?? null;
  eq.currency = input.currency;
  eq.notes = input.notes || null;
  eq.updatedBy = new Types.ObjectId(context.userId);
  await eq.save();

  return getEquipmentById(context, String(eq._id));
}

export async function deleteEquipment(
  context: TenantContext,
  equipmentId: string
): Promise<void> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const eq = await requireTenantEquipment(context.organizationId, equipmentId);
  const [activeAllocCount, openMaintCount] = await Promise.all([
    EquipmentAllocationModel.countDocuments(
      withTenantFilter(context.organizationId, {
        equipmentId: eq._id,
        status: { $in: ["scheduled" as const, "active" as const] },
      })
    ),
    MaintenanceRecordModel.countDocuments(
      withTenantFilter(context.organizationId, {
        equipmentId: eq._id,
        status: { $in: ["scheduled" as const, "in_progress" as const] },
      })
    ),
  ]);

  if (activeAllocCount > 0 || openMaintCount > 0) {
    throw new ConflictError(
      `Cannot delete equipment "${eq.name}" while ${activeAllocCount} active allocation(s) or ${openMaintCount} open maintenance record(s) exist.`
    );
  }

  eq.deletedAt = new Date();
  eq.status = "retired";
  eq.updatedBy = new Types.ObjectId(context.userId);
  await eq.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "equipment.delete",
    resourceType: "equipment",
    resourceId: String(eq._id),
  });
}

// ============================================================================
// Equipment Allocations & Operating Hours
// ============================================================================

async function hydrateAllocations(
  organizationId: string,
  docs: EquipmentAllocationDocument[]
): Promise<EquipmentAllocationDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const eqIds = Array.from(new Set(docs.map((d) => d.equipmentId)));
  const farmIds = Array.from(new Set(docs.map((d) => d.farmId)));
  const plotIds = docs
    .map((d) => d.plotId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const cycleIds = docs
    .map((d) => d.cultivationCycleId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [eqs, farms, plots, cycles] = await Promise.all([
    EquipmentModel.find({ _id: { $in: eqIds }, organizationId: orgObjId })
      .select("name equipmentCode")
      .lean(),
    FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjId })
      .select("name")
      .lean(),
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

  const eqMap = new Map(eqs.map((e) => [String(e._id), e]));
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));

  return docs.map((d) => {
    const eq = eqMap.get(String(d.equipmentId));
    return {
      id: String(d._id),
      allocationCode: d.allocationCode,
      equipmentId: String(d.equipmentId),
      equipmentName: eq?.name ?? "Equipment",
      equipmentCode: eq?.equipmentCode ?? "",
      farmId: String(d.farmId),
      farmName: farmMap.get(String(d.farmId)) ?? "Farm",
      plotId: d.plotId ? String(d.plotId) : null,
      plotName: d.plotId ? plotMap.get(String(d.plotId)) ?? null : null,
      cultivationCycleId: d.cultivationCycleId
        ? String(d.cultivationCycleId)
        : null,
      cycleName: d.cultivationCycleId
        ? cycleMap.get(String(d.cultivationCycleId)) ?? null
        : null,
      operatorEmployeeId: d.operatorEmployeeId
        ? String(d.operatorEmployeeId)
        : null,
      operatorName: d.operatorName ?? null,
      taskDescription: d.taskDescription,
      allocatedFrom: d.allocatedFrom.toISOString(),
      allocatedTo: d.allocatedTo ? d.allocatedTo.toISOString() : null,
      returnedAt: d.returnedAt ? d.returnedAt.toISOString() : null,
      startMeterHours: d.startMeterHours,
      endMeterHours: d.endMeterHours ?? null,
      operatingHoursLogged: d.operatingHoursLogged,
      status: d.status,
      notes: d.notes ?? null,
      createdAt: d.createdAt.toISOString(),
    };
  });
}

export async function listEquipmentAllocations(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    equipmentId?: string;
    farmId?: string;
    status?: string;
  } = {}
): Promise<PaginatedResult<EquipmentAllocationDTO>> {
  assertPermission(context.permissions, "machinery.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "allocatedFrom",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.equipmentId) {
    filter.equipmentId = new Types.ObjectId(params.equipmentId);
  }
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.status) filter.status = params.status;

  const [docs, totalItems] = await Promise.all([
    EquipmentAllocationModel.find(filter)
      .sort({ allocatedFrom: -1, createdAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    EquipmentAllocationModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateAllocations(
      context.organizationId,
      docs as EquipmentAllocationDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createEquipmentAllocation(
  context: TenantContext,
  input: EquipmentAllocationPayloadInput
): Promise<EquipmentAllocationDTO> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const dup = await EquipmentAllocationModel.findOne(
    withTenantFilter(context.organizationId, {
      allocationCode: input.allocationCode,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Allocation code "${input.allocationCode}" already exists`
    );
  }

  const eq = await requireTenantEquipment(
    context.organizationId,
    input.equipmentId
  );
  if (eq.status !== "available") {
    throw new ConflictError(
      `Equipment "${eq.name}" is currently "${eq.status}" and cannot be allocated`
    );
  }

  const farm = await requireTenantFarmDoc(context.organizationId, input.farmId);
  if (input.plotId) {
    const plot = await PlotModel.findOne({
      _id: new Types.ObjectId(input.plotId),
      deletedAt: null,
    }).lean();
    if (!plot) throw new NotFoundError("Plot not found");
    assertRecordBelongsToTenant(plot.organizationId, context.organizationId);
    if (String(plot.farmId) !== String(farm._id)) {
      throw new ValidationError("Plot does not belong to the chosen farm");
    }
  }
  if (input.cultivationCycleId) {
    const cycle = await CultivationCycleModel.findOne({
      _id: new Types.ObjectId(input.cultivationCycleId),
      deletedAt: null,
    }).lean();
    if (!cycle) throw new NotFoundError("Cultivation cycle not found");
    assertRecordBelongsToTenant(cycle.organizationId, context.organizationId);
  }

  let resolvedOperatorName = input.operatorName || null;
  if (input.operatorEmployeeId) {
    const emp = await requireTenantEmployee(
      context.organizationId,
      input.operatorEmployeeId
    );
    if (!resolvedOperatorName) resolvedOperatorName = emp.fullName;
  }

  const startHours =
    input.startMeterHours > 0 ? input.startMeterHours : eq.currentMeterHours;

  const created = await withTransaction(async (session) => {
    const [alloc] = await EquipmentAllocationModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          allocationCode: input.allocationCode,
          equipmentId: eq._id,
          farmId: farm._id,
          plotId: input.plotId ? new Types.ObjectId(input.plotId) : null,
          cultivationCycleId: input.cultivationCycleId
            ? new Types.ObjectId(input.cultivationCycleId)
            : null,
          operatorEmployeeId: input.operatorEmployeeId
            ? new Types.ObjectId(input.operatorEmployeeId)
            : null,
          operatorName: resolvedOperatorName,
          taskDescription: input.taskDescription.trim(),
          allocatedFrom: input.allocatedFrom,
          allocatedTo: input.allocatedTo ?? null,
          startMeterHours: startHours,
          status: "active",
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    eq.status = "allocated";
    eq.updatedBy = new Types.ObjectId(context.userId);
    await eq.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "equipment_allocation.create",
      resourceType: "equipment",
      resourceId: String(eq._id),
      metadata: {
        allocationCode: alloc.allocationCode,
        farmId: String(farm._id),
      },
      session: session ?? undefined,
    });

    return alloc;
  });

  const [dto] = await hydrateAllocations(context.organizationId, [created]);
  return dto;
}

export async function completeEquipmentAllocation(
  context: TenantContext,
  allocationId: string,
  input: EquipmentAllocationCompleteInput
): Promise<EquipmentAllocationDTO> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const alloc = await EquipmentAllocationModel.findOne({
    _id: new Types.ObjectId(allocationId),
    deletedAt: null,
  });
  if (!alloc) {
    throw new NotFoundError("Equipment allocation not found");
  }
  assertRecordBelongsToTenant(alloc.organizationId, context.organizationId);

  if (alloc.status === "completed" || alloc.status === "cancelled") {
    throw new ConflictError("Allocation is already closed");
  }
  if (input.endMeterHours < alloc.startMeterHours) {
    throw new ValidationError(
      `End meter hours (${input.endMeterHours}) cannot be less than start hours (${alloc.startMeterHours})`
    );
  }

  const eq = await requireTenantEquipment(
    context.organizationId,
    String(alloc.equipmentId)
  );
  const hoursLogged = Number(
    (input.endMeterHours - alloc.startMeterHours).toFixed(2)
  );

  await withTransaction(async (session) => {
    alloc.status = "completed";
    alloc.returnedAt = input.returnedAt ?? new Date();
    alloc.endMeterHours = input.endMeterHours;
    alloc.operatingHoursLogged = hoursLogged;
    if (input.notes) alloc.notes = input.notes;
    alloc.updatedBy = new Types.ObjectId(context.userId);
    await alloc.save(session ? { session } : undefined);

    if (input.endMeterHours > eq.currentMeterHours) {
      eq.currentMeterHours = input.endMeterHours;
    }
    if (eq.status === "allocated") {
      eq.status = "available";
    }
    eq.updatedBy = new Types.ObjectId(context.userId);
    await eq.save(session ? { session } : undefined);
  });

  const [dto] = await hydrateAllocations(context.organizationId, [alloc]);
  return dto;
}

// ============================================================================
// Maintenance & Spare Parts Usage (Inventory Synced)
// ============================================================================

async function hydrateMaintenance(
  organizationId: string,
  docs: MaintenanceRecordDocument[]
): Promise<MaintenanceRecordDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const eqIds = Array.from(new Set(docs.map((d) => d.equipmentId)));
  const eqs = await EquipmentModel.find({
    _id: { $in: eqIds },
    organizationId: orgObjId,
  })
    .select("name equipmentCode")
    .lean();
  const eqMap = new Map(eqs.map((e) => [String(e._id), e]));

  return docs.map((d) => {
    const eq = eqMap.get(String(d.equipmentId));
    return {
      id: String(d._id),
      recordNumber: d.recordNumber,
      equipmentId: String(d.equipmentId),
      equipmentName: eq?.name ?? "Equipment",
      equipmentCode: eq?.equipmentCode ?? "",
      maintenanceType: d.maintenanceType,
      status: d.status,
      scheduledDate: d.scheduledDate.toISOString(),
      completedDate: d.completedDate ? d.completedDate.toISOString() : null,
      meterHoursAtService: d.meterHoursAtService ?? null,
      nextServiceDueHours: d.nextServiceDueHours ?? null,
      nextServiceDueDate: d.nextServiceDueDate
        ? d.nextServiceDueDate.toISOString()
        : null,
      performedBy: d.performedBy ?? null,
      vendorName: d.vendorName ?? null,
      laborCost: d.laborCost,
      partsCost: d.partsCost,
      totalCost: d.totalCost,
      currency: d.currency,
      partsUsed: (d.partsUsed ?? []).map((p) => ({
        partName: p.partName,
        quantity: p.quantity,
        unitCost: p.unitCost,
        totalCost: p.totalCost,
        inventoryItemId: p.inventoryItemId ? String(p.inventoryItemId) : null,
        warehouseId: p.warehouseId ? String(p.warehouseId) : null,
      })),
      issueDescription: d.issueDescription,
      workPerformed: d.workPerformed ?? null,
      notes: d.notes ?? null,
      createdAt: d.createdAt.toISOString(),
    };
  });
}

export async function listMaintenanceRecords(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    equipmentId?: string;
    maintenanceType?: string;
    status?: string;
  } = {}
): Promise<PaginatedResult<MaintenanceRecordDTO>> {
  assertPermission(context.permissions, "machinery.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "scheduledDate",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.equipmentId) {
    filter.equipmentId = new Types.ObjectId(params.equipmentId);
  }
  if (params.maintenanceType) filter.maintenanceType = params.maintenanceType;
  if (params.status) filter.status = params.status;

  const [docs, totalItems] = await Promise.all([
    MaintenanceRecordModel.find(filter)
      .sort({ scheduledDate: -1, createdAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    MaintenanceRecordModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateMaintenance(
      context.organizationId,
      docs as MaintenanceRecordDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createMaintenanceRecord(
  context: TenantContext,
  input: MaintenanceRecordPayloadInput
): Promise<MaintenanceRecordDTO> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const dup = await MaintenanceRecordModel.findOne(
    withTenantFilter(context.organizationId, {
      recordNumber: input.recordNumber,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Maintenance record "${input.recordNumber}" already exists`
    );
  }

  const eq = await requireTenantEquipment(
    context.organizationId,
    input.equipmentId
  );
  const actorName = await resolveActorName(context.userId);
  const recordId = new Types.ObjectId();

  const created = await withTransaction(async (session) => {
    const resolvedParts: MaintenancePartUsedLine[] = [];
    let partsCost = 0;

    for (const part of input.partsUsed) {
      let txnId: Types.ObjectId | null = null;
      let batchId: Types.ObjectId | null = part.batchId
        ? new Types.ObjectId(part.batchId)
        : null;
      let unitCost = part.unitCost;
      let lineTotal = Number((part.quantity * part.unitCost).toFixed(2));

      if (part.inventoryItemId && part.warehouseId) {
        const invItem = await requireTenantInventoryItem(
          context.organizationId,
          part.inventoryItemId
        );
        const moveRes = await applyInventoryMovementTx({
          context,
          transactionType: "stock_out",
          itemId: String(invItem._id),
          warehouseId: part.warehouseId,
          batchId: part.batchId ?? null,
          quantity: part.quantity,
          referenceType: "manual",
          referenceId: String(recordId),
          referenceCode: input.recordNumber,
          reason: `Spare part used for ${eq.name} (${input.recordNumber})`,
          actorName,
          session,
        });
        txnId = moveRes.transactions[0]?._id ?? null;
        batchId = moveRes.batchesAffected[0]?._id ?? batchId;
        if (moveRes.totalValueMoved > 0) {
          lineTotal = moveRes.totalValueMoved;
          unitCost = Number((lineTotal / part.quantity).toFixed(4));
        }
      }

      partsCost += lineTotal;
      resolvedParts.push({
        inventoryItemId: part.inventoryItemId
          ? new Types.ObjectId(part.inventoryItemId)
          : null,
        warehouseId: part.warehouseId
          ? new Types.ObjectId(part.warehouseId)
          : null,
        batchId,
        partName: part.partName.trim(),
        quantity: part.quantity,
        unitCost,
        totalCost: lineTotal,
        transactionId: txnId,
      });
    }

    const totalCost = Number((input.laborCost + partsCost).toFixed(2));

    const [doc] = await MaintenanceRecordModel.create(
      [
        {
          _id: recordId,
          organizationId: new Types.ObjectId(context.organizationId),
          recordNumber: input.recordNumber,
          equipmentId: eq._id,
          maintenanceType: input.maintenanceType,
          status: input.initialStatus,
          scheduledDate: input.scheduledDate,
          completedDate:
            input.initialStatus === "completed"
              ? input.completedDate ?? new Date()
              : null,
          meterHoursAtService:
            input.meterHoursAtService ?? eq.currentMeterHours,
          nextServiceDueHours: input.nextServiceDueHours ?? null,
          nextServiceDueDate: input.nextServiceDueDate ?? null,
          performedBy: input.performedBy || null,
          vendorName: input.vendorName || null,
          laborCost: input.laborCost,
          partsCost: Number(partsCost.toFixed(2)),
          totalCost,
          currency: input.currency,
          partsUsed: resolvedParts,
          issueDescription: input.issueDescription.trim(),
          workPerformed: input.workPerformed || null,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    if (input.initialStatus === "in_progress") {
      eq.status = "maintenance";
    } else if (input.initialStatus === "completed") {
      if (input.nextServiceDueHours != null) {
        eq.nextServiceDueHours = input.nextServiceDueHours;
      }
      if (input.nextServiceDueDate != null) {
        eq.nextServiceDueDate = input.nextServiceDueDate;
      }
      if (
        input.meterHoursAtService != null &&
        input.meterHoursAtService > eq.currentMeterHours
      ) {
        eq.currentMeterHours = input.meterHoursAtService;
      }
    }
    eq.updatedBy = new Types.ObjectId(context.userId);
    await eq.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "maintenance.create",
      resourceType: "maintenance",
      resourceId: String(doc._id),
      metadata: {
        recordNumber: doc.recordNumber,
        equipmentId: String(eq._id),
        totalCost,
      },
      session: session ?? undefined,
    });

    return doc;
  });

  const [dto] = await hydrateMaintenance(context.organizationId, [created]);
  return dto;
}

export async function completeMaintenanceRecord(
  context: TenantContext,
  maintenanceId: string,
  input: MaintenanceCompletePayloadInput
): Promise<MaintenanceRecordDTO> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const record = await MaintenanceRecordModel.findOne({
    _id: new Types.ObjectId(maintenanceId),
    deletedAt: null,
  });
  if (!record) {
    throw new NotFoundError("Maintenance record not found");
  }
  assertRecordBelongsToTenant(record.organizationId, context.organizationId);

  if (record.status === "completed" || record.status === "cancelled") {
    throw new ConflictError(`Maintenance record is already ${record.status}`);
  }

  const eq = await requireTenantEquipment(
    context.organizationId,
    String(record.equipmentId)
  );
  const actorName = await resolveActorName(context.userId);

  await withTransaction(async (session) => {
    let addedPartsCost = 0;

    for (const part of input.partsUsed) {
      let txnId: Types.ObjectId | null = null;
      let batchId: Types.ObjectId | null = part.batchId
        ? new Types.ObjectId(part.batchId)
        : null;
      let unitCost = part.unitCost;
      let lineTotal = Number((part.quantity * part.unitCost).toFixed(2));

      if (part.inventoryItemId && part.warehouseId) {
        const invItem = await requireTenantInventoryItem(
          context.organizationId,
          part.inventoryItemId
        );
        const moveRes = await applyInventoryMovementTx({
          context,
          transactionType: "stock_out",
          itemId: String(invItem._id),
          warehouseId: part.warehouseId,
          batchId: part.batchId ?? null,
          quantity: part.quantity,
          referenceType: "manual",
          referenceId: String(record._id),
          referenceCode: record.recordNumber,
          reason: `Maintenance completion parts (${record.recordNumber})`,
          actorName,
          session,
        });
        txnId = moveRes.transactions[0]?._id ?? null;
        batchId = moveRes.batchesAffected[0]?._id ?? batchId;
        if (moveRes.totalValueMoved > 0) {
          lineTotal = moveRes.totalValueMoved;
          unitCost = Number((lineTotal / part.quantity).toFixed(4));
        }
      }

      addedPartsCost += lineTotal;
      record.partsUsed.push({
        inventoryItemId: part.inventoryItemId
          ? new Types.ObjectId(part.inventoryItemId)
          : null,
        warehouseId: part.warehouseId
          ? new Types.ObjectId(part.warehouseId)
          : null,
        batchId,
        partName: part.partName.trim(),
        quantity: part.quantity,
        unitCost,
        totalCost: lineTotal,
        transactionId: txnId,
      });
    }

    record.status = "completed";
    record.completedDate = input.completedDate ?? new Date();
    if (input.meterHoursAtService != null) {
      record.meterHoursAtService = input.meterHoursAtService;
    }
    if (input.nextServiceDueHours != null) {
      record.nextServiceDueHours = input.nextServiceDueHours;
    }
    if (input.nextServiceDueDate != null) {
      record.nextServiceDueDate = input.nextServiceDueDate;
    }
    if (input.performedBy) record.performedBy = input.performedBy;
    record.laborCost = Number((record.laborCost + input.laborCost).toFixed(2));
    record.partsCost = Number((record.partsCost + addedPartsCost).toFixed(2));
    record.totalCost = Number((record.laborCost + record.partsCost).toFixed(2));
    record.workPerformed = input.workPerformed.trim();
    if (input.notes) record.notes = input.notes;
    record.updatedBy = new Types.ObjectId(context.userId);
    await record.save(session ? { session } : undefined);

    if (eq.status === "maintenance") {
      eq.status = "available";
    }
    if (input.nextServiceDueHours != null) {
      eq.nextServiceDueHours = input.nextServiceDueHours;
    }
    if (input.nextServiceDueDate != null) {
      eq.nextServiceDueDate = input.nextServiceDueDate;
    }
    if (
      input.meterHoursAtService != null &&
      input.meterHoursAtService > eq.currentMeterHours
    ) {
      eq.currentMeterHours = input.meterHoursAtService;
    }
    eq.updatedBy = new Types.ObjectId(context.userId);
    await eq.save(session ? { session } : undefined);
  });

  const [dto] = await hydrateMaintenance(context.organizationId, [record]);
  return dto;
}

// ============================================================================
// Fuel Consumption
// ============================================================================

async function hydrateFuelRecords(
  organizationId: string,
  docs: FuelRecordDocument[]
): Promise<FuelRecordDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const eqIds = Array.from(new Set(docs.map((d) => d.equipmentId)));
  const farmIds = docs
    .map((d) => d.farmId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const cycleIds = docs
    .map((d) => d.cultivationCycleId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [eqs, farms, cycles] = await Promise.all([
    EquipmentModel.find({ _id: { $in: eqIds }, organizationId: orgObjId })
      .select("name equipmentCode")
      .lean(),
    farmIds.length > 0
      ? FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjId })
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

  const eqMap = new Map(eqs.map((e) => [String(e._id), e]));
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));

  return docs.map((d) => {
    const eq = eqMap.get(String(d.equipmentId));
    return {
      id: String(d._id),
      fuelCode: d.fuelCode,
      equipmentId: String(d.equipmentId),
      equipmentName: eq?.name ?? "Equipment",
      equipmentCode: eq?.equipmentCode ?? "",
      farmId: d.farmId ? String(d.farmId) : null,
      farmName: d.farmId ? farmMap.get(String(d.farmId)) ?? null : null,
      cultivationCycleId: d.cultivationCycleId
        ? String(d.cultivationCycleId)
        : null,
      cycleName: d.cultivationCycleId
        ? cycleMap.get(String(d.cultivationCycleId)) ?? null
        : null,
      fueledAt: d.fueledAt.toISOString(),
      quantityLiters: d.quantityLiters,
      unitCost: d.unitCost,
      totalCost: d.totalCost,
      currency: d.currency,
      meterHoursAtFill: d.meterHoursAtFill,
      previousMeterHours: d.previousMeterHours ?? null,
      hoursSinceLastFill: d.hoursSinceLastFill ?? null,
      fuelEfficiencyLitersPerHour: d.fuelEfficiencyLitersPerHour ?? null,
      supplierOrStation: d.supplierOrStation ?? null,
      notes: d.notes ?? null,
    };
  });
}

export async function listFuelRecords(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    equipmentId?: string;
    farmId?: string;
    cultivationCycleId?: string;
  } = {}
): Promise<PaginatedResult<FuelRecordDTO>> {
  assertPermission(context.permissions, "machinery.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["fueledAt", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.equipmentId) {
    filter.equipmentId = new Types.ObjectId(params.equipmentId);
  }
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }

  const [docs, totalItems] = await Promise.all([
    FuelRecordModel.find(filter)
      .sort({ fueledAt: -1, createdAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    FuelRecordModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateFuelRecords(
      context.organizationId,
      docs as FuelRecordDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createFuelRecord(
  context: TenantContext,
  input: FuelRecordPayloadInput
): Promise<FuelRecordDTO> {
  assertPermission(context.permissions, "machinery.manage");
  await connectToDatabase();

  const dup = await FuelRecordModel.findOne(
    withTenantFilter(context.organizationId, { fuelCode: input.fuelCode })
  ).lean();
  if (dup) {
    throw new ConflictError(`Fuel code "${input.fuelCode}" already exists`);
  }

  const eq = await requireTenantEquipment(
    context.organizationId,
    input.equipmentId
  );

  if (input.farmId) {
    await requireTenantFarmDoc(context.organizationId, input.farmId);
  }

  const prevFill = await FuelRecordModel.findOne(
    withTenantFilter(context.organizationId, { equipmentId: eq._id })
  )
    .sort({ fueledAt: -1, meterHoursAtFill: -1 })
    .lean();

  const prevHours = prevFill?.meterHoursAtFill ?? eq.currentMeterHours;
  const hoursDelta =
    input.meterHoursAtFill > prevHours
      ? Number((input.meterHoursAtFill - prevHours).toFixed(2))
      : null;
  const efficiency =
    hoursDelta && hoursDelta > 0
      ? Number((input.quantityLiters / hoursDelta).toFixed(2))
      : null;

  const actorName = await resolveActorName(context.userId);
  const fuelId = new Types.ObjectId();

  const created = await withTransaction(async (session) => {
    let txnId: Types.ObjectId | null = null;
    if (input.inventoryItemId && input.warehouseId) {
      const moveRes = await applyInventoryMovementTx({
        context,
        transactionType: "stock_out",
        itemId: input.inventoryItemId,
        warehouseId: input.warehouseId,
        quantity: input.quantityLiters,
        referenceType: "manual",
        referenceId: String(fuelId),
        referenceCode: input.fuelCode,
        reason: `Fuel fill for ${eq.name} (${input.fuelCode})`,
        actorName,
        session,
      });
      txnId = moveRes.transactions[0]?._id ?? null;
    }

    const totalCost = Number(
      (input.quantityLiters * input.unitCost).toFixed(2)
    );

    const [doc] = await FuelRecordModel.create(
      [
        {
          _id: fuelId,
          organizationId: new Types.ObjectId(context.organizationId),
          fuelCode: input.fuelCode,
          equipmentId: eq._id,
          farmId: input.farmId ? new Types.ObjectId(input.farmId) : null,
          cultivationCycleId: input.cultivationCycleId
            ? new Types.ObjectId(input.cultivationCycleId)
            : null,
          operatorEmployeeId: input.operatorEmployeeId
            ? new Types.ObjectId(input.operatorEmployeeId)
            : null,
          fueledAt: input.fueledAt,
          quantityLiters: input.quantityLiters,
          unitCost: input.unitCost,
          totalCost,
          currency: input.currency,
          meterHoursAtFill: input.meterHoursAtFill,
          previousMeterHours: prevHours,
          hoursSinceLastFill: hoursDelta,
          fuelEfficiencyLitersPerHour: efficiency,
          inventoryItemId: input.inventoryItemId
            ? new Types.ObjectId(input.inventoryItemId)
            : null,
          warehouseId: input.warehouseId
            ? new Types.ObjectId(input.warehouseId)
            : null,
          transactionId: txnId,
          supplierOrStation: input.supplierOrStation || null,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    if (input.meterHoursAtFill > eq.currentMeterHours) {
      eq.currentMeterHours = input.meterHoursAtFill;
      eq.updatedBy = new Types.ObjectId(context.userId);
      await eq.save(session ? { session } : undefined);
    }

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "fuel_record.create",
      resourceType: "fuel",
      resourceId: String(doc._id),
      metadata: {
        fuelCode: doc.fuelCode,
        equipmentId: String(eq._id),
        quantityLiters: doc.quantityLiters,
        totalCost,
      },
      session: session ?? undefined,
    });

    return doc;
  });

  const [dto] = await hydrateFuelRecords(context.organizationId, [created]);
  return dto;
}

// ============================================================================
// Machinery Dashboard Stats
// ============================================================================

export async function getMachineryDashboardStats(
  context: TenantContext
): Promise<MachineryDashboardStats> {
  assertPermission(context.permissions, "machinery.view");
  await connectToDatabase();

  const [equipment, maintenance, fuel] = await Promise.all([
    EquipmentModel.find(withTenantFilter(context.organizationId)).lean(),
    MaintenanceRecordModel.find(
      withTenantFilter(context.organizationId, {
        status: { $ne: "cancelled" as const },
      })
    ).lean(),
    FuelRecordModel.find(withTenantFilter(context.organizationId)).lean(),
  ]);

  const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const statusMap = new Map<string, number>();
  const costMap = new Map<
    string,
    { equipmentName: string; maintenanceCost: number; fuelCost: number }
  >();

  let totalOperatingHours = 0;
  let serviceDueCount = 0;

  for (const eq of equipment) {
    totalOperatingHours += eq.currentMeterHours ?? 0;
    statusMap.set(eq.status, (statusMap.get(eq.status) ?? 0) + 1);
    const dueByHours =
      eq.nextServiceDueHours != null &&
      eq.currentMeterHours >= eq.nextServiceDueHours - 20;
    const dueByDate =
      eq.nextServiceDueDate != null && eq.nextServiceDueDate <= in14Days;
    if (dueByHours || dueByDate) serviceDueCount += 1;
    costMap.set(String(eq._id), {
      equipmentName: eq.name,
      maintenanceCost: 0,
      fuelCost: 0,
    });
  }

  let totalMaintenanceCost = 0;
  for (const m of maintenance) {
    totalMaintenanceCost += m.totalCost ?? 0;
    const entry = costMap.get(String(m.equipmentId));
    if (entry) entry.maintenanceCost += m.totalCost ?? 0;
  }

  let totalFuelLiters = 0;
  let totalFuelCost = 0;
  for (const f of fuel) {
    totalFuelLiters += f.quantityLiters ?? 0;
    totalFuelCost += f.totalCost ?? 0;
    const entry = costMap.get(String(f.equipmentId));
    if (entry) entry.fuelCost += f.totalCost ?? 0;
  }

  return {
    totalEquipment: equipment.length,
    availableCount: equipment.filter((e) => e.status === "available").length,
    allocatedCount: equipment.filter((e) => e.status === "allocated").length,
    maintenanceCount: equipment.filter((e) => e.status === "maintenance").length,
    serviceDueCount,
    totalOperatingHours: Number(totalOperatingHours.toFixed(1)),
    totalFuelLiters: Number(totalFuelLiters.toFixed(2)),
    totalFuelCost: Number(totalFuelCost.toFixed(2)),
    totalMaintenanceCost: Number(totalMaintenanceCost.toFixed(2)),
    costByEquipment: Array.from(costMap.values())
      .map((c) => ({
        equipmentName: c.equipmentName,
        maintenanceCost: Number(c.maintenanceCost.toFixed(2)),
        fuelCost: Number(c.fuelCost.toFixed(2)),
      }))
      .slice(0, 8),
    statusBreakdown: Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
  };
}
