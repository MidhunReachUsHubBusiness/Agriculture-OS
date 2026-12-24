import { Types, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { CropModel } from "@/modules/crops/models/crop.model";
import { CropLifecycleTemplateModel } from "@/modules/crops/models/crop-lifecycle-template.model";
import { CropVarietyModel } from "@/modules/crops/models/crop-variety.model";
import {
  requireTenantCrop,
  requireTenantLifecycleTemplate,
  requireTenantVariety,
} from "@/modules/crops/services/crop-guards";
import {
  applyInventoryMovementTx,
  requireTenantInventoryItem,
} from "@/modules/inventory/services/stock-ledger.service";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import {
  requireTenantFarm,
  requireTenantPlot,
  resolveTenantManager,
} from "@/modules/farms/services/farm-guards";
import { toHectares } from "@/modules/farms/utils/area";
import {
  CultivationActivityModel,
  type CultivationActivityDocument,
} from "../models/cultivation-activity.model";
import {
  CultivationCycleModel,
  type CultivationCycleDocument,
} from "../models/cultivation-cycle.model";
import {
  CultivationStageModel,
  type CultivationStageDocument,
} from "../models/cultivation-stage.model";
import type {
  CultivationActivityPayloadInput,
  CultivationCyclePayloadInput,
  CultivationStageCreateInput,
  CultivationStageUpdateInput,
} from "../schemas/cultivation.schema";
import type { PaginatedResult, PaginationParams } from "@/types";

const DAY_MS = 24 * 60 * 60 * 1000;
const OCCUPYING_STATUSES = ["planned", "active", "harvest_ready"] as const;

export interface CultivationStageDTO {
  id: string;
  cultivationCycleId: string;
  order: number;
  stageKey: string;
  name: string;
  description: string | null;
  status: CultivationStageDocument["status"];
  isRequired: boolean;
  plannedStartDate: string | null;
  plannedEndDate: string | null;
  actualStartDate: string | null;
  actualEndDate: string | null;
  checklistItems: { label: string; completed: boolean }[];
  notes: string | null;
}

export interface CultivationActivityDTO {
  id: string;
  cultivationCycleId: string;
  cycleName: string;
  stageId: string | null;
  stageName: string | null;
  farmId: string;
  farmName: string;
  plotId: string;
  plotName: string;
  cropId: string;
  cropName: string;
  activityType: CultivationActivityDocument["activityType"];
  title: string;
  performedAt: string;
  performedByName: string;
  details: CultivationActivityDocument["details"];
  inventoryConsumption: {
    itemId: string;
    itemName: string;
    warehouseId: string;
    batchId: string | null;
    quantity: number;
    unit: string;
    totalCost: number;
    transactionId: string;
  } | null;
  notes: string | null;
  createdAt: string;
}

export interface CultivationCycleDTO {
  id: string;
  organizationId: string;
  farmId: string;
  farmName: string;
  plotId: string;
  plotName: string;
  cropId: string;
  cropName: string;
  cropCategory: string;
  varietyId: string | null;
  varietyName: string | null;
  lifecycleTemplateId: string | null;
  name: string;
  code: string;
  seasonLabel: string | null;
  startDate: string;
  expectedHarvestDate: string;
  actualHarvestDate: string | null;
  cultivatedArea: CultivationCycleDocument["cultivatedArea"];
  cultivatedAreaHectares: number;
  expectedYield: CultivationCycleDocument["expectedYield"];
  actualYield: { quantity: number | null; unit: string };
  managerMembershipId: string | null;
  managerName: string | null;
  status: CultivationCycleDocument["status"];
  stageProgress: {
    total: number;
    completed: number;
    activeStageName: string | null;
  };
  notes: string | null;
  createdAt: string;
}

export interface CultivationDashboardStats {
  totalCrops: number;
  activeCrops: number;
  totalVarieties: number;
  totalTemplates: number;
  totalCycles: number;
  activeCycles: number;
  plannedCycles: number;
  completedCycles: number;
  totalCultivatedHectares: number;
  totalActivities: number;
  cyclesByStatus: { status: string; count: number; hectares: number }[];
  areaByCrop: { cropName: string; hectares: number; cycles: number }[];
  areaByCategory: { category: string; hectares: number; crops: number }[];
  activitiesByType: { activityType: string; count: number }[];
}

function serializeStage(doc: CultivationStageDocument): CultivationStageDTO {
  return {
    id: String(doc._id),
    cultivationCycleId: String(doc.cultivationCycleId),
    order: doc.order,
    stageKey: doc.stageKey,
    name: doc.name,
    description: doc.description ?? null,
    status: doc.status,
    isRequired: doc.isRequired,
    plannedStartDate: doc.plannedStartDate
      ? doc.plannedStartDate.toISOString()
      : null,
    plannedEndDate: doc.plannedEndDate ? doc.plannedEndDate.toISOString() : null,
    actualStartDate: doc.actualStartDate
      ? doc.actualStartDate.toISOString()
      : null,
    actualEndDate: doc.actualEndDate ? doc.actualEndDate.toISOString() : null,
    checklistItems: doc.checklistItems ?? [],
    notes: doc.notes ?? null,
  };
}

async function requireTenantCycle(
  organizationId: string,
  cycleId: string
): Promise<HydratedDocument<CultivationCycleDocument>> {
  const cycle = await CultivationCycleModel.findOne({
    _id: new Types.ObjectId(cycleId),
    deletedAt: null,
  });
  if (!cycle) {
    throw new NotFoundError("Cultivation cycle not found");
  }
  assertRecordBelongsToTenant(cycle.organizationId, organizationId);
  return cycle;
}

async function assertPlotAreaFitsCultivation(
  organizationId: string,
  plotId: Types.ObjectId,
  plotAreaHectares: number,
  nextCycleHectares: number,
  nextStatus: CultivationCycleDocument["status"],
  excludeCycleId?: Types.ObjectId
): Promise<void> {
  if (!OCCUPYING_STATUSES.includes(nextStatus as (typeof OCCUPYING_STATUSES)[number])) {
    return;
  }

  const match: Record<string, unknown> = {
    organizationId: new Types.ObjectId(organizationId),
    plotId,
    status: { $in: [...OCCUPYING_STATUSES] },
    deletedAt: null,
  };
  if (excludeCycleId) {
    match._id = { $ne: excludeCycleId };
  }

  const agg = await CultivationCycleModel.aggregate<{ allocated: number }>([
    { $match: match },
    { $group: { _id: null, allocated: { $sum: "$cultivatedAreaHectares" } } },
  ]);

  const existingAllocated = agg[0]?.allocated ?? 0;
  if (existingAllocated + nextCycleHectares > plotAreaHectares + 1e-6) {
    const remaining = Math.max(0, plotAreaHectares - existingAllocated);
    throw new ConflictError(
      `Cultivated area (${nextCycleHectares.toFixed(2)} ha) exceeds available plot area (${remaining.toFixed(2)} ha remaining of ${plotAreaHectares.toFixed(2)} ha)`
    );
  }
}

async function syncPlotCultivationStatus(
  organizationId: string,
  plotId: Types.ObjectId,
  actorUserId: string
): Promise<void> {
  const activeCount = await CultivationCycleModel.countDocuments(
    withTenantFilter(organizationId, {
      plotId,
      status: { $in: ["active" as const, "harvest_ready" as const] },
    })
  );

  const plot = await PlotModel.findOne({
    _id: plotId,
    organizationId: new Types.ObjectId(organizationId),
    deletedAt: null,
  });
  if (!plot) return;

  if (activeCount > 0 && plot.status !== "cultivated") {
    plot.status = "cultivated";
    plot.updatedBy = new Types.ObjectId(actorUserId);
    await plot.save();
  } else if (activeCount === 0 && plot.status === "cultivated") {
    plot.status = "available";
    plot.updatedBy = new Types.ObjectId(actorUserId);
    await plot.save();
  }
}

async function hydrateCycles(
  organizationId: string,
  cycles: CultivationCycleDocument[]
): Promise<CultivationCycleDTO[]> {
  if (cycles.length === 0) return [];
  const orgObjectId = new Types.ObjectId(organizationId);

  const farmIds = Array.from(new Set(cycles.map((c) => c.farmId)));
  const plotIds = Array.from(new Set(cycles.map((c) => c.plotId)));
  const cropIds = Array.from(new Set(cycles.map((c) => c.cropId)));
  const varietyIds = cycles
    .map((c) => c.varietyId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const managerIds = cycles
    .map((c) => c.managerUserId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const cycleIds = cycles.map((c) => c._id);

  const [farms, plots, crops, varieties, users, stages] = await Promise.all([
    FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    PlotModel.find({ _id: { $in: plotIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    CropModel.find({ _id: { $in: cropIds }, organizationId: orgObjectId })
      .select("name category")
      .lean(),
    varietyIds.length > 0
      ? CropVarietyModel.find({
          _id: { $in: varietyIds },
          organizationId: orgObjectId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
    managerIds.length > 0
      ? UserModel.find({ _id: { $in: managerIds } })
          .select("name")
          .lean()
      : Promise.resolve([]),
    CultivationStageModel.find({
      organizationId: orgObjectId,
      cultivationCycleId: { $in: cycleIds },
      deletedAt: null,
    })
      .sort({ order: 1 })
      .lean(),
  ]);

  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cropMap = new Map(
    crops.map((c) => [String(c._id), { name: c.name, category: c.category }])
  );
  const varMap = new Map(varieties.map((v) => [String(v._id), v.name]));
  const userMap = new Map(users.map((u) => [String(u._id), u.name]));

  const stagesByCycle = new Map<string, CultivationStageDocument[]>();
  for (const s of stages) {
    const key = String(s.cultivationCycleId);
    const list = stagesByCycle.get(key) ?? [];
    list.push(s as CultivationStageDocument);
    stagesByCycle.set(key, list);
  }

  return cycles.map((c) => {
    const cropInfo = cropMap.get(String(c.cropId)) ?? {
      name: "Crop",
      category: "other",
    };
    const cycleStages = stagesByCycle.get(String(c._id)) ?? [];
    const completed = cycleStages.filter(
      (s) => s.status === "completed" || s.status === "skipped"
    ).length;
    const activeStage =
      cycleStages.find((s) => s.status === "in_progress") ??
      cycleStages.find((s) => s.status === "pending") ??
      null;

    return {
      id: String(c._id),
      organizationId: String(c.organizationId),
      farmId: String(c.farmId),
      farmName: farmMap.get(String(c.farmId)) ?? "Farm",
      plotId: String(c.plotId),
      plotName: plotMap.get(String(c.plotId)) ?? "Plot",
      cropId: String(c.cropId),
      cropName: cropInfo.name,
      cropCategory: cropInfo.category,
      varietyId: c.varietyId ? String(c.varietyId) : null,
      varietyName: c.varietyId ? varMap.get(String(c.varietyId)) ?? null : null,
      lifecycleTemplateId: c.lifecycleTemplateId
        ? String(c.lifecycleTemplateId)
        : null,
      name: c.name,
      code: c.code,
      seasonLabel: c.seasonLabel ?? null,
      startDate: c.startDate.toISOString(),
      expectedHarvestDate: c.expectedHarvestDate.toISOString(),
      actualHarvestDate: c.actualHarvestDate
        ? c.actualHarvestDate.toISOString()
        : null,
      cultivatedArea: c.cultivatedArea,
      cultivatedAreaHectares: Number(c.cultivatedAreaHectares.toFixed(2)),
      expectedYield: c.expectedYield,
      actualYield: {
        quantity: c.actualYield?.quantity ?? null,
        unit: c.actualYield?.unit ?? c.expectedYield.unit,
      },
      managerMembershipId: c.managerMembershipId
        ? String(c.managerMembershipId)
        : null,
      managerName: c.managerUserId
        ? userMap.get(String(c.managerUserId)) ?? null
        : null,
      status: c.status,
      stageProgress: {
        total: cycleStages.length,
        completed,
        activeStageName: activeStage ? activeStage.name : null,
      },
      notes: c.notes ?? null,
      createdAt: c.createdAt.toISOString(),
    };
  });
}

export async function listCultivationCycles(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    farmId?: string;
    plotId?: string;
    cropId?: string;
    status?: string;
  } = {}
): Promise<PaginatedResult<CultivationCycleDTO>> {
  assertPermission(context.permissions, "cultivation.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "startDate",
    "createdAt",
    "name",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.plotId) filter.plotId = new Types.ObjectId(params.plotId);
  if (params.cropId) filter.cropId = new Types.ObjectId(params.cropId);
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
      { seasonLabel: { $regex: escaped, $options: "i" } },
    ];
  }

  const [cycles, totalItems] = await Promise.all([
    CultivationCycleModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    CultivationCycleModel.countDocuments(filter),
  ]);

  const hydrated = await hydrateCycles(
    context.organizationId,
    cycles as CultivationCycleDocument[]
  );

  return {
    items: hydrated,
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getCultivationCycleById(
  context: TenantContext,
  cycleId: string
): Promise<CultivationCycleDTO> {
  assertPermission(context.permissions, "cultivation.view");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  const [dto] = await hydrateCycles(context.organizationId, [cycle]);
  return dto;
}

export async function createCultivationCycle(
  context: TenantContext,
  input: CultivationCyclePayloadInput
): Promise<CultivationCycleDTO> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const farm = await requireTenantFarm(context.organizationId, input.farmId);
  const plot = await requireTenantPlot(
    context.organizationId,
    input.plotId,
    String(farm._id)
  );
  const crop = await requireTenantCrop(context.organizationId, input.cropId);
  const variety = input.varietyId
    ? await requireTenantVariety(
        context.organizationId,
        input.varietyId,
        String(crop._id)
      )
    : null;

  let template = input.lifecycleTemplateId
    ? await requireTenantLifecycleTemplate(
        context.organizationId,
        input.lifecycleTemplateId,
        String(crop._id)
      )
    : null;

  if (!template && !input.customStages?.length && crop.defaultLifecycleTemplateId) {
    template = await CropLifecycleTemplateModel.findOne({
      _id: crop.defaultLifecycleTemplateId,
      organizationId: new Types.ObjectId(context.organizationId),
      deletedAt: null,
    });
  }

  const existingCode = await CultivationCycleModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (existingCode) {
    throw new ConflictError(`Cultivation code "${input.code}" already exists`);
  }

  const cultivatedAreaHectares = toHectares(
    input.cultivatedArea.value,
    input.cultivatedArea.unit
  );

  await assertPlotAreaFitsCultivation(
    context.organizationId,
    plot._id,
    plot.areaHectares,
    cultivatedAreaHectares,
    input.status
  );

  const manager = await resolveTenantManager(
    context.organizationId,
    input.managerMembershipId
  );

  const stageBlueprints = input.customStages?.length
    ? [...input.customStages].sort((a, b) => a.order - b.order)
    : template
      ? [...template.stages].sort((a, b) => a.order - b.order)
      : [
          {
            order: 1,
            stageKey: "land_preparation",
            name: "Land preparation",
            description: "Initial tillage and field readiness",
            estimatedDurationDays: 7,
            offsetStartDay: 0,
            isRequired: true,
            checklistItems: [],
          },
          {
            order: 2,
            stageKey: "sowing",
            name: "Sowing",
            description: "Seed or seedling placement",
            estimatedDurationDays: 5,
            offsetStartDay: 7,
            isRequired: true,
            checklistItems: [],
          },
          {
            order: 3,
            stageKey: "growing",
            name: "Growing",
            description: "Vegetative growth and crop care",
            estimatedDurationDays: 60,
            offsetStartDay: 12,
            isRequired: true,
            checklistItems: [],
          },
          {
            order: 4,
            stageKey: "harvest_readiness",
            name: "Harvest readiness",
            description: "Maturity inspection before harvest",
            estimatedDurationDays: 7,
            offsetStartDay: 72,
            isRequired: true,
            checklistItems: [],
          },
        ];

  const createdCycle = await withTransaction(async (session) => {
    const [cycleDoc] = await CultivationCycleModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          farmId: farm._id,
          plotId: plot._id,
          cropId: crop._id,
          varietyId: variety ? variety._id : null,
          lifecycleTemplateId: template ? template._id : null,
          name: input.name.trim(),
          code: input.code,
          seasonLabel: input.seasonLabel || null,
          startDate: input.startDate,
          expectedHarvestDate: input.expectedHarvestDate,
          cultivatedArea: input.cultivatedArea,
          cultivatedAreaHectares,
          expectedYield: input.expectedYield,
          actualYield: {
            quantity: input.actualYield?.quantity ?? null,
            unit: input.actualYield?.unit ?? input.expectedYield.unit,
          },
          managerMembershipId: manager.managerMembershipId,
          managerUserId: manager.managerUserId,
          status: input.status,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    const startMs = input.startDate.getTime();
    const stagePayloads = stageBlueprints.map((bp, index) => {
      const plannedStart = new Date(startMs + bp.offsetStartDay * DAY_MS);
      const plannedEnd = new Date(
        plannedStart.getTime() + bp.estimatedDurationDays * DAY_MS
      );

      const isActiveCycle = input.status === "active";
      return {
        organizationId: new Types.ObjectId(context.organizationId),
        cultivationCycleId: cycleDoc._id,
        order: index + 1,
        stageKey: bp.stageKey,
        name: bp.name,
        description: bp.description || null,
        status: (isActiveCycle && index === 0
          ? "in_progress"
          : "pending") as CultivationStageDocument["status"],
        isRequired: bp.isRequired,
        plannedStartDate: plannedStart,
        plannedEndDate: plannedEnd,
        actualStartDate: isActiveCycle && index === 0 ? new Date() : null,
        checklistItems: (bp.checklistItems ?? []).map((label) => ({
          label,
          completed: false,
        })),
        createdBy: new Types.ObjectId(context.userId),
        updatedBy: new Types.ObjectId(context.userId),
      };
    });

    await CultivationStageModel.create(
      stagePayloads,
      session ? { session, ordered: true } : undefined
    );

    return cycleDoc;
  });

  await syncPlotCultivationStatus(
    context.organizationId,
    plot._id,
    context.userId
  );

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "cultivation_cycle.create",
    resourceType: "organization",
    resourceId: String(createdCycle._id),
    metadata: {
      name: createdCycle.name,
      cropId: String(crop._id),
      plotId: String(plot._id),
    },
  });

  return getCultivationCycleById(context, String(createdCycle._id));
}

export async function updateCultivationCycle(
  context: TenantContext,
  cycleId: string,
  input: CultivationCyclePayloadInput
): Promise<CultivationCycleDTO> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  const previousPlotId = cycle.plotId;
  const previousStatus = cycle.status;

  const farm = await requireTenantFarm(context.organizationId, input.farmId);
  const plot = await requireTenantPlot(
    context.organizationId,
    input.plotId,
    String(farm._id)
  );
  const crop = await requireTenantCrop(context.organizationId, input.cropId);
  const variety = input.varietyId
    ? await requireTenantVariety(
        context.organizationId,
        input.varietyId,
        String(crop._id)
      )
    : null;

  if (input.code !== cycle.code) {
    const duplicate = await CultivationCycleModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: cycle._id },
        code: input.code,
      })
    ).lean();
    if (duplicate) {
      throw new ConflictError(`Cultivation code "${input.code}" already exists`);
    }
  }

  const nextAreaHectares = toHectares(
    input.cultivatedArea.value,
    input.cultivatedArea.unit
  );

  await assertPlotAreaFitsCultivation(
    context.organizationId,
    plot._id,
    plot.areaHectares,
    nextAreaHectares,
    input.status,
    cycle._id
  );

  const manager = await resolveTenantManager(
    context.organizationId,
    input.managerMembershipId
  );

  cycle.farmId = farm._id;
  cycle.plotId = plot._id;
  cycle.cropId = crop._id;
  cycle.varietyId = variety ? variety._id : null;
  cycle.name = input.name.trim();
  cycle.code = input.code;
  cycle.seasonLabel = input.seasonLabel || null;
  cycle.startDate = input.startDate;
  cycle.expectedHarvestDate = input.expectedHarvestDate;
  cycle.cultivatedArea = input.cultivatedArea;
  cycle.cultivatedAreaHectares = nextAreaHectares;
  cycle.expectedYield = input.expectedYield;
  if (input.actualYield) {
    cycle.actualYield = {
      quantity: input.actualYield.quantity ?? null,
      unit: input.actualYield.unit,
    };
  }
  cycle.managerMembershipId = manager.managerMembershipId;
  cycle.managerUserId = manager.managerUserId;
  cycle.status = input.status;
  if (
    (input.status === "harvested" || input.status === "completed") &&
    !cycle.actualHarvestDate
  ) {
    cycle.actualHarvestDate = new Date();
  }
  cycle.notes = input.notes || null;
  cycle.updatedBy = new Types.ObjectId(context.userId);
  await cycle.save();

  await syncPlotCultivationStatus(context.organizationId, plot._id, context.userId);
  if (String(previousPlotId) !== String(plot._id)) {
    await syncPlotCultivationStatus(
      context.organizationId,
      previousPlotId,
      context.userId
    );
  }

  if (
    previousStatus !== "completed" &&
    previousStatus !== "harvested" &&
    (input.status === "completed" || input.status === "harvested")
  ) {
    await PlotModel.updateOne(
      { _id: plot._id, organizationId: new Types.ObjectId(context.organizationId) },
      {
        $push: {
          utilizationHistory: {
            periodLabel: cycle.seasonLabel || cycle.code,
            usageType: "cultivation",
            cropOrActivity: `${crop.name}${variety ? ` (${variety.name})` : ""}`,
            startedAt: cycle.startDate,
            endedAt: new Date(),
            yieldSummary:
              cycle.actualYield?.quantity != null
                ? `${cycle.actualYield.quantity} ${cycle.actualYield.unit}`
                : `Target: ${cycle.expectedYield.quantity} ${cycle.expectedYield.unit}`,
            recordedBy: new Types.ObjectId(context.userId),
            recordedAt: new Date(),
          },
        },
      }
    );
  }

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "cultivation_cycle.update",
    resourceType: "organization",
    resourceId: String(cycle._id),
    metadata: { status: cycle.status },
  });

  return getCultivationCycleById(context, String(cycle._id));
}

export async function deleteCultivationCycle(
  context: TenantContext,
  cycleId: string
): Promise<void> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  if (cycle.status === "active" || cycle.status === "harvested") {
    throw new ConflictError(
      `Cannot delete cycle "${cycle.name}" while status is "${cycle.status}". Cancel or complete it first.`
    );
  }

  const activityCount = await CultivationActivityModel.countDocuments(
    withTenantFilter(context.organizationId, { cultivationCycleId: cycle._id })
  );
  if (activityCount > 0) {
    throw new ConflictError(
      `Cannot delete cycle "${cycle.name}" because ${activityCount} activity log(s) exist.`
    );
  }

  await withTransaction(async (session) => {
    const now = new Date();
    cycle.deletedAt = now;
    cycle.status = "cancelled";
    cycle.updatedBy = new Types.ObjectId(context.userId);
    await cycle.save(session ? { session } : undefined);

    await CultivationStageModel.updateMany(
      withTenantFilter(context.organizationId, { cultivationCycleId: cycle._id }),
      { $set: { deletedAt: now, updatedBy: new Types.ObjectId(context.userId) } },
      session ? { session } : undefined
    );
  });

  await syncPlotCultivationStatus(
    context.organizationId,
    cycle.plotId,
    context.userId
  );

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "cultivation_cycle.delete",
    resourceType: "organization",
    resourceId: String(cycle._id),
  });
}

// ============================================================================
// Cultivation Stages (Configurable Lifecycle Timeline)
// ============================================================================

export async function listCultivationStages(
  context: TenantContext,
  cycleId: string
): Promise<CultivationStageDTO[]> {
  assertPermission(context.permissions, "cultivation.view");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  const stages = await CultivationStageModel.find(
    withTenantFilter(context.organizationId, { cultivationCycleId: cycle._id })
  )
    .sort({ order: 1 })
    .lean();

  return stages.map((s) => serializeStage(s as CultivationStageDocument));
}

export async function createCultivationStage(
  context: TenantContext,
  cycleId: string,
  input: CultivationStageCreateInput
): Promise<CultivationStageDTO> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);

  const count = await CultivationStageModel.countDocuments(
    withTenantFilter(context.organizationId, { cultivationCycleId: cycle._id })
  );

  const created = await CultivationStageModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    cultivationCycleId: cycle._id,
    order: input.order ?? count + 1,
    stageKey: input.stageKey,
    name: input.name.trim(),
    description: input.description || null,
    status: "pending",
    isRequired: input.isRequired,
    plannedStartDate: input.plannedStartDate ?? null,
    plannedEndDate: input.plannedEndDate ?? null,
    checklistItems: input.checklistItems,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  return serializeStage(created);
}

export async function updateCultivationStage(
  context: TenantContext,
  cycleId: string,
  stageId: string,
  input: CultivationStageUpdateInput
): Promise<CultivationStageDTO> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  const stage = await CultivationStageModel.findOne({
    _id: new Types.ObjectId(stageId),
    cultivationCycleId: cycle._id,
    deletedAt: null,
  });

  if (!stage) {
    throw new NotFoundError("Cultivation stage not found");
  }
  assertRecordBelongsToTenant(stage.organizationId, context.organizationId);

  if (input.name !== undefined) stage.name = input.name.trim();
  if (input.description !== undefined)
    stage.description = input.description || null;
  if (input.order !== undefined) stage.order = input.order;
  if (input.plannedStartDate !== undefined)
    stage.plannedStartDate = input.plannedStartDate;
  if (input.plannedEndDate !== undefined)
    stage.plannedEndDate = input.plannedEndDate;
  if (input.actualStartDate !== undefined)
    stage.actualStartDate = input.actualStartDate;
  if (input.actualEndDate !== undefined)
    stage.actualEndDate = input.actualEndDate;
  if (input.checklistItems !== undefined)
    stage.checklistItems = input.checklistItems;
  if (input.notes !== undefined) stage.notes = input.notes || null;

  if (input.status !== undefined) {
    if (input.status === "skipped" && stage.isRequired) {
      throw new ConflictError(
        `Stage "${stage.name}" is marked as required and cannot be skipped`
      );
    }
    stage.status = input.status;
    if (input.status === "in_progress" && !stage.actualStartDate) {
      stage.actualStartDate = new Date();
    }
    if (input.status === "completed") {
      if (!stage.actualStartDate) stage.actualStartDate = new Date();
      if (!stage.actualEndDate) stage.actualEndDate = new Date();
    }
  }

  stage.updatedBy = new Types.ObjectId(context.userId);
  await stage.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "cultivation_stage.update",
    resourceType: "organization",
    resourceId: String(stage._id),
    metadata: { cycleId: String(cycle._id), status: stage.status },
  });

  return serializeStage(stage);
}

export async function deleteCultivationStage(
  context: TenantContext,
  cycleId: string,
  stageId: string
): Promise<void> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  const stage = await CultivationStageModel.findOne({
    _id: new Types.ObjectId(stageId),
    cultivationCycleId: cycle._id,
    deletedAt: null,
  });
  if (!stage) {
    throw new NotFoundError("Cultivation stage not found");
  }
  assertRecordBelongsToTenant(stage.organizationId, context.organizationId);

  const activityCount = await CultivationActivityModel.countDocuments(
    withTenantFilter(context.organizationId, { stageId: stage._id })
  );
  if (activityCount > 0) {
    throw new ConflictError(
      "Cannot remove a stage that already has cultivation activities logged against it"
    );
  }

  stage.deletedAt = new Date();
  stage.updatedBy = new Types.ObjectId(context.userId);
  await stage.save();
}

// ============================================================================
// Cultivation Activities
// ============================================================================

async function hydrateActivities(
  organizationId: string,
  docs: CultivationActivityDocument[]
): Promise<CultivationActivityDTO[]> {
  if (docs.length === 0) return [];
  const orgObjectId = new Types.ObjectId(organizationId);

  const cycleIds = Array.from(new Set(docs.map((d) => d.cultivationCycleId)));
  const stageIds = docs
    .map((d) => d.stageId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const farmIds = Array.from(new Set(docs.map((d) => d.farmId)));
  const plotIds = Array.from(new Set(docs.map((d) => d.plotId)));
  const cropIds = Array.from(new Set(docs.map((d) => d.cropId)));

  const [cycles, stages, farms, plots, crops] = await Promise.all([
    CultivationCycleModel.find({ _id: { $in: cycleIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    stageIds.length > 0
      ? CultivationStageModel.find({ _id: { $in: stageIds }, organizationId: orgObjectId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    PlotModel.find({ _id: { $in: plotIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    CropModel.find({ _id: { $in: cropIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
  ]);

  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));
  const stageMap = new Map(stages.map((s) => [String(s._id), s.name]));
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));

  return docs.map((d) => ({
    id: String(d._id),
    cultivationCycleId: String(d.cultivationCycleId),
    cycleName: cycleMap.get(String(d.cultivationCycleId)) ?? "Cycle",
    stageId: d.stageId ? String(d.stageId) : null,
    stageName: d.stageId ? stageMap.get(String(d.stageId)) ?? null : null,
    farmId: String(d.farmId),
    farmName: farmMap.get(String(d.farmId)) ?? "Farm",
    plotId: String(d.plotId),
    plotName: plotMap.get(String(d.plotId)) ?? "Plot",
    cropId: String(d.cropId),
    cropName: cropMap.get(String(d.cropId)) ?? "Crop",
    activityType: d.activityType,
    title: d.title,
    performedAt: d.performedAt.toISOString(),
    performedByName: d.performedByName,
    details: d.details ?? {},
    inventoryConsumption: d.inventoryConsumption
      ? {
          itemId: String(d.inventoryConsumption.itemId),
          itemName: d.inventoryConsumption.itemName,
          warehouseId: String(d.inventoryConsumption.warehouseId),
          batchId: d.inventoryConsumption.batchId
            ? String(d.inventoryConsumption.batchId)
            : null,
          quantity: d.inventoryConsumption.quantity,
          unit: d.inventoryConsumption.unit,
          totalCost: d.inventoryConsumption.totalCost,
          transactionId: String(d.inventoryConsumption.transactionId),
        }
      : null,
    notes: d.notes ?? null,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function listCultivationActivities(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    cultivationCycleId?: string;
    farmId?: string;
    cropId?: string;
    activityType?: string;
  } = {}
): Promise<PaginatedResult<CultivationActivityDTO>> {
  assertPermission(context.permissions, "cultivation.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "performedAt",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.cropId) filter.cropId = new Types.ObjectId(params.cropId);
  if (params.activityType) filter.activityType = params.activityType;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { performedByName: { $regex: escaped, $options: "i" } },
      { "details.productName": { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    CultivationActivityModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    CultivationActivityModel.countDocuments(filter),
  ]);

  const hydrated = await hydrateActivities(
    context.organizationId,
    docs as CultivationActivityDocument[]
  );

  return {
    items: hydrated,
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createCultivationActivity(
  context: TenantContext,
  cycleId: string,
  input: CultivationActivityPayloadInput
): Promise<CultivationActivityDTO> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  let validStageId: Types.ObjectId | null = null;
  if (input.stageId) {
    const stage = await CultivationStageModel.findOne({
      _id: new Types.ObjectId(input.stageId),
      cultivationCycleId: cycle._id,
      organizationId: new Types.ObjectId(context.organizationId),
      deletedAt: null,
    }).lean();
    if (!stage) {
      throw new NotFoundError("Selected stage does not belong to this cycle");
    }
    validStageId = stage._id;
  }

  const actor = await UserModel.findById(context.userId).select("name").lean();
  const actorName = actor?.name ?? "Operator";
  const activityId = new Types.ObjectId();

  const created = await withTransaction(async (session) => {
    let consumptionRecord: CultivationActivityDocument["inventoryConsumption"] =
      null;

    if (input.inventoryConsumption) {
      const invItem = await requireTenantInventoryItem(
        context.organizationId,
        input.inventoryConsumption.itemId
      );
      const moveRes = await applyInventoryMovementTx({
        context,
        transactionType: "cultivation_consumption",
        itemId: String(invItem._id),
        warehouseId: input.inventoryConsumption.warehouseId,
        batchId: input.inventoryConsumption.batchId ?? null,
        quantity: input.inventoryConsumption.quantity,
        referenceType: "cultivation_activity",
        referenceId: String(activityId),
        referenceCode: cycle.code,
        cultivationCycleId: String(cycle._id),
        cultivationActivityId: String(activityId),
        farmId: String(cycle.farmId),
        plotId: String(cycle.plotId),
        reason: `Cultivation ${input.activityType}: ${input.title.trim()}`,
        notes: input.notes,
        performedAt: input.performedAt,
        actorName,
        session,
      });

      consumptionRecord = {
        itemId: invItem._id,
        itemName: invItem.name,
        warehouseId: new Types.ObjectId(input.inventoryConsumption.warehouseId),
        batchId: moveRes.batchesAffected[0]?._id ?? null,
        quantity: input.inventoryConsumption.quantity,
        unit: invItem.unit,
        totalCost: moveRes.totalValueMoved,
        transactionId: moveRes.transactions[0]._id,
      };
    }

    const [createdDoc] = await CultivationActivityModel.create(
      [
        {
          _id: activityId,
          organizationId: new Types.ObjectId(context.organizationId),
          cultivationCycleId: cycle._id,
          stageId: validStageId,
          farmId: cycle.farmId,
          plotId: cycle.plotId,
          cropId: cycle.cropId,
          activityType: input.activityType,
          title: input.title.trim(),
          performedAt: input.performedAt,
          performedByUserId: new Types.ObjectId(context.userId),
          performedByName: actorName,
          details: input.details ?? {},
          inventoryConsumption: consumptionRecord,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "cultivation_activity.create",
      resourceType: "organization",
      resourceId: String(createdDoc._id),
      metadata: {
        cycleId: String(cycle._id),
        activityType: createdDoc.activityType,
        title: createdDoc.title,
        consumedItemId: consumptionRecord
          ? String(consumptionRecord.itemId)
          : null,
        consumedQuantity: consumptionRecord?.quantity ?? null,
      },
      session: session ?? undefined,
    });

    return createdDoc;
  });

  const [dto] = await hydrateActivities(context.organizationId, [created]);
  return dto;
}

export async function deleteCultivationActivity(
  context: TenantContext,
  cycleId: string,
  activityId: string
): Promise<void> {
  assertPermission(context.permissions, "cultivation.manage");
  await connectToDatabase();

  const cycle = await requireTenantCycle(context.organizationId, cycleId);
  const activity = await CultivationActivityModel.findOne({
    _id: new Types.ObjectId(activityId),
    cultivationCycleId: cycle._id,
    deletedAt: null,
  });

  if (!activity) {
    throw new NotFoundError("Cultivation activity not found");
  }
  assertRecordBelongsToTenant(activity.organizationId, context.organizationId);

  if (activity.inventoryConsumption?.transactionId) {
    throw new ConflictError(
      "Cannot delete a cultivation activity linked to an inventory stock deduction; record a compensating inventory adjustment instead."
    );
  }

  activity.deletedAt = new Date();
  activity.updatedBy = new Types.ObjectId(context.userId);
  await activity.save();
}

export async function getCultivationDashboardStats(
  context: TenantContext
): Promise<CultivationDashboardStats> {
  assertPermission(context.permissions, "cultivation.view");
  await connectToDatabase();

  const [crops, varietyCount, templateCount, cycles, activities] =
    await Promise.all([
      CropModel.find(withTenantFilter(context.organizationId)).lean(),
      CropVarietyModel.countDocuments(withTenantFilter(context.organizationId)),
      CropLifecycleTemplateModel.countDocuments(
        withTenantFilter(context.organizationId)
      ),
      CultivationCycleModel.find(withTenantFilter(context.organizationId)).lean(),
      CultivationActivityModel.find(withTenantFilter(context.organizationId))
        .select("activityType")
        .lean(),
    ]);

  const cropLookup = new Map(
    crops.map((c) => [String(c._id), { name: c.name, category: c.category }])
  );

  const statusMap = new Map<string, { count: number; hectares: number }>();
  const cropAreaMap = new Map<string, { hectares: number; cycles: number }>();
  const catAreaMap = new Map<string, { hectares: number; cropIds: Set<string> }>();

  let totalCultivatedHectares = 0;

  for (const cycle of cycles) {
    totalCultivatedHectares += cycle.cultivatedAreaHectares;

    const sEntry = statusMap.get(cycle.status) ?? { count: 0, hectares: 0 };
    sEntry.count += 1;
    sEntry.hectares += cycle.cultivatedAreaHectares;
    statusMap.set(cycle.status, sEntry);

    const cropInfo = cropLookup.get(String(cycle.cropId)) ?? {
      name: "Unknown",
      category: "other",
    };

    const cEntry = cropAreaMap.get(cropInfo.name) ?? { hectares: 0, cycles: 0 };
    cEntry.hectares += cycle.cultivatedAreaHectares;
    cEntry.cycles += 1;
    cropAreaMap.set(cropInfo.name, cEntry);

    const catEntry = catAreaMap.get(cropInfo.category) ?? {
      hectares: 0,
      cropIds: new Set<string>(),
    };
    catEntry.hectares += cycle.cultivatedAreaHectares;
    catEntry.cropIds.add(String(cycle.cropId));
    catAreaMap.set(cropInfo.category, catEntry);
  }

  const activityMap = new Map<string, number>();
  for (const act of activities) {
    activityMap.set(
      act.activityType,
      (activityMap.get(act.activityType) ?? 0) + 1
    );
  }

  return {
    totalCrops: crops.length,
    activeCrops: crops.filter((c) => c.status === "active").length,
    totalVarieties: varietyCount,
    totalTemplates: templateCount,
    totalCycles: cycles.length,
    activeCycles: cycles.filter(
      (c) => c.status === "active" || c.status === "harvest_ready"
    ).length,
    plannedCycles: cycles.filter((c) => c.status === "planned").length,
    completedCycles: cycles.filter(
      (c) => c.status === "completed" || c.status === "harvested"
    ).length,
    totalCultivatedHectares: Number(totalCultivatedHectares.toFixed(2)),
    totalActivities: activities.length,
    cyclesByStatus: Array.from(statusMap.entries()).map(([status, val]) => ({
      status,
      count: val.count,
      hectares: Number(val.hectares.toFixed(2)),
    })),
    areaByCrop: Array.from(cropAreaMap.entries()).map(([cropName, val]) => ({
      cropName,
      hectares: Number(val.hectares.toFixed(2)),
      cycles: val.cycles,
    })),
    areaByCategory: Array.from(catAreaMap.entries()).map(
      ([category, val]) => ({
        category,
        hectares: Number(val.hectares.toFixed(2)),
        crops: val.cropIds.size,
      })
    ),
    activitiesByType: Array.from(activityMap.entries()).map(
      ([activityType, count]) => ({
        activityType,
        count,
      })
    ),
  };
}
