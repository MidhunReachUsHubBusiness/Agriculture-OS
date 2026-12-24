import crypto from "node:crypto";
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
import { CropModel } from "@/modules/crops/models/crop.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import {
  applyInventoryMovementTx,
  requireTenantInventoryItem,
} from "@/modules/inventory/services/stock-ledger.service";
import { StorageLocationModel } from "@/modules/warehouses/models/storage-location.model";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import type { PaginatedResult, PaginationParams } from "@/types";
import {
  HarvestBatchModel,
  type HarvestBatchDocument,
} from "../models/harvest-batch.model";
import {
  HarvestPlanModel,
  type HarvestPlanDocument,
} from "../models/harvest-plan.model";
import {
  HarvestRecordModel,
  type HarvestRecordDocument,
} from "../models/harvest-record.model";
import {
  ProductGradeModel,
  type ProductGradeDocument,
} from "../models/product-grade.model";
import {
  QualityInspectionModel,
  type QualityInspectionDocument,
} from "../models/quality-inspection.model";
import {
  WastageRecordModel,
  type WastageRecordDocument,
} from "../models/wastage-record.model";
import type {
  HarvestPlanPayloadInput,
  HarvestRecordPayloadInput,
  ProductGradePayloadInput,
  QualityInspectionPayloadInput,
  ReceiveHarvestBatchInput,
  UpdateBatchPackagingDispatchInput,
  WastageRecordPayloadInput,
} from "../schemas/harvest.schema";

export interface ProductGradeDTO {
  id: string;
  name: string;
  code: string;
  cropId: string | null;
  cropName: string | null;
  rankOrder: number;
  maxMoisturePercent: number | null;
  maxDefectPercent: number | null;
  priceMultiplier: number;
  description: string | null;
  isActive: boolean;
}

export interface HarvestPlanDTO {
  id: string;
  planCode: string;
  title: string;
  farmId: string;
  farmName: string;
  plotId: string;
  plotName: string;
  cultivationCycleId: string;
  cycleName: string;
  cropId: string;
  cropName: string;
  scheduledStartDate: string;
  scheduledEndDate: string;
  expectedYieldKg: number;
  estimatedLabourCost: number;
  estimatedCrewSize: number;
  targetWarehouseId: string | null;
  targetWarehouseName: string | null;
  status: HarvestPlanDocument["status"];
  supervisorName: string | null;
  notes: string | null;
}

export interface HarvestRecordDTO {
  id: string;
  recordCode: string;
  harvestPlanId: string | null;
  farmId: string;
  farmName: string;
  plotId: string;
  plotName: string;
  cultivationCycleId: string;
  cycleName: string;
  cropId: string;
  cropName: string;
  harvestDate: string;
  expectedYieldKg: number;
  actualYieldKg: number;
  lossQuantityKg: number;
  netYieldKg: number;
  varianceKg: number;
  qualityRating: HarvestRecordDocument["qualityRating"];
  gradeId: string | null;
  gradeName: string | null;
  moisturePercent: number | null;
  labourCost: number;
  currency: string;
  harvestedByName: string | null;
  batchId: string | null;
  batchCode: string | null;
  notes: string | null;
}

export interface HarvestBatchDTO {
  id: string;
  batchCode: string;
  harvestRecordId: string;
  // Full traceability chain
  farmId: string;
  farmName: string;
  plotId: string;
  plotName: string;
  cultivationCycleId: string;
  cycleName: string;
  cropId: string;
  cropName: string;
  harvestDate: string;
  gradeId: string | null;
  gradeName: string | null;
  initialQuantityKg: number;
  currentQuantityKg: number;
  wastageQuantityKg: number;
  packagingType: HarvestBatchDocument["packagingType"];
  packagedUnits: number;
  unitWeightKg: number | null;
  inventoryItemId: string | null;
  warehouseId: string | null;
  warehouseName: string | null;
  storageLocationId: string | null;
  storageLocationName: string | null;
  inventoryBatchId: string | null;
  inventoryTransactionId: string | null;
  unitCostEstimate: number;
  receivedAt: string | null;
  expiryDate: string | null;
  dispatchReference: string | null;
  dispatchedAt: string | null;
  status: HarvestBatchDocument["status"];
  notes: string | null;
}

export interface QualityInspectionDTO {
  id: string;
  inspectionCode: string;
  harvestBatchId: string;
  batchCode: string;
  cropName: string;
  warehouseName: string | null;
  gradeName: string | null;
  inspectedAt: string;
  inspectorName: string;
  moisturePercent: number | null;
  foreignMatterPercent: number | null;
  defectPercent: number | null;
  temperatureC: number | null;
  outcome: QualityInspectionDocument["outcome"];
  observations: string | null;
  correctiveAction: string | null;
}

export interface WastageRecordDTO {
  id: string;
  wastageCode: string;
  harvestBatchId: string;
  batchCode: string;
  cropName: string;
  warehouseName: string | null;
  recordedAt: string;
  cause: WastageRecordDocument["cause"];
  quantityKg: number;
  estimatedLossValue: number;
  currency: string;
  inventoryTransactionId: string | null;
  recordedByName: string;
  disposalMethod: string | null;
  notes: string | null;
}

export interface HarvestDashboardStats {
  totalPlans: number;
  scheduledPlans: number;
  totalHarvestRecords: number;
  totalExpectedYieldKg: number;
  totalActualYieldKg: number;
  totalHarvestLossKg: number;
  totalNetYieldKg: number;
  totalLabourCost: number;
  totalBatches: number;
  inStorageQuantityKg: number;
  pendingIntakeBatches: number;
  quarantinedBatches: number;
  totalPostHarvestWastageKg: number;
  totalWastageValue: number;
  productionByCrop: { cropName: string; expectedKg: number; actualKg: number }[];
  productionByPlot: { plotName: string; netYieldKg: number; lossKg: number }[];
  wastageByCause: { cause: string; quantityKg: number }[];
}

async function resolveActorName(userId: string): Promise<string> {
  const user = await UserModel.findById(userId).select("name").lean();
  return user?.name ?? "Operator";
}

async function requireTenantCycleDoc(organizationId: string, cycleId: string) {
  const cycle = await CultivationCycleModel.findOne({
    _id: new Types.ObjectId(cycleId),
    deletedAt: null,
  }).lean();
  if (!cycle) throw new NotFoundError("Cultivation cycle not found");
  assertRecordBelongsToTenant(cycle.organizationId, organizationId);
  return cycle;
}

async function requireTenantWarehouseDoc(
  organizationId: string,
  warehouseId: string
) {
  const wh = await WarehouseModel.findOne({
    _id: new Types.ObjectId(warehouseId),
    deletedAt: null,
  }).lean();
  if (!wh) throw new NotFoundError("Warehouse not found");
  assertRecordBelongsToTenant(wh.organizationId, organizationId);
  return wh;
}

export async function requireTenantHarvestBatch(
  organizationId: string,
  batchId: string
): Promise<HydratedDocument<HarvestBatchDocument>> {
  const batch = await HarvestBatchModel.findOne({
    _id: new Types.ObjectId(batchId),
    deletedAt: null,
  });
  if (!batch) throw new NotFoundError("Harvest batch not found");
  assertRecordBelongsToTenant(batch.organizationId, organizationId);
  return batch;
}

function makeBatchCode(harvestDate: Date): string {
  const stamp = harvestDate.toISOString().slice(0, 10).replace(/-/g, "");
  return `HB-${stamp}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

// ============================================================================
// Product Grades
// ============================================================================

export async function listProductGrades(
  context: TenantContext
): Promise<ProductGradeDTO[]> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const [grades, crops] = await Promise.all([
    ProductGradeModel.find(withTenantFilter(context.organizationId))
      .sort({ rankOrder: 1, name: 1 })
      .lean(),
    CropModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));

  return (grades as ProductGradeDocument[]).map((g) => ({
    id: String(g._id),
    name: g.name,
    code: g.code,
    cropId: g.cropId ? String(g.cropId) : null,
    cropName: g.cropId ? cropMap.get(String(g.cropId)) ?? null : null,
    rankOrder: g.rankOrder,
    maxMoisturePercent: g.maxMoisturePercent ?? null,
    maxDefectPercent: g.maxDefectPercent ?? null,
    priceMultiplier: g.priceMultiplier,
    description: g.description ?? null,
    isActive: g.isActive,
  }));
}

export async function createProductGrade(
  context: TenantContext,
  input: ProductGradePayloadInput
): Promise<ProductGradeDTO> {
  assertPermission(context.permissions, "harvest.manage");
  await connectToDatabase();

  const dup = await ProductGradeModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (dup) {
    throw new ConflictError(`Grade code "${input.code}" already exists`);
  }

  const created = await ProductGradeModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    code: input.code,
    cropId: input.cropId ? new Types.ObjectId(input.cropId) : null,
    rankOrder: input.rankOrder,
    maxMoisturePercent: input.maxMoisturePercent ?? null,
    maxDefectPercent: input.maxDefectPercent ?? null,
    priceMultiplier: input.priceMultiplier,
    description: input.description || null,
    isActive: input.isActive,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  const list = await listProductGrades(context);
  return list.find((g) => g.id === String(created._id))!;
}

// ============================================================================
// Harvest Plans & Scheduling
// ============================================================================

async function hydratePlans(
  organizationId: string,
  docs: HarvestPlanDocument[]
): Promise<HarvestPlanDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const [farms, plots, cycles, crops, warehouses] = await Promise.all([
    FarmModel.find({ organizationId: orgObjId }).select("name").lean(),
    PlotModel.find({ organizationId: orgObjId }).select("name").lean(),
    CultivationCycleModel.find({ organizationId: orgObjId })
      .select("name")
      .lean(),
    CropModel.find({ organizationId: orgObjId }).select("name").lean(),
    WarehouseModel.find({ organizationId: orgObjId }).select("name").lean(),
  ]);
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));

  return docs.map((d) => ({
    id: String(d._id),
    planCode: d.planCode,
    title: d.title,
    farmId: String(d.farmId),
    farmName: farmMap.get(String(d.farmId)) ?? "Farm",
    plotId: String(d.plotId),
    plotName: plotMap.get(String(d.plotId)) ?? "Plot",
    cultivationCycleId: String(d.cultivationCycleId),
    cycleName: cycleMap.get(String(d.cultivationCycleId)) ?? "Cycle",
    cropId: String(d.cropId),
    cropName: cropMap.get(String(d.cropId)) ?? "Crop",
    scheduledStartDate: d.scheduledStartDate.toISOString(),
    scheduledEndDate: d.scheduledEndDate.toISOString(),
    expectedYieldKg: d.expectedYieldKg,
    estimatedLabourCost: d.estimatedLabourCost,
    estimatedCrewSize: d.estimatedCrewSize,
    targetWarehouseId: d.targetWarehouseId ? String(d.targetWarehouseId) : null,
    targetWarehouseName: d.targetWarehouseId
      ? whMap.get(String(d.targetWarehouseId)) ?? null
      : null,
    status: d.status,
    supervisorName: d.supervisorName ?? null,
    notes: d.notes ?? null,
  }));
}

export async function listHarvestPlans(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    status?: string;
    cultivationCycleId?: string;
  } = {}
): Promise<PaginatedResult<HarvestPlanDTO>> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "scheduledStartDate",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.status) filter.status = params.status;
  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }

  const [docs, totalItems] = await Promise.all([
    HarvestPlanModel.find(filter)
      .sort({ scheduledStartDate: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    HarvestPlanModel.countDocuments(filter),
  ]);

  return {
    items: await hydratePlans(
      context.organizationId,
      docs as HarvestPlanDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createHarvestPlan(
  context: TenantContext,
  input: HarvestPlanPayloadInput
): Promise<HarvestPlanDTO> {
  assertPermission(context.permissions, "harvest.manage");
  await connectToDatabase();

  const dup = await HarvestPlanModel.findOne(
    withTenantFilter(context.organizationId, { planCode: input.planCode })
  ).lean();
  if (dup) {
    throw new ConflictError(`Harvest plan code "${input.planCode}" already exists`);
  }

  const cycle = await requireTenantCycleDoc(
    context.organizationId,
    input.cultivationCycleId
  );
  if (input.targetWarehouseId) {
    await requireTenantWarehouseDoc(
      context.organizationId,
      input.targetWarehouseId
    );
  }

  const created = await HarvestPlanModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    planCode: input.planCode,
    title: input.title.trim(),
    farmId: cycle.farmId,
    plotId: cycle.plotId,
    cultivationCycleId: cycle._id,
    cropId: cycle.cropId,
    scheduledStartDate: input.scheduledStartDate,
    scheduledEndDate: input.scheduledEndDate,
    expectedYieldKg: input.expectedYieldKg,
    estimatedLabourCost: input.estimatedLabourCost,
    estimatedCrewSize: input.estimatedCrewSize,
    targetWarehouseId: input.targetWarehouseId
      ? new Types.ObjectId(input.targetWarehouseId)
      : null,
    status: input.status,
    supervisorName: input.supervisorName || null,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "harvest_plan.create",
    resourceType: "harvest",
    resourceId: String(created._id),
    metadata: { planCode: created.planCode, expectedYieldKg: created.expectedYieldKg },
  });

  const [dto] = await hydratePlans(context.organizationId, [created]);
  return dto;
}

// ============================================================================
// Harvest Records & Automatic Traceable Batch Generation
// ============================================================================

async function hydrateRecords(
  organizationId: string,
  docs: HarvestRecordDocument[]
): Promise<HarvestRecordDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const [farms, plots, cycles, crops, grades, batches] = await Promise.all([
    FarmModel.find({ organizationId: orgObjId }).select("name").lean(),
    PlotModel.find({ organizationId: orgObjId }).select("name").lean(),
    CultivationCycleModel.find({ organizationId: orgObjId })
      .select("name")
      .lean(),
    CropModel.find({ organizationId: orgObjId }).select("name").lean(),
    ProductGradeModel.find({ organizationId: orgObjId }).select("name").lean(),
    HarvestBatchModel.find({ organizationId: orgObjId })
      .select("batchCode")
      .lean(),
  ]);
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));
  const gradeMap = new Map(grades.map((g) => [String(g._id), g.name]));
  const batchMap = new Map(batches.map((b) => [String(b._id), b.batchCode]));

  return docs.map((d) => ({
    id: String(d._id),
    recordCode: d.recordCode,
    harvestPlanId: d.harvestPlanId ? String(d.harvestPlanId) : null,
    farmId: String(d.farmId),
    farmName: farmMap.get(String(d.farmId)) ?? "Farm",
    plotId: String(d.plotId),
    plotName: plotMap.get(String(d.plotId)) ?? "Plot",
    cultivationCycleId: String(d.cultivationCycleId),
    cycleName: cycleMap.get(String(d.cultivationCycleId)) ?? "Cycle",
    cropId: String(d.cropId),
    cropName: cropMap.get(String(d.cropId)) ?? "Crop",
    harvestDate: d.harvestDate.toISOString(),
    expectedYieldKg: d.expectedYieldKg,
    actualYieldKg: d.actualYieldKg,
    lossQuantityKg: d.lossQuantityKg,
    netYieldKg: d.netYieldKg,
    varianceKg: Number((d.netYieldKg - d.expectedYieldKg).toFixed(2)),
    qualityRating: d.qualityRating,
    gradeId: d.gradeId ? String(d.gradeId) : null,
    gradeName: d.gradeId ? gradeMap.get(String(d.gradeId)) ?? null : null,
    moisturePercent: d.moisturePercent ?? null,
    labourCost: d.labourCost,
    currency: d.currency,
    harvestedByName: d.harvestedByName ?? null,
    batchId: d.batchId ? String(d.batchId) : null,
    batchCode: d.batchId ? batchMap.get(String(d.batchId)) ?? null : null,
    notes: d.notes ?? null,
  }));
}

export async function listHarvestRecords(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    farmId?: string;
    plotId?: string;
    cultivationCycleId?: string;
    cropId?: string;
  } = {}
): Promise<PaginatedResult<HarvestRecordDTO>> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["harvestDate", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.plotId) filter.plotId = new Types.ObjectId(params.plotId);
  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }
  if (params.cropId) filter.cropId = new Types.ObjectId(params.cropId);

  const [docs, totalItems] = await Promise.all([
    HarvestRecordModel.find(filter)
      .sort({ harvestDate: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    HarvestRecordModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateRecords(
      context.organizationId,
      docs as HarvestRecordDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createHarvestRecord(
  context: TenantContext,
  input: HarvestRecordPayloadInput
): Promise<HarvestRecordDTO> {
  assertPermission(context.permissions, "harvest.manage");
  await connectToDatabase();

  const dup = await HarvestRecordModel.findOne(
    withTenantFilter(context.organizationId, { recordCode: input.recordCode })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Harvest record code "${input.recordCode}" already exists`
    );
  }

  const cycle = await requireTenantCycleDoc(
    context.organizationId,
    input.cultivationCycleId
  );
  const netYieldKg = Number(
    Math.max(0, input.actualYieldKg - input.lossQuantityKg).toFixed(2)
  );
  const resolvedBatchCode = (
    input.batchCode?.trim() || makeBatchCode(input.harvestDate)
  ).toUpperCase();
  const actorName = input.harvestedByName?.trim() || (await resolveActorName(context.userId));

  const created = await withTransaction(async (session) => {
    const recordId = new Types.ObjectId();
    const batchId = new Types.ObjectId();

    const [batch] = await HarvestBatchModel.create(
      [
        {
          _id: batchId,
          organizationId: new Types.ObjectId(context.organizationId),
          batchCode: resolvedBatchCode,
          harvestRecordId: recordId,
          farmId: cycle.farmId,
          plotId: cycle.plotId,
          cultivationCycleId: cycle._id,
          cropId: cycle.cropId,
          harvestDate: input.harvestDate,
          gradeId: input.gradeId ? new Types.ObjectId(input.gradeId) : null,
          initialQuantityKg: netYieldKg,
          currentQuantityKg: netYieldKg,
          wastageQuantityKg: 0,
          packagingType: input.packagingType,
          packagedUnits: input.packagedUnits,
          unitWeightKg: input.unitWeightKg ?? null,
          expiryDate: input.expiryDate ?? null,
          status: "pending_intake",
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    const [rec] = await HarvestRecordModel.create(
      [
        {
          _id: recordId,
          organizationId: new Types.ObjectId(context.organizationId),
          recordCode: input.recordCode,
          harvestPlanId: input.harvestPlanId
            ? new Types.ObjectId(input.harvestPlanId)
            : null,
          farmId: cycle.farmId,
          plotId: cycle.plotId,
          cultivationCycleId: cycle._id,
          cropId: cycle.cropId,
          harvestDate: input.harvestDate,
          expectedYieldKg: input.expectedYieldKg,
          actualYieldKg: input.actualYieldKg,
          lossQuantityKg: input.lossQuantityKg,
          netYieldKg,
          qualityRating: input.qualityRating,
          gradeId: input.gradeId ? new Types.ObjectId(input.gradeId) : null,
          moisturePercent: input.moisturePercent ?? null,
          labourCost: input.labourCost,
          currency: input.currency,
          harvestedByName: actorName,
          batchId: batch._id,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    if (input.harvestPlanId) {
      await HarvestPlanModel.updateOne(
        {
          _id: new Types.ObjectId(input.harvestPlanId),
          organizationId: new Types.ObjectId(context.organizationId),
        },
        { $set: { status: "completed", updatedBy: new Types.ObjectId(context.userId) } },
        session ? { session } : undefined
      );
    }

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "harvest_record.create",
      resourceType: "harvest",
      resourceId: String(rec._id),
      metadata: {
        recordCode: rec.recordCode,
        batchCode: batch.batchCode,
        netYieldKg,
      },
      session: session ?? undefined,
    });

    return rec;
  });

  const [dto] = await hydrateRecords(context.organizationId, [created]);
  return dto;
}

// ============================================================================
// Harvest Batches, Receiving into Warehouse Storage, Packaging & Dispatch
// ============================================================================

async function hydrateBatches(
  organizationId: string,
  docs: HarvestBatchDocument[]
): Promise<HarvestBatchDTO[]> {
  if (docs.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const [farms, plots, cycles, crops, grades, warehouses, locations] =
    await Promise.all([
      FarmModel.find({ organizationId: orgObjId }).select("name").lean(),
      PlotModel.find({ organizationId: orgObjId }).select("name").lean(),
      CultivationCycleModel.find({ organizationId: orgObjId })
        .select("name")
        .lean(),
      CropModel.find({ organizationId: orgObjId }).select("name").lean(),
      ProductGradeModel.find({ organizationId: orgObjId }).select("name").lean(),
      WarehouseModel.find({ organizationId: orgObjId }).select("name").lean(),
      StorageLocationModel.find({ organizationId: orgObjId })
        .select("name code")
        .lean(),
    ]);
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));
  const gradeMap = new Map(grades.map((g) => [String(g._id), g.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));
  const locMap = new Map(
    locations.map((l) => [String(l._id), `${l.code} — ${l.name}`])
  );

  return docs.map((d) => ({
    id: String(d._id),
    batchCode: d.batchCode,
    harvestRecordId: String(d.harvestRecordId),
    farmId: String(d.farmId),
    farmName: farmMap.get(String(d.farmId)) ?? "Farm",
    plotId: String(d.plotId),
    plotName: plotMap.get(String(d.plotId)) ?? "Plot",
    cultivationCycleId: String(d.cultivationCycleId),
    cycleName: cycleMap.get(String(d.cultivationCycleId)) ?? "Cycle",
    cropId: String(d.cropId),
    cropName: cropMap.get(String(d.cropId)) ?? "Crop",
    harvestDate: d.harvestDate.toISOString(),
    gradeId: d.gradeId ? String(d.gradeId) : null,
    gradeName: d.gradeId ? gradeMap.get(String(d.gradeId)) ?? null : null,
    initialQuantityKg: d.initialQuantityKg,
    currentQuantityKg: d.currentQuantityKg,
    wastageQuantityKg: d.wastageQuantityKg,
    packagingType: d.packagingType,
    packagedUnits: d.packagedUnits,
    unitWeightKg: d.unitWeightKg ?? null,
    inventoryItemId: d.inventoryItemId ? String(d.inventoryItemId) : null,
    warehouseId: d.warehouseId ? String(d.warehouseId) : null,
    warehouseName: d.warehouseId
      ? whMap.get(String(d.warehouseId)) ?? null
      : null,
    storageLocationId: d.storageLocationId ? String(d.storageLocationId) : null,
    storageLocationName: d.storageLocationId
      ? locMap.get(String(d.storageLocationId)) ?? null
      : null,
    inventoryBatchId: d.inventoryBatchId ? String(d.inventoryBatchId) : null,
    inventoryTransactionId: d.inventoryTransactionId
      ? String(d.inventoryTransactionId)
      : null,
    unitCostEstimate: d.unitCostEstimate,
    receivedAt: d.receivedAt ? d.receivedAt.toISOString() : null,
    expiryDate: d.expiryDate ? d.expiryDate.toISOString() : null,
    dispatchReference: d.dispatchReference ?? null,
    dispatchedAt: d.dispatchedAt ? d.dispatchedAt.toISOString() : null,
    status: d.status,
    notes: d.notes ?? null,
  }));
}

export async function listHarvestBatches(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    status?: string;
    warehouseId?: string;
    farmId?: string;
    cropId?: string;
    cultivationCycleId?: string;
  } = {}
): Promise<PaginatedResult<HarvestBatchDTO>> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["harvestDate", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.status) filter.status = params.status;
  if (params.warehouseId) {
    filter.warehouseId = new Types.ObjectId(params.warehouseId);
  }
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.cropId) filter.cropId = new Types.ObjectId(params.cropId);
  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.batchCode = { $regex: escaped, $options: "i" };
  }

  const [docs, totalItems] = await Promise.all([
    HarvestBatchModel.find(filter)
      .sort({ harvestDate: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    HarvestBatchModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateBatches(
      context.organizationId,
      docs as HarvestBatchDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getHarvestBatchById(
  context: TenantContext,
  batchId: string
): Promise<HarvestBatchDTO> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const batch = await requireTenantHarvestBatch(
    context.organizationId,
    batchId
  );
  const [dto] = await hydrateBatches(context.organizationId, [batch]);
  return dto;
}

/**
 * Receives a pending harvest batch into a warehouse storage location and
 * atomically creates the corresponding InventoryBatch and InventoryTransaction
 * ("harvest_intake") with full farm/plot/cycle traceability.
 */
export async function receiveHarvestBatchIntoStorage(
  context: TenantContext,
  batchId: string,
  input: ReceiveHarvestBatchInput
): Promise<HarvestBatchDTO> {
  assertPermission(context.permissions, "harvest.manage");
  await connectToDatabase();

  const batch = await requireTenantHarvestBatch(
    context.organizationId,
    batchId
  );
  if (batch.status !== "pending_intake") {
    throw new ConflictError(
      `Harvest batch "${batch.batchCode}" has already been received (${batch.status})`
    );
  }
  if (batch.currentQuantityKg <= 0) {
    throw new ValidationError("Cannot receive a batch with zero quantity");
  }

  const [warehouse, invItem] = await Promise.all([
    requireTenantWarehouseDoc(context.organizationId, input.warehouseId),
    requireTenantInventoryItem(context.organizationId, input.inventoryItemId),
  ]);

  let storageLoc: HydratedDocument<
    import("@/modules/warehouses/models/storage-location.model").StorageLocationDocument
  > | null = null;
  if (input.storageLocationId) {
    storageLoc = await StorageLocationModel.findOne({
      _id: new Types.ObjectId(input.storageLocationId),
      deletedAt: null,
    });
    if (!storageLoc) throw new NotFoundError("Storage location not found");
    assertRecordBelongsToTenant(
      storageLoc.organizationId,
      context.organizationId
    );
    if (String(storageLoc.warehouseId) !== String(warehouse._id)) {
      throw new ValidationError(
        "Selected storage location does not belong to the chosen warehouse"
      );
    }
    if (
      storageLoc.capacityKg > 0 &&
      storageLoc.currentOccupancyKg + batch.currentQuantityKg >
        storageLoc.capacityKg + 1e-6
    ) {
      throw new ConflictError(
        `Storage location "${storageLoc.name}" has insufficient capacity (${Math.max(
          0,
          storageLoc.capacityKg - storageLoc.currentOccupancyKg
        )} kg remaining)`
      );
    }
  }

  const actorName = await resolveActorName(context.userId);
  const receivedAt = input.receivedAt ?? new Date();

  await withTransaction(async (session) => {
    const moveRes = await applyInventoryMovementTx({
      context,
      transactionType: "harvest_intake",
      itemId: String(invItem._id),
      warehouseId: String(warehouse._id),
      batchNumber: batch.batchCode,
      manufacturingDate: batch.harvestDate,
      expiryDate: input.expiryDate ?? batch.expiryDate ?? null,
      quantity: batch.currentQuantityKg,
      unitCost: input.unitCostEstimate,
      referenceType: "harvest_batch",
      referenceId: String(batch._id),
      referenceCode: batch.batchCode,
      cultivationCycleId: String(batch.cultivationCycleId),
      farmId: String(batch.farmId),
      plotId: String(batch.plotId),
      reason: `Harvest batch intake (${batch.batchCode}) into ${warehouse.name}`,
      notes: input.notes,
      performedAt: receivedAt,
      actorName,
      session,
    });

    if (storageLoc) {
      storageLoc.currentOccupancyKg = Number(
        (storageLoc.currentOccupancyKg + batch.currentQuantityKg).toFixed(2)
      );
      if (
        storageLoc.capacityKg > 0 &&
        storageLoc.currentOccupancyKg >= storageLoc.capacityKg
      ) {
        storageLoc.status = "full";
      }
      storageLoc.updatedBy = new Types.ObjectId(context.userId);
      await storageLoc.save(session ? { session } : undefined);
    }

    batch.inventoryItemId = invItem._id;
    batch.warehouseId = warehouse._id;
    batch.storageLocationId = storageLoc?._id ?? null;
    batch.inventoryBatchId = moveRes.batchesAffected[0]?._id ?? null;
    batch.inventoryTransactionId = moveRes.transactions[0]?._id ?? null;
    batch.unitCostEstimate = input.unitCostEstimate;
    if (input.packagingType) batch.packagingType = input.packagingType;
    if (input.packagedUnits !== undefined) {
      batch.packagedUnits = input.packagedUnits;
    }
    if (input.unitWeightKg !== undefined) {
      batch.unitWeightKg = input.unitWeightKg;
    }
    if (input.expiryDate) batch.expiryDate = input.expiryDate;
    batch.receivedAt = receivedAt;
    batch.status = "in_storage";
    batch.updatedBy = new Types.ObjectId(context.userId);
    await batch.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "harvest_batch.receive",
      resourceType: "harvest",
      resourceId: String(batch._id),
      metadata: {
        batchCode: batch.batchCode,
        warehouseId: String(warehouse._id),
        inventoryTransactionId: String(moveRes.transactions[0]?._id ?? ""),
        quantityKg: batch.currentQuantityKg,
      },
      session: session ?? undefined,
    });
  });

  return getHarvestBatchById(context, String(batch._id));
}

export async function updateBatchPackagingOrDispatch(
  context: TenantContext,
  batchId: string,
  input: UpdateBatchPackagingDispatchInput
): Promise<HarvestBatchDTO> {
  assertPermission(context.permissions, "harvest.manage");
  await connectToDatabase();

  const batch = await requireTenantHarvestBatch(
    context.organizationId,
    batchId
  );

  if (input.action === "package") {
    if (input.packagingType) batch.packagingType = input.packagingType;
    if (input.packagedUnits !== undefined) {
      batch.packagedUnits = input.packagedUnits;
    }
    if (input.unitWeightKg !== undefined) {
      batch.unitWeightKg = input.unitWeightKg;
    }
  } else if (input.action === "ready_for_dispatch") {
    if (batch.status === "quarantined") {
      throw new ConflictError(
        "Quarantined batches cannot be marked ready for dispatch"
      );
    }
    batch.status = "ready_for_dispatch";
  } else if (input.action === "dispatch") {
    if (batch.status === "quarantined") {
      throw new ConflictError("Cannot dispatch a quarantined harvest batch");
    }
    batch.status = "dispatched";
    batch.dispatchReference = input.dispatchReference || `DSP-${batch.batchCode}`;
    batch.dispatchedAt = new Date();
  }

  if (input.notes) batch.notes = input.notes;
  batch.updatedBy = new Types.ObjectId(context.userId);
  await batch.save();

  return getHarvestBatchById(context, String(batch._id));
}

// ============================================================================
// Quality Inspections
// ============================================================================

export async function listQualityInspections(
  context: TenantContext,
  harvestBatchId?: string
): Promise<QualityInspectionDTO[]> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const filter = withTenantFilter(
    context.organizationId,
    harvestBatchId ? { harvestBatchId: new Types.ObjectId(harvestBatchId) } : {}
  );
  const [docs, batches, crops, warehouses, grades] = await Promise.all([
    QualityInspectionModel.find(filter).sort({ inspectedAt: -1 }).lean(),
    HarvestBatchModel.find(withTenantFilter(context.organizationId))
      .select("batchCode cropId warehouseId")
      .lean(),
    CropModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    WarehouseModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    ProductGradeModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);

  const batchMap = new Map(batches.map((b) => [String(b._id), b]));
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));
  const gradeMap = new Map(grades.map((g) => [String(g._id), g.name]));

  return (docs as QualityInspectionDocument[]).map((d) => {
    const b = batchMap.get(String(d.harvestBatchId));
    return {
      id: String(d._id),
      inspectionCode: d.inspectionCode,
      harvestBatchId: String(d.harvestBatchId),
      batchCode: b?.batchCode ?? "BATCH",
      cropName: b ? cropMap.get(String(b.cropId)) ?? "Crop" : "Crop",
      warehouseName: d.warehouseId
        ? whMap.get(String(d.warehouseId)) ?? null
        : null,
      gradeName: d.gradeId ? gradeMap.get(String(d.gradeId)) ?? null : null,
      inspectedAt: d.inspectedAt.toISOString(),
      inspectorName: d.inspectorName,
      moisturePercent: d.moisturePercent ?? null,
      foreignMatterPercent: d.foreignMatterPercent ?? null,
      defectPercent: d.defectPercent ?? null,
      temperatureC: d.temperatureC ?? null,
      outcome: d.outcome,
      observations: d.observations ?? null,
      correctiveAction: d.correctiveAction ?? null,
    };
  });
}

export async function createQualityInspection(
  context: TenantContext,
  input: QualityInspectionPayloadInput
): Promise<QualityInspectionDTO> {
  assertPermission(context.permissions, "harvest.manage");
  await connectToDatabase();

  const dup = await QualityInspectionModel.findOne(
    withTenantFilter(context.organizationId, {
      inspectionCode: input.inspectionCode,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Inspection code "${input.inspectionCode}" already exists`
    );
  }

  const batch = await requireTenantHarvestBatch(
    context.organizationId,
    input.harvestBatchId
  );

  const created = await withTransaction(async (session) => {
    const [doc] = await QualityInspectionModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          inspectionCode: input.inspectionCode,
          harvestBatchId: batch._id,
          warehouseId: batch.warehouseId ?? null,
          gradeId: input.gradeId
            ? new Types.ObjectId(input.gradeId)
            : batch.gradeId ?? null,
          inspectedAt: input.inspectedAt ?? new Date(),
          inspectorName: input.inspectorName.trim(),
          moisturePercent: input.moisturePercent ?? null,
          foreignMatterPercent: input.foreignMatterPercent ?? null,
          defectPercent: input.defectPercent ?? null,
          temperatureC: input.temperatureC ?? null,
          outcome: input.outcome,
          observations: input.observations || null,
          correctiveAction: input.correctiveAction || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    if (input.gradeId) {
      batch.gradeId = new Types.ObjectId(input.gradeId);
    }
    if (input.outcome === "quarantine" || input.outcome === "rejected") {
      batch.status = "quarantined";
      if (batch.inventoryBatchId) {
        await InventoryBatchModel.updateOne(
          {
            _id: batch.inventoryBatchId,
            organizationId: new Types.ObjectId(context.organizationId),
          },
          { $set: { status: "quarantined" } },
          session ? { session } : undefined
        );
      }
    } else if (
      input.outcome === "passed" &&
      batch.status === "quarantined" &&
      batch.warehouseId
    ) {
      batch.status = "in_storage";
      if (batch.inventoryBatchId) {
        await InventoryBatchModel.updateOne(
          {
            _id: batch.inventoryBatchId,
            organizationId: new Types.ObjectId(context.organizationId),
          },
          { $set: { status: "available" } },
          session ? { session } : undefined
        );
      }
    }
    batch.updatedBy = new Types.ObjectId(context.userId);
    await batch.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "quality_inspection.create",
      resourceType: "quality",
      resourceId: String(doc._id),
      metadata: { batchCode: batch.batchCode, outcome: input.outcome },
      session: session ?? undefined,
    });

    return doc;
  });

  const list = await listQualityInspections(context, String(batch._id));
  return list.find((i) => i.id === String(created._id))!;
}

// ============================================================================
// Post-Harvest Wastage & Spoilage Records (Atomic Inventory Deduction)
// ============================================================================

export async function listWastageRecords(
  context: TenantContext,
  harvestBatchId?: string
): Promise<WastageRecordDTO[]> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const filter = withTenantFilter(
    context.organizationId,
    harvestBatchId ? { harvestBatchId: new Types.ObjectId(harvestBatchId) } : {}
  );
  const [docs, batches, crops, warehouses] = await Promise.all([
    WastageRecordModel.find(filter).sort({ recordedAt: -1 }).lean(),
    HarvestBatchModel.find(withTenantFilter(context.organizationId))
      .select("batchCode cropId")
      .lean(),
    CropModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    WarehouseModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const batchMap = new Map(batches.map((b) => [String(b._id), b]));
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));

  return (docs as WastageRecordDocument[]).map((d) => {
    const b = batchMap.get(String(d.harvestBatchId));
    return {
      id: String(d._id),
      wastageCode: d.wastageCode,
      harvestBatchId: String(d.harvestBatchId),
      batchCode: b?.batchCode ?? "BATCH",
      cropName: b ? cropMap.get(String(b.cropId)) ?? "Crop" : "Crop",
      warehouseName: d.warehouseId
        ? whMap.get(String(d.warehouseId)) ?? null
        : null,
      recordedAt: d.recordedAt.toISOString(),
      cause: d.cause,
      quantityKg: d.quantityKg,
      estimatedLossValue: d.estimatedLossValue,
      currency: d.currency,
      inventoryTransactionId: d.inventoryTransactionId
        ? String(d.inventoryTransactionId)
        : null,
      recordedByName: d.recordedByName,
      disposalMethod: d.disposalMethod ?? null,
      notes: d.notes ?? null,
    };
  });
}

export async function createWastageRecord(
  context: TenantContext,
  input: WastageRecordPayloadInput
): Promise<WastageRecordDTO> {
  assertPermission(context.permissions, "harvest.manage");
  await connectToDatabase();

  const dup = await WastageRecordModel.findOne(
    withTenantFilter(context.organizationId, { wastageCode: input.wastageCode })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Wastage code "${input.wastageCode}" already exists`
    );
  }

  const batch = await requireTenantHarvestBatch(
    context.organizationId,
    input.harvestBatchId
  );
  if (input.quantityKg > batch.currentQuantityKg + 1e-6) {
    throw new ConflictError(
      `Wastage quantity (${input.quantityKg} kg) exceeds available batch balance (${batch.currentQuantityKg} kg)`
    );
  }

  const actorName = await resolveActorName(context.userId);
  const lossValue =
    input.estimatedLossValue != null
      ? input.estimatedLossValue
      : Number((input.quantityKg * (batch.unitCostEstimate || 0)).toFixed(2));
  const wastageId = new Types.ObjectId();

  await withTransaction(async (session) => {
    let txnId: Types.ObjectId | null = null;
    if (batch.inventoryItemId && batch.warehouseId) {
      const moveRes = await applyInventoryMovementTx({
        context,
        transactionType: "wastage",
        itemId: String(batch.inventoryItemId),
        warehouseId: String(batch.warehouseId),
        batchId: batch.inventoryBatchId ? String(batch.inventoryBatchId) : null,
        quantity: input.quantityKg,
        referenceType: "wastage_record",
        referenceId: String(wastageId),
        referenceCode: input.wastageCode,
        cultivationCycleId: String(batch.cultivationCycleId),
        farmId: String(batch.farmId),
        plotId: String(batch.plotId),
        reason: `Post-harvest ${input.cause} on batch ${batch.batchCode}`,
        notes: input.notes,
        performedAt: input.recordedAt ?? new Date(),
        actorName,
        session,
      });
      txnId = moveRes.transactions[0]?._id ?? null;
    }

    if (batch.storageLocationId) {
      const loc = await StorageLocationModel.findOne({
        _id: batch.storageLocationId,
        organizationId: new Types.ObjectId(context.organizationId),
      });
      if (loc) {
        loc.currentOccupancyKg = Math.max(
          0,
          Number((loc.currentOccupancyKg - input.quantityKg).toFixed(2))
        );
        if (loc.status === "full" && loc.currentOccupancyKg < loc.capacityKg) {
          loc.status = "active";
        }
        loc.updatedBy = new Types.ObjectId(context.userId);
        await loc.save(session ? { session } : undefined);
      }
    }

    await WastageRecordModel.create(
      [
        {
          _id: wastageId,
          organizationId: new Types.ObjectId(context.organizationId),
          wastageCode: input.wastageCode,
          harvestBatchId: batch._id,
          warehouseId: batch.warehouseId ?? null,
          storageLocationId: batch.storageLocationId ?? null,
          recordedAt: input.recordedAt ?? new Date(),
          cause: input.cause,
          quantityKg: input.quantityKg,
          estimatedLossValue: lossValue,
          currency: "USD",
          inventoryTransactionId: txnId,
          recordedByName: actorName,
          disposalMethod: input.disposalMethod || null,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    batch.currentQuantityKg = Number(
      Math.max(0, batch.currentQuantityKg - input.quantityKg).toFixed(2)
    );
    batch.wastageQuantityKg = Number(
      (batch.wastageQuantityKg + input.quantityKg).toFixed(2)
    );
    if (batch.currentQuantityKg === 0) {
      batch.status = "depleted";
    }
    batch.updatedBy = new Types.ObjectId(context.userId);
    await batch.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "wastage.create",
      resourceType: "wastage",
      resourceId: String(wastageId),
      metadata: {
        batchCode: batch.batchCode,
        cause: input.cause,
        quantityKg: input.quantityKg,
      },
      session: session ?? undefined,
    });
  });

  const list = await listWastageRecords(context, String(batch._id));
  return list.find((w) => w.id === String(wastageId))!;
}

// ============================================================================
// Harvest & Post-Harvest Dashboard Analytics
// ============================================================================

export async function getHarvestDashboardStats(
  context: TenantContext
): Promise<HarvestDashboardStats> {
  assertPermission(context.permissions, "harvest.view");
  await connectToDatabase();

  const [plans, records, batches, wastage, crops, plots] = await Promise.all([
    HarvestPlanModel.find(withTenantFilter(context.organizationId)).lean(),
    HarvestRecordModel.find(withTenantFilter(context.organizationId)).lean(),
    HarvestBatchModel.find(withTenantFilter(context.organizationId)).lean(),
    WastageRecordModel.find(withTenantFilter(context.organizationId)).lean(),
    CropModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    PlotModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);

  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));

  const cropProdMap = new Map<string, { expectedKg: number; actualKg: number }>();
  const plotProdMap = new Map<string, { netYieldKg: number; lossKg: number }>();

  let totalExpectedYieldKg = 0;
  let totalActualYieldKg = 0;
  let totalHarvestLossKg = 0;
  let totalNetYieldKg = 0;
  let totalLabourCost = 0;

  for (const r of records) {
    totalExpectedYieldKg += r.expectedYieldKg ?? 0;
    totalActualYieldKg += r.actualYieldKg ?? 0;
    totalHarvestLossKg += r.lossQuantityKg ?? 0;
    totalNetYieldKg += r.netYieldKg ?? 0;
    totalLabourCost += r.labourCost ?? 0;

    const cName = cropMap.get(String(r.cropId)) ?? "Crop";
    const cEntry = cropProdMap.get(cName) ?? { expectedKg: 0, actualKg: 0 };
    cEntry.expectedKg += r.expectedYieldKg ?? 0;
    cEntry.actualKg += r.actualYieldKg ?? 0;
    cropProdMap.set(cName, cEntry);

    const pName = plotMap.get(String(r.plotId)) ?? "Plot";
    const pEntry = plotProdMap.get(pName) ?? { netYieldKg: 0, lossKg: 0 };
    pEntry.netYieldKg += r.netYieldKg ?? 0;
    pEntry.lossKg += r.lossQuantityKg ?? 0;
    plotProdMap.set(pName, pEntry);
  }

  const wasteByCauseMap = new Map<string, number>();
  let totalPostHarvestWastageKg = 0;
  let totalWastageValue = 0;
  for (const w of wastage) {
    totalPostHarvestWastageKg += w.quantityKg ?? 0;
    totalWastageValue += w.estimatedLossValue ?? 0;
    wasteByCauseMap.set(
      w.cause,
      (wasteByCauseMap.get(w.cause) ?? 0) + (w.quantityKg ?? 0)
    );
  }

  return {
    totalPlans: plans.length,
    scheduledPlans: plans.filter(
      (p) => p.status === "scheduled" || p.status === "in_progress"
    ).length,
    totalHarvestRecords: records.length,
    totalExpectedYieldKg: Number(totalExpectedYieldKg.toFixed(2)),
    totalActualYieldKg: Number(totalActualYieldKg.toFixed(2)),
    totalHarvestLossKg: Number(totalHarvestLossKg.toFixed(2)),
    totalNetYieldKg: Number(totalNetYieldKg.toFixed(2)),
    totalLabourCost: Number(totalLabourCost.toFixed(2)),
    totalBatches: batches.length,
    inStorageQuantityKg: Number(
      batches
        .filter((b) => b.status === "in_storage" || b.status === "ready_for_dispatch")
        .reduce((s, b) => s + (b.currentQuantityKg ?? 0), 0)
        .toFixed(2)
    ),
    pendingIntakeBatches: batches.filter((b) => b.status === "pending_intake")
      .length,
    quarantinedBatches: batches.filter((b) => b.status === "quarantined").length,
    totalPostHarvestWastageKg: Number(totalPostHarvestWastageKg.toFixed(2)),
    totalWastageValue: Number(totalWastageValue.toFixed(2)),
    productionByCrop: Array.from(cropProdMap.entries()).map(
      ([cropName, v]) => ({
        cropName,
        expectedKg: Number(v.expectedKg.toFixed(2)),
        actualKg: Number(v.actualKg.toFixed(2)),
      })
    ),
    productionByPlot: Array.from(plotProdMap.entries()).map(
      ([plotName, v]) => ({
        plotName,
        netYieldKg: Number(v.netYieldKg.toFixed(2)),
        lossKg: Number(v.lossKg.toFixed(2)),
      })
    ),
    wastageByCause: Array.from(wasteByCauseMap.entries()).map(
      ([cause, quantityKg]) => ({
        cause,
        quantityKg: Number(quantityKg.toFixed(2)),
      })
    ),
  };
}
