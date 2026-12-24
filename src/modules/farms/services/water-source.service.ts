import { Types } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { NotFoundError } from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { FarmModel } from "../models/farm.model";
import {
  WaterSourceModel,
  type WaterSourceDocument,
} from "../models/water-source.model";
import type { WaterSourcePayloadInput } from "../schemas/farm.schema";
import { requireTenantFarm, requireTenantFarmPlots } from "./farm-guards";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface WaterSourceDTO {
  id: string;
  organizationId: string;
  farmId: string;
  farmName: string;
  plotIds: string[];
  name: string;
  sourceType: WaterSourceDocument["sourceType"];
  status: WaterSourceDocument["status"];
  capacity: WaterSourceDocument["capacity"];
  flowRate: WaterSourceDocument["flowRate"];
  waterQuality: {
    ph: number | null;
    tdsPpm: number | null;
    salinityStatus: "fresh" | "slightly_saline" | "moderately_saline" | "unsuitable";
    lastTestedAt: string | null;
  };
  gpsLocation: WaterSourceDocument["gpsLocation"];
  permitNumber: string | null;
  notes: string | null;
  createdAt: string;
}

function serializeWaterSource(
  doc: WaterSourceDocument,
  farmName = "Farm"
): WaterSourceDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    farmId: String(doc.farmId),
    farmName,
    plotIds: (doc.plotIds ?? []).map((id) => String(id)),
    name: doc.name,
    sourceType: doc.sourceType,
    status: doc.status,
    capacity: {
      value: doc.capacity?.value ?? null,
      unit: doc.capacity?.unit ?? "cubic_meters",
    },
    flowRate: {
      value: doc.flowRate?.value ?? null,
      unit: doc.flowRate?.unit ?? "lpm",
    },
    waterQuality: {
      ph: doc.waterQuality?.ph ?? null,
      tdsPpm: doc.waterQuality?.tdsPpm ?? null,
      salinityStatus: doc.waterQuality?.salinityStatus ?? "fresh",
      lastTestedAt: doc.waterQuality?.lastTestedAt
        ? doc.waterQuality.lastTestedAt.toISOString()
        : null,
    },
    gpsLocation: {
      latitude: doc.gpsLocation?.latitude ?? null,
      longitude: doc.gpsLocation?.longitude ?? null,
    },
    permitNumber: doc.permitNumber ?? null,
    notes: doc.notes ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listWaterSources(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    farmId?: string;
    sourceType?: string;
    status?: string;
  } = {}
): Promise<PaginatedResult<WaterSourceDTO>> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["createdAt", "name"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.sourceType) filter.sourceType = params.sourceType;
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { permitNumber: { $regex: escaped, $options: "i" } },
    ];
  }

  const [sources, totalItems] = await Promise.all([
    WaterSourceModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    WaterSourceModel.countDocuments(filter),
  ]);

  if (sources.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const farmIds = Array.from(new Set(sources.map((s) => String(s.farmId)))).map(
    (id) => new Types.ObjectId(id)
  );
  const farms = await FarmModel.find({
    _id: { $in: farmIds },
    organizationId: new Types.ObjectId(context.organizationId),
  })
    .select("name")
    .lean();
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));

  return {
    items: sources.map((ws) =>
      serializeWaterSource(
        ws as WaterSourceDocument,
        farmMap.get(String(ws.farmId))
      )
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createWaterSource(
  context: TenantContext,
  input: WaterSourcePayloadInput
): Promise<WaterSourceDTO> {
  assertPermission(context.permissions, "farms.create");
  await connectToDatabase();

  const farm = await requireTenantFarm(context.organizationId, input.farmId);
  const plotObjectIds = await requireTenantFarmPlots(
    context.organizationId,
    String(farm._id),
    input.plotIds
  );

  const created = await WaterSourceModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    farmId: farm._id,
    plotIds: plotObjectIds,
    name: input.name.trim(),
    sourceType: input.sourceType,
    status: input.status,
    capacity: input.capacity,
    flowRate: input.flowRate,
    waterQuality: {
      ph: input.waterQuality.ph ?? null,
      tdsPpm: input.waterQuality.tdsPpm ?? null,
      salinityStatus: input.waterQuality.salinityStatus ?? "fresh",
      lastTestedAt: input.waterQuality.lastTestedAt ?? null,
    },
    gpsLocation: {
      latitude: input.gpsLocation.latitude ?? null,
      longitude: input.gpsLocation.longitude ?? null,
    },
    permitNumber: input.permitNumber || null,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "water_source.create",
    resourceType: "organization",
    resourceId: String(created._id),
    metadata: { farmId: String(farm._id), name: created.name },
  });

  return serializeWaterSource(created, farm.name);
}

export async function updateWaterSource(
  context: TenantContext,
  waterSourceId: string,
  input: WaterSourcePayloadInput
): Promise<WaterSourceDTO> {
  assertPermission(context.permissions, "farms.update");
  await connectToDatabase();

  const existing = await WaterSourceModel.findOne({
    _id: new Types.ObjectId(waterSourceId),
    deletedAt: null,
  });

  if (!existing) {
    throw new NotFoundError("Water source not found");
  }
  assertRecordBelongsToTenant(existing.organizationId, context.organizationId);

  const farm = await requireTenantFarm(context.organizationId, input.farmId);
  const plotObjectIds = await requireTenantFarmPlots(
    context.organizationId,
    String(farm._id),
    input.plotIds
  );

  existing.farmId = farm._id;
  existing.plotIds = plotObjectIds;
  existing.name = input.name.trim();
  existing.sourceType = input.sourceType;
  existing.status = input.status;
  existing.capacity = input.capacity;
  existing.flowRate = input.flowRate;
  existing.waterQuality = {
    ph: input.waterQuality.ph ?? null,
    tdsPpm: input.waterQuality.tdsPpm ?? null,
    salinityStatus: input.waterQuality.salinityStatus ?? "fresh",
    lastTestedAt: input.waterQuality.lastTestedAt ?? null,
  };
  existing.gpsLocation = {
    latitude: input.gpsLocation.latitude ?? null,
    longitude: input.gpsLocation.longitude ?? null,
  };
  existing.permitNumber = input.permitNumber || null;
  existing.notes = input.notes || null;
  existing.updatedBy = new Types.ObjectId(context.userId);

  await existing.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "water_source.update",
    resourceType: "organization",
    resourceId: String(existing._id),
    metadata: { name: existing.name, status: existing.status },
  });

  return serializeWaterSource(existing, farm.name);
}

export async function deleteWaterSource(
  context: TenantContext,
  waterSourceId: string
): Promise<void> {
  assertPermission(context.permissions, "farms.delete");
  await connectToDatabase();

  const existing = await WaterSourceModel.findOne({
    _id: new Types.ObjectId(waterSourceId),
    deletedAt: null,
  });

  if (!existing) {
    throw new NotFoundError("Water source not found");
  }
  assertRecordBelongsToTenant(existing.organizationId, context.organizationId);

  existing.deletedAt = new Date();
  existing.updatedBy = new Types.ObjectId(context.userId);
  await existing.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "water_source.delete",
    resourceType: "organization",
    resourceId: String(existing._id),
    metadata: { name: existing.name },
  });
}
