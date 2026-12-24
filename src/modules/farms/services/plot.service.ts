import { Types } from "mongoose";
import { assertPermission, withTenantFilter, type TenantContext } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ConflictError } from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { FarmModel } from "../models/farm.model";
import { LandDocumentModel } from "../models/land-document.model";
import {
  PlotModel,
  type PlotDocument,
  type PlotUtilizationEntry,
} from "../models/plot.model";
import { SoilRecordModel } from "../models/soil-record.model";
import { WaterSourceModel } from "../models/water-source.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import type {
  PlotPayloadInput,
  PlotUtilizationEntryInput,
} from "../schemas/farm.schema";
import { toHectares } from "../utils/area";
import { requireTenantFarm, requireTenantPlot } from "./farm-guards";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface PlotUtilizationDTO {
  id: string;
  periodLabel: string;
  usageType: PlotUtilizationEntry["usageType"];
  cropOrActivity: string;
  startedAt: string;
  endedAt: string | null;
  yieldSummary: string | null;
  notes: string | null;
  recordedAt: string;
}

export interface PlotDTO {
  id: string;
  organizationId: string;
  farmId: string;
  farmName: string;
  farmCode: string;
  name: string;
  code: string;
  area: PlotDocument["area"];
  areaHectares: number;
  soilType: PlotDocument["soilType"];
  status: PlotDocument["status"];
  irrigationType: PlotDocument["irrigationType"];
  boundaries: PlotDocument["boundaries"];
  gpsCenter: PlotDocument["gpsCenter"];
  ownership: {
    type: PlotDocument["ownership"]["type"];
    landlordName: string | null;
    leaseReference: string | null;
    leaseStartDate: string | null;
    leaseEndDate: string | null;
    annualLeaseCost: number | null;
  };
  utilizationHistory: PlotUtilizationDTO[];
  soilRecordCount: number;
  waterSourceCount: number;
  documentCount: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PlotDirectoryItemDTO = Pick<
  PlotDTO,
  | "id"
  | "farmId"
  | "farmName"
  | "farmCode"
  | "name"
  | "code"
  | "area"
  | "areaHectares"
  | "soilType"
  | "status"
  | "irrigationType"
>;

function serializePlot(
  doc: PlotDocument,
  farmInfo: { name: string; code: string } = { name: "Farm", code: "—" },
  counts: { soilCount: number; waterCount: number; docCount: number } = {
    soilCount: 0,
    waterCount: 0,
    docCount: 0,
  }
): PlotDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    farmId: String(doc.farmId),
    farmName: farmInfo.name,
    farmCode: farmInfo.code,
    name: doc.name,
    code: doc.code,
    area: doc.area,
    areaHectares: Number(doc.areaHectares.toFixed(2)),
    soilType: doc.soilType,
    status: doc.status,
    irrigationType: doc.irrigationType,
    boundaries: {
      description: doc.boundaries?.description ?? null,
      shapeType: doc.boundaries?.shapeType ?? "polygon",
      coordinates: doc.boundaries?.coordinates ?? [],
      elevationMeters: doc.boundaries?.elevationMeters ?? null,
      slopePercent: doc.boundaries?.slopePercent ?? null,
    },
    gpsCenter: {
      latitude: doc.gpsCenter?.latitude ?? null,
      longitude: doc.gpsCenter?.longitude ?? null,
    },
    ownership: {
      type: doc.ownership?.type ?? "owned",
      landlordName: doc.ownership?.landlordName ?? null,
      leaseReference: doc.ownership?.leaseReference ?? null,
      leaseStartDate: doc.ownership?.leaseStartDate
        ? doc.ownership.leaseStartDate.toISOString()
        : null,
      leaseEndDate: doc.ownership?.leaseEndDate
        ? doc.ownership.leaseEndDate.toISOString()
        : null,
      annualLeaseCost: doc.ownership?.annualLeaseCost ?? null,
    },
    utilizationHistory: (doc.utilizationHistory ?? [])
      .slice()
      .sort(
        (a, b) =>
          new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
      )
      .map((entry) => ({
        id: String(entry._id ?? ""),
        periodLabel: entry.periodLabel,
        usageType: entry.usageType,
        cropOrActivity: entry.cropOrActivity,
        startedAt: new Date(entry.startedAt).toISOString(),
        endedAt: entry.endedAt ? new Date(entry.endedAt).toISOString() : null,
        yieldSummary: entry.yieldSummary ?? null,
        notes: entry.notes ?? null,
        recordedAt: new Date(entry.recordedAt).toISOString(),
      })),
    soilRecordCount: counts.soilCount,
    waterSourceCount: counts.waterCount,
    documentCount: counts.docCount,
    notes: doc.notes ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function assertPlotCapacityFitsFarm(
  organizationId: string,
  farmId: Types.ObjectId,
  farmTotalHectares: number,
  nextPlotHectares: number,
  excludePlotId?: Types.ObjectId
): Promise<void> {
  const match: Record<string, unknown> = {
    organizationId: new Types.ObjectId(organizationId),
    farmId,
    deletedAt: null,
  };
  if (excludePlotId) {
    match._id = { $ne: excludePlotId };
  }

  const agg = await PlotModel.aggregate<{ allocatedHectares: number }>([
    { $match: match },
    { $group: { _id: null, allocatedHectares: { $sum: "$areaHectares" } } },
  ]);

  const existingAllocated = agg[0]?.allocatedHectares ?? 0;
  const projectedTotal = existingAllocated + nextPlotHectares;

  if (projectedTotal > farmTotalHectares + 1e-6) {
    const remaining = Math.max(0, farmTotalHectares - existingAllocated);
    throw new ConflictError(
      `Plot area (${nextPlotHectares.toFixed(2)} ha) exceeds remaining farm capacity (${remaining.toFixed(2)} ha available out of ${farmTotalHectares.toFixed(2)} ha)`
    );
  }
}

export async function listPlots(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    farmId?: string;
    status?: string;
    soilType?: string;
  } = {}
): Promise<PaginatedResult<PlotDTO>> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "createdAt",
    "name",
    "code",
    "areaHectares",
  ]);

  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.status) filter.status = params.status;
  if (params.soilType) filter.soilType = params.soilType;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
    ];
  }

  const [plots, totalItems] = await Promise.all([
    PlotModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    PlotModel.countDocuments(filter),
  ]);

  if (plots.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const farmIds = Array.from(new Set(plots.map((p) => String(p.farmId)))).map(
    (id) => new Types.ObjectId(id)
  );
  const farms = await FarmModel.find({
    _id: { $in: farmIds },
    organizationId: new Types.ObjectId(context.organizationId),
  })
    .select("name code")
    .lean();
  const farmMap = new Map(
    farms.map((f) => [String(f._id), { name: f.name, code: f.code }])
  );

  return {
    items: plots.map((plot) =>
      serializePlot(plot as PlotDocument, farmMap.get(String(plot.farmId)))
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function listPlotDirectory(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    farmId?: string;
    status?: string;
    soilType?: string;
  } = {}
): Promise<PaginatedResult<PlotDirectoryItemDTO>> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "createdAt",
    "name",
    "code",
    "areaHectares",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.status) filter.status = params.status;
  if (params.soilType) filter.soilType = params.soilType;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
    ];
  }

  const [plots, totalItems] = await Promise.all([
    PlotModel.find(filter)
      .select("farmId name code area areaHectares soilType status irrigationType")
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    PlotModel.countDocuments(filter),
  ]);

  if (plots.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const farmIds = Array.from(new Set(plots.map((plot) => String(plot.farmId)))).map(
    (id) => new Types.ObjectId(id)
  );
  const farms = await FarmModel.find({
    _id: { $in: farmIds },
    organizationId: new Types.ObjectId(context.organizationId),
  })
    .select("name code")
    .lean();
  const farmMap = new Map(
    farms.map((farm) => [String(farm._id), { name: farm.name, code: farm.code }])
  );

  return {
    items: plots.map((plot) => {
      const farmInfo = farmMap.get(String(plot.farmId));
      return {
        id: String(plot._id),
        farmId: String(plot.farmId),
        farmName: farmInfo?.name ?? "Farm",
        farmCode: farmInfo?.code ?? "—",
        name: plot.name,
        code: plot.code,
        area: plot.area,
        areaHectares: Number(plot.areaHectares.toFixed(2)),
        soilType: plot.soilType,
        status: plot.status,
        irrigationType: plot.irrigationType,
      };
    }),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getPlotById(
  context: TenantContext,
  plotId: string
): Promise<PlotDTO> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const plot = await requireTenantPlot(context.organizationId, plotId);
  const farm = await requireTenantFarm(
    context.organizationId,
    String(plot.farmId)
  );

  const [soilCount, waterCount, docCount] = await Promise.all([
    SoilRecordModel.countDocuments(
      withTenantFilter(context.organizationId, { plotId: plot._id })
    ),
    WaterSourceModel.countDocuments(
      withTenantFilter(context.organizationId, { plotIds: plot._id })
    ),
    LandDocumentModel.countDocuments(
      withTenantFilter(context.organizationId, { plotId: plot._id })
    ),
  ]);

  return serializePlot(
    plot,
    { name: farm.name, code: farm.code },
    { soilCount, waterCount, docCount }
  );
}

export async function createPlot(
  context: TenantContext,
  input: PlotPayloadInput
): Promise<PlotDTO> {
  assertPermission(context.permissions, "farms.create");
  await connectToDatabase();

  const farm = await requireTenantFarm(context.organizationId, input.farmId);

  const duplicateCode = await PlotModel.findOne(
    withTenantFilter(context.organizationId, {
      farmId: farm._id,
      code: input.code,
    })
  ).lean();

  if (duplicateCode) {
    throw new ConflictError(
      `Plot code "${input.code}" already exists inside farm "${farm.name}"`
    );
  }

  const areaHectares = toHectares(input.area.value, input.area.unit);
  await assertPlotCapacityFitsFarm(
    context.organizationId,
    farm._id,
    farm.totalAreaHectares,
    areaHectares
  );

  const created = await PlotModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    farmId: farm._id,
    name: input.name.trim(),
    code: input.code,
    area: input.area,
    areaHectares,
    soilType: input.soilType,
    status: input.status,
    irrigationType: input.irrigationType,
    boundaries: {
      description: input.boundaries.description || null,
      shapeType: input.boundaries.shapeType ?? "polygon",
      coordinates: input.boundaries.coordinates ?? [],
      elevationMeters: input.boundaries.elevationMeters ?? null,
      slopePercent: input.boundaries.slopePercent ?? null,
    },
    gpsCenter: {
      latitude: input.gpsCenter.latitude ?? null,
      longitude: input.gpsCenter.longitude ?? null,
    },
    ownership: {
      type: input.ownership.type,
      landlordName: input.ownership.landlordName || null,
      leaseReference: input.ownership.leaseReference || null,
      leaseStartDate: input.ownership.leaseStartDate ?? null,
      leaseEndDate: input.ownership.leaseEndDate ?? null,
      annualLeaseCost: input.ownership.annualLeaseCost ?? null,
    },
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "plot.create",
    resourceType: "organization",
    resourceId: String(created._id),
    metadata: {
      farmId: String(farm._id),
      plotName: created.name,
      code: created.code,
    },
  });

  return getPlotById(context, String(created._id));
}

export async function updatePlot(
  context: TenantContext,
  plotId: string,
  input: PlotPayloadInput
): Promise<PlotDTO> {
  assertPermission(context.permissions, "farms.update");
  await connectToDatabase();

  const plot = await requireTenantPlot(context.organizationId, plotId);
  const targetFarm = await requireTenantFarm(
    context.organizationId,
    input.farmId
  );

  if (
    input.code !== plot.code ||
    String(targetFarm._id) !== String(plot.farmId)
  ) {
    const duplicate = await PlotModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: plot._id },
        farmId: targetFarm._id,
        code: input.code,
      })
    ).lean();
    if (duplicate) {
      throw new ConflictError(
        `Plot code "${input.code}" already exists in farm "${targetFarm.name}"`
      );
    }
  }

  const nextAreaHectares = toHectares(input.area.value, input.area.unit);
  await assertPlotCapacityFitsFarm(
    context.organizationId,
    targetFarm._id,
    targetFarm.totalAreaHectares,
    nextAreaHectares,
    plot._id
  );

  plot.farmId = targetFarm._id;
  plot.name = input.name.trim();
  plot.code = input.code;
  plot.area = input.area;
  plot.areaHectares = nextAreaHectares;
  plot.soilType = input.soilType;
  plot.status = input.status;
  plot.irrigationType = input.irrigationType;
  plot.boundaries = {
    description: input.boundaries.description || null,
    shapeType: input.boundaries.shapeType ?? "polygon",
    coordinates: input.boundaries.coordinates ?? [],
    elevationMeters: input.boundaries.elevationMeters ?? null,
    slopePercent: input.boundaries.slopePercent ?? null,
  };
  plot.gpsCenter = {
    latitude: input.gpsCenter.latitude ?? null,
    longitude: input.gpsCenter.longitude ?? null,
  };
  plot.ownership = {
    type: input.ownership.type,
    landlordName: input.ownership.landlordName || null,
    leaseReference: input.ownership.leaseReference || null,
    leaseStartDate: input.ownership.leaseStartDate ?? null,
    leaseEndDate: input.ownership.leaseEndDate ?? null,
    annualLeaseCost: input.ownership.annualLeaseCost ?? null,
  };
  plot.notes = input.notes || null;
  plot.updatedBy = new Types.ObjectId(context.userId);

  await plot.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "plot.update",
    resourceType: "organization",
    resourceId: String(plot._id),
    metadata: { farmId: String(targetFarm._id), code: plot.code },
  });

  return getPlotById(context, String(plot._id));
}

export async function addPlotUtilizationEntry(
  context: TenantContext,
  plotId: string,
  entry: PlotUtilizationEntryInput
): Promise<PlotDTO> {
  assertPermission(context.permissions, "farms.update");
  await connectToDatabase();

  const plot = await requireTenantPlot(context.organizationId, plotId);

  plot.utilizationHistory.push({
    periodLabel: entry.periodLabel.trim(),
    usageType: entry.usageType,
    cropOrActivity: entry.cropOrActivity.trim(),
    startedAt: entry.startedAt,
    endedAt: entry.endedAt ?? null,
    yieldSummary: entry.yieldSummary || null,
    notes: entry.notes || null,
    recordedBy: new Types.ObjectId(context.userId),
    recordedAt: new Date(),
  });
  plot.updatedBy = new Types.ObjectId(context.userId);
  await plot.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "plot.utilization_log",
    resourceType: "organization",
    resourceId: String(plot._id),
    metadata: {
      periodLabel: entry.periodLabel,
      usageType: entry.usageType,
    },
  });

  return getPlotById(context, String(plot._id));
}

export async function deletePlot(
  context: TenantContext,
  plotId: string
): Promise<void> {
  assertPermission(context.permissions, "farms.delete");
  await connectToDatabase();

  const plot = await requireTenantPlot(context.organizationId, plotId);

  if (plot.status === "cultivated") {
    throw new ConflictError(
      `Plot "${plot.name}" is currently marked as cultivated. Change status before deleting.`
    );
  }

  const [soilCount, waterCount, docCount, cycleCount] = await Promise.all([
    SoilRecordModel.countDocuments(
      withTenantFilter(context.organizationId, { plotId: plot._id })
    ),
    WaterSourceModel.countDocuments(
      withTenantFilter(context.organizationId, { plotIds: plot._id })
    ),
    LandDocumentModel.countDocuments(
      withTenantFilter(context.organizationId, { plotId: plot._id })
    ),
    CultivationCycleModel.countDocuments(
      withTenantFilter(context.organizationId, { plotId: plot._id })
    ),
  ]);

  if (soilCount > 0 || waterCount > 0 || docCount > 0 || cycleCount > 0) {
    throw new ConflictError(
      `Cannot delete plot "${plot.name}" while linked records exist (${cycleCount} cultivation cycles, ${soilCount} soil tests, ${waterCount} water sources, ${docCount} documents).`
    );
  }

  plot.deletedAt = new Date();
  plot.status = "retired";
  plot.updatedBy = new Types.ObjectId(context.userId);
  await plot.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "plot.delete",
    resourceType: "organization",
    resourceId: String(plot._id),
    metadata: { plotName: plot.name, code: plot.code },
  });
}
