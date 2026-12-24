import { Types } from "mongoose";
import { assertPermission, withTenantFilter, type TenantContext } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ConflictError } from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { FarmModel, type FarmDocument } from "../models/farm.model";
import { LandDocumentModel } from "../models/land-document.model";
import { PlotModel } from "../models/plot.model";
import { SoilRecordModel } from "../models/soil-record.model";
import { WaterSourceModel } from "../models/water-source.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import type { FarmPayloadInput } from "../schemas/farm.schema";
import { toHectares } from "../utils/area";
import { requireTenantFarm, resolveTenantManager } from "./farm-guards";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface FarmDTO {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  farmType: FarmDocument["farmType"];
  status: FarmDocument["status"];
  totalArea: FarmDocument["totalArea"];
  totalAreaHectares: number;
  allocatedPlotHectares: number;
  remainingHectares: number;
  plotCount: number;
  location: FarmDocument["location"];
  managerMembershipId: string | null;
  managerUserId: string | null;
  managerName: string | null;
  managerEmail: string | null;
  ownership: {
    type: FarmDocument["ownership"]["type"];
    ownerEntityName: string | null;
    leaseProvider: string | null;
    leaseReference: string | null;
    leaseStartDate: string | null;
    leaseEndDate: string | null;
    annualLeaseCost: number | null;
    currency: string;
  };
  coverImage: FarmDocument["coverImage"];
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FarmDashboardStats {
  totalFarms: number;
  activeFarms: number;
  totalFarmHectares: number;
  totalPlots: number;
  allocatedPlotHectares: number;
  utilizationPercent: number;
  soilTestsCount: number;
  waterSourcesCount: number;
  operationalWaterSourcesCount: number;
  documentsCount: number;
  plotStatusBreakdown: { status: string; count: number; hectares: number }[];
  soilTypeBreakdown: { soilType: string; count: number; hectares: number }[];
  farmCapacityComparison: {
    farmId: string;
    name: string;
    totalHectares: number;
    allocatedHectares: number;
    plotCount: number;
  }[];
  ownershipBreakdown: { type: string; count: number; hectares: number }[];
  waterStatusBreakdown: { status: string; count: number }[];
}

export interface FarmOptionDTO {
  id: string;
  name: string;
}

function serializeFarm(
  doc: FarmDocument,
  stats: { plotCount: number; allocatedHectares: number } = {
    plotCount: 0,
    allocatedHectares: 0,
  },
  manager: { name: string | null; email: string | null } = {
    name: null,
    email: null,
  }
): FarmDTO {
  const allocated = Number(stats.allocatedHectares.toFixed(2));
  const remaining = Math.max(
    0,
    Number((doc.totalAreaHectares - allocated).toFixed(2))
  );

  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    name: doc.name,
    code: doc.code,
    farmType: doc.farmType,
    status: doc.status,
    totalArea: doc.totalArea,
    totalAreaHectares: Number(doc.totalAreaHectares.toFixed(2)),
    allocatedPlotHectares: allocated,
    remainingHectares: remaining,
    plotCount: stats.plotCount,
    location: {
      addressLine1: doc.location?.addressLine1 ?? null,
      addressLine2: doc.location?.addressLine2 ?? null,
      city: doc.location?.city ?? null,
      state: doc.location?.state ?? null,
      postalCode: doc.location?.postalCode ?? null,
      country: doc.location?.country ?? null,
      climateZone: doc.location?.climateZone ?? null,
      coordinates: {
        latitude: doc.location?.coordinates?.latitude ?? null,
        longitude: doc.location?.coordinates?.longitude ?? null,
      },
    },
    managerMembershipId: doc.managerMembershipId
      ? String(doc.managerMembershipId)
      : null,
    managerUserId: doc.managerUserId ? String(doc.managerUserId) : null,
    managerName: manager.name,
    managerEmail: manager.email,
    ownership: {
      type: doc.ownership?.type ?? "owned",
      ownerEntityName: doc.ownership?.ownerEntityName ?? null,
      leaseProvider: doc.ownership?.leaseProvider ?? null,
      leaseReference: doc.ownership?.leaseReference ?? null,
      leaseStartDate: doc.ownership?.leaseStartDate
        ? doc.ownership.leaseStartDate.toISOString()
        : null,
      leaseEndDate: doc.ownership?.leaseEndDate
        ? doc.ownership.leaseEndDate.toISOString()
        : null,
      annualLeaseCost: doc.ownership?.annualLeaseCost ?? null,
      currency: doc.ownership?.currency ?? "USD",
    },
    coverImage: {
      url: doc.coverImage?.url ?? null,
      key: doc.coverImage?.key ?? null,
      provider: doc.coverImage?.provider ?? null,
    },
    notes: doc.notes ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listFarms(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    status?: string;
    farmType?: string;
  } = {}
): Promise<PaginatedResult<FarmDTO>> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "createdAt",
    "name",
    "code",
    "totalAreaHectares",
  ]);

  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.status) filter.status = params.status;
  if (params.farmType) filter.farmType = params.farmType;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
      { "location.city": { $regex: escaped, $options: "i" } },
      { "location.state": { $regex: escaped, $options: "i" } },
    ];
  }

  const [farms, totalItems] = await Promise.all([
    FarmModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    FarmModel.countDocuments(filter),
  ]);

  if (farms.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const farmIds = farms.map((f) => f._id);
  const managerUserIds = farms
    .map((f) => f.managerUserId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [plotAgg, managers] = await Promise.all([
    PlotModel.aggregate<{
      _id: Types.ObjectId;
      plotCount: number;
      allocatedHectares: number;
    }>([
      {
        $match: {
          organizationId: new Types.ObjectId(context.organizationId),
          farmId: { $in: farmIds },
          deletedAt: null,
        },
      },
      {
        $group: {
          _id: "$farmId",
          plotCount: { $sum: 1 },
          allocatedHectares: { $sum: "$areaHectares" },
        },
      },
    ]),
    managerUserIds.length > 0
      ? UserModel.find({ _id: { $in: managerUserIds } })
          .select("name email")
          .lean()
      : Promise.resolve([]),
  ]);

  const plotStatsMap = new Map(plotAgg.map((p) => [String(p._id), p]));
  const managerMap = new Map(
    managers.map((m) => [String(m._id), { name: m.name, email: m.email }])
  );

  return {
    items: farms.map((farm) =>
      serializeFarm(
        farm as FarmDocument,
        plotStatsMap.get(String(farm._id)),
        farm.managerUserId
          ? managerMap.get(String(farm.managerUserId))
          : undefined
      )
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function listFarmOptions(
  context: TenantContext
): Promise<FarmOptionDTO[]> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const farms = await FarmModel.find(
    withTenantFilter(context.organizationId)
  )
    .select("name")
    .sort({ name: 1 })
    .limit(100)
    .lean();

  return farms.map((farm) => ({ id: String(farm._id), name: farm.name }));
}

export async function getFarmById(
  context: TenantContext,
  farmId: string
): Promise<FarmDTO> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const farm = await requireTenantFarm(context.organizationId, farmId);

  const [plotAgg, manager] = await Promise.all([
    PlotModel.aggregate<{
      _id: Types.ObjectId;
      plotCount: number;
      allocatedHectares: number;
    }>([
      {
        $match: {
          organizationId: new Types.ObjectId(context.organizationId),
          farmId: farm._id,
          deletedAt: null,
        },
      },
      {
        $group: {
          _id: "$farmId",
          plotCount: { $sum: 1 },
          allocatedHectares: { $sum: "$areaHectares" },
        },
      },
    ]),
    farm.managerUserId
      ? UserModel.findById(farm.managerUserId).select("name email").lean()
      : Promise.resolve(null),
  ]);

  return serializeFarm(
    farm,
    plotAgg[0],
    manager ? { name: manager.name, email: manager.email } : undefined
  );
}

export async function createFarm(
  context: TenantContext,
  input: FarmPayloadInput
): Promise<FarmDTO> {
  assertPermission(context.permissions, "farms.create");
  await connectToDatabase();

  const existingCode = await FarmModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (existingCode) {
    throw new ConflictError(`Farm code "${input.code}" already exists in this organization`);
  }

  const manager = await resolveTenantManager(
    context.organizationId,
    input.managerMembershipId
  );

  const totalAreaHectares = toHectares(
    input.totalArea.value,
    input.totalArea.unit
  );

  const created = await FarmModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    code: input.code,
    farmType: input.farmType,
    status: input.status,
    totalArea: input.totalArea,
    totalAreaHectares,
    location: {
      addressLine1: input.location.addressLine1 || null,
      addressLine2: input.location.addressLine2 || null,
      city: input.location.city || null,
      state: input.location.state || null,
      postalCode: input.location.postalCode || null,
      country: input.location.country || null,
      climateZone: input.location.climateZone || null,
      coordinates: {
        latitude: input.location.coordinates?.latitude ?? null,
        longitude: input.location.coordinates?.longitude ?? null,
      },
    },
    managerMembershipId: manager.managerMembershipId,
    managerUserId: manager.managerUserId,
    ownership: {
      type: input.ownership.type,
      ownerEntityName: input.ownership.ownerEntityName || null,
      leaseProvider: input.ownership.leaseProvider || null,
      leaseReference: input.ownership.leaseReference || null,
      leaseStartDate: input.ownership.leaseStartDate ?? null,
      leaseEndDate: input.ownership.leaseEndDate ?? null,
      annualLeaseCost: input.ownership.annualLeaseCost ?? null,
      currency: input.ownership.currency ?? "USD",
    },
    coverImage: {
      url: input.coverImage.url || null,
      key: input.coverImage.key || null,
      provider: input.coverImage.url
        ? input.coverImage.provider ?? "external"
        : null,
    },
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "farm.create",
    resourceType: "organization",
    resourceId: String(created._id),
    metadata: { farmName: created.name, code: created.code },
  });

  return getFarmById(context, String(created._id));
}

export async function updateFarm(
  context: TenantContext,
  farmId: string,
  input: FarmPayloadInput
): Promise<FarmDTO> {
  assertPermission(context.permissions, "farms.update");
  await connectToDatabase();

  const farm = await requireTenantFarm(context.organizationId, farmId);

  if (input.code !== farm.code) {
    const conflict = await FarmModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: farm._id },
        code: input.code,
      })
    ).lean();
    if (conflict) {
      throw new ConflictError(`Farm code "${input.code}" is already in use`);
    }
  }

  const nextTotalHectares = toHectares(
    input.totalArea.value,
    input.totalArea.unit
  );

  // Safeguard: cannot shrink farm area below sum of existing plots
  const plotSum = await PlotModel.aggregate<{ allocatedHectares: number }>([
    {
      $match: {
        organizationId: new Types.ObjectId(context.organizationId),
        farmId: farm._id,
        deletedAt: null,
      },
    },
    { $group: { _id: null, allocatedHectares: { $sum: "$areaHectares" } } },
  ]);
  const allocated = plotSum[0]?.allocatedHectares ?? 0;

  if (nextTotalHectares + 1e-6 < allocated) {
    throw new ConflictError(
      `Farm area (${nextTotalHectares.toFixed(2)} ha) cannot be less than allocated plots (${allocated.toFixed(2)} ha)`
    );
  }

  const manager = await resolveTenantManager(
    context.organizationId,
    input.managerMembershipId
  );

  farm.name = input.name.trim();
  farm.code = input.code;
  farm.farmType = input.farmType;
  farm.status = input.status;
  farm.totalArea = input.totalArea;
  farm.totalAreaHectares = nextTotalHectares;
  farm.location = {
    addressLine1: input.location.addressLine1 || null,
    addressLine2: input.location.addressLine2 || null,
    city: input.location.city || null,
    state: input.location.state || null,
    postalCode: input.location.postalCode || null,
    country: input.location.country || null,
    climateZone: input.location.climateZone || null,
    coordinates: {
      latitude: input.location.coordinates?.latitude ?? null,
      longitude: input.location.coordinates?.longitude ?? null,
    },
  };
  farm.managerMembershipId = manager.managerMembershipId;
  farm.managerUserId = manager.managerUserId;
  farm.ownership = {
    type: input.ownership.type,
    ownerEntityName: input.ownership.ownerEntityName || null,
    leaseProvider: input.ownership.leaseProvider || null,
    leaseReference: input.ownership.leaseReference || null,
    leaseStartDate: input.ownership.leaseStartDate ?? null,
    leaseEndDate: input.ownership.leaseEndDate ?? null,
    annualLeaseCost: input.ownership.annualLeaseCost ?? null,
    currency: input.ownership.currency ?? "USD",
  };
  farm.coverImage = {
    url: input.coverImage.url || null,
    key: input.coverImage.key || null,
    provider: input.coverImage.url
      ? input.coverImage.provider ?? "external"
      : null,
  };
  farm.notes = input.notes || null;
  farm.updatedBy = new Types.ObjectId(context.userId);

  await farm.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "farm.update",
    resourceType: "organization",
    resourceId: String(farm._id),
    metadata: { farmName: farm.name, code: farm.code },
  });

  return getFarmById(context, String(farm._id));
}

export async function deleteFarm(
  context: TenantContext,
  farmId: string
): Promise<void> {
  assertPermission(context.permissions, "farms.delete");
  await connectToDatabase();

  const farm = await requireTenantFarm(context.organizationId, farmId);

  const [plotCount, soilCount, waterCount, docCount, cycleCount] = await Promise.all([
    PlotModel.countDocuments(
      withTenantFilter(context.organizationId, { farmId: farm._id })
    ),
    SoilRecordModel.countDocuments(
      withTenantFilter(context.organizationId, { farmId: farm._id })
    ),
    WaterSourceModel.countDocuments(
      withTenantFilter(context.organizationId, { farmId: farm._id })
    ),
    LandDocumentModel.countDocuments(
      withTenantFilter(context.organizationId, { farmId: farm._id })
    ),
    CultivationCycleModel.countDocuments(
      withTenantFilter(context.organizationId, { farmId: farm._id })
    ),
  ]);

  if (
    plotCount > 0 ||
    soilCount > 0 ||
    waterCount > 0 ||
    docCount > 0 ||
    cycleCount > 0
  ) {
    throw new ConflictError(
      `Cannot delete farm "${farm.name}" while related records exist (${plotCount} plots, ${cycleCount} cultivation cycles, ${soilCount} soil tests, ${waterCount} water sources, ${docCount} documents). Remove child records first.`
    );
  }

  farm.deletedAt = new Date();
  farm.status = "archived";
  farm.updatedBy = new Types.ObjectId(context.userId);
  await farm.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "farm.delete",
    resourceType: "organization",
    resourceId: String(farm._id),
    metadata: { farmName: farm.name, code: farm.code },
  });
}

export async function getFarmDashboardStats(
  context: TenantContext
): Promise<FarmDashboardStats> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const orgObjectId = new Types.ObjectId(context.organizationId);

  const [farms, plots, soilTestsCount, waterSources, documentsCount] =
    await Promise.all([
      FarmModel.find(withTenantFilter(context.organizationId)).lean(),
      PlotModel.find(withTenantFilter(context.organizationId)).lean(),
      SoilRecordModel.countDocuments(withTenantFilter(context.organizationId)),
      WaterSourceModel.find(withTenantFilter(context.organizationId)).lean(),
      LandDocumentModel.countDocuments(withTenantFilter(context.organizationId)),
    ]);

  const totalFarmHectares = farms.reduce(
    (sum, f) => sum + (f.totalAreaHectares ?? 0),
    0
  );
  const allocatedPlotHectares = plots.reduce(
    (sum, p) => sum + (p.areaHectares ?? 0),
    0
  );

  const statusAcc = new Map<string, { count: number; hectares: number }>();
  const soilAcc = new Map<string, { count: number; hectares: number }>();
  const plotsByFarm = new Map<string, { count: number; hectares: number }>();

  for (const plot of plots) {
    const s = statusAcc.get(plot.status) ?? { count: 0, hectares: 0 };
    s.count += 1;
    s.hectares += plot.areaHectares;
    statusAcc.set(plot.status, s);

    const soil = soilAcc.get(plot.soilType) ?? { count: 0, hectares: 0 };
    soil.count += 1;
    soil.hectares += plot.areaHectares;
    soilAcc.set(plot.soilType, soil);

    const fKey = String(plot.farmId);
    const fStats = plotsByFarm.get(fKey) ?? { count: 0, hectares: 0 };
    fStats.count += 1;
    fStats.hectares += plot.areaHectares;
    plotsByFarm.set(fKey, fStats);
  }

  const ownershipAcc = new Map<string, { count: number; hectares: number }>();
  for (const farm of farms) {
    const type = farm.ownership?.type ?? "owned";
    const entry = ownershipAcc.get(type) ?? { count: 0, hectares: 0 };
    entry.count += 1;
    entry.hectares += farm.totalAreaHectares;
    ownershipAcc.set(type, entry);
  }

  const waterAcc = new Map<string, number>();
  for (const ws of waterSources) {
    waterAcc.set(ws.status, (waterAcc.get(ws.status) ?? 0) + 1);
  }

  return {
    totalFarms: farms.length,
    activeFarms: farms.filter((f) => f.status === "active").length,
    totalFarmHectares: Number(totalFarmHectares.toFixed(2)),
    totalPlots: plots.length,
    allocatedPlotHectares: Number(allocatedPlotHectares.toFixed(2)),
    utilizationPercent:
      totalFarmHectares > 0
        ? Math.min(
            100,
            Number(((allocatedPlotHectares / totalFarmHectares) * 100).toFixed(1))
          )
        : 0,
    soilTestsCount,
    waterSourcesCount: waterSources.length,
    operationalWaterSourcesCount: waterSources.filter(
      (w) => w.status === "operational"
    ).length,
    documentsCount,
    plotStatusBreakdown: Array.from(statusAcc.entries()).map(
      ([status, data]) => ({
        status,
        count: data.count,
        hectares: Number(data.hectares.toFixed(2)),
      })
    ),
    soilTypeBreakdown: Array.from(soilAcc.entries()).map(([soilType, data]) => ({
      soilType,
      count: data.count,
      hectares: Number(data.hectares.toFixed(2)),
    })),
    farmCapacityComparison: farms.slice(0, 12).map((farm) => {
      const pStats = plotsByFarm.get(String(farm._id)) ?? {
        count: 0,
        hectares: 0,
      };
      return {
        farmId: String(farm._id),
        name: farm.name,
        totalHectares: Number(farm.totalAreaHectares.toFixed(2)),
        allocatedHectares: Number(pStats.hectares.toFixed(2)),
        plotCount: pStats.count,
      };
    }),
    ownershipBreakdown: Array.from(ownershipAcc.entries()).map(
      ([type, data]) => ({
        type,
        count: data.count,
        hectares: Number(data.hectares.toFixed(2)),
      })
    ),
    waterStatusBreakdown: Array.from(waterAcc.entries()).map(
      ([status, count]) => ({ status, count })
    ),
  };

  void orgObjectId;
}
