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
import { PlotModel } from "../models/plot.model";
import {
  SoilRecordModel,
  type SoilRecordDocument,
} from "../models/soil-record.model";
import type { SoilRecordPayloadInput } from "../schemas/farm.schema";
import { requireTenantFarm, requireTenantPlot } from "./farm-guards";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface SoilRecordDTO {
  id: string;
  organizationId: string;
  farmId: string;
  farmName: string;
  plotId: string | null;
  plotName: string | null;
  testedAt: string;
  sampleCode: string | null;
  labName: string | null;
  sampleDepthCm: number | null;
  soilType: SoilRecordDocument["soilType"];
  phLevel: number;
  organicMatterPercent: number | null;
  fertility: SoilRecordDocument["fertility"];
  recommendations: string | null;
  notes: string | null;
  createdAt: string;
}

function serializeSoilRecord(
  doc: SoilRecordDocument,
  farmName = "Farm",
  plotName: string | null = null
): SoilRecordDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    farmId: String(doc.farmId),
    farmName,
    plotId: doc.plotId ? String(doc.plotId) : null,
    plotName,
    testedAt: doc.testedAt.toISOString(),
    sampleCode: doc.sampleCode ?? null,
    labName: doc.labName ?? null,
    sampleDepthCm: doc.sampleDepthCm ?? null,
    soilType: doc.soilType,
    phLevel: doc.phLevel,
    organicMatterPercent: doc.organicMatterPercent ?? null,
    fertility: {
      nitrogenPpm: doc.fertility?.nitrogenPpm ?? null,
      phosphorusPpm: doc.fertility?.phosphorusPpm ?? null,
      potassiumPpm: doc.fertility?.potassiumPpm ?? null,
      cec: doc.fertility?.cec ?? null,
      ecDsM: doc.fertility?.ecDsM ?? null,
      moisturePercent: doc.fertility?.moisturePercent ?? null,
      fertilityRating: doc.fertility?.fertilityRating ?? "moderate",
    },
    recommendations: doc.recommendations ?? null,
    notes: doc.notes ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listSoilRecords(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    farmId?: string;
    plotId?: string;
    fertilityRating?: string;
  } = {}
): Promise<PaginatedResult<SoilRecordDTO>> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "testedAt",
    "createdAt",
    "phLevel",
  ]);

  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.plotId) filter.plotId = new Types.ObjectId(params.plotId);
  if (params.fertilityRating) {
    filter["fertility.fertilityRating"] = params.fertilityRating;
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { sampleCode: { $regex: escaped, $options: "i" } },
      { labName: { $regex: escaped, $options: "i" } },
      { soilType: { $regex: escaped, $options: "i" } },
    ];
  }

  const [records, totalItems] = await Promise.all([
    SoilRecordModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    SoilRecordModel.countDocuments(filter),
  ]);

  if (records.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const farmIds = Array.from(new Set(records.map((r) => String(r.farmId)))).map(
    (id) => new Types.ObjectId(id)
  );
  const plotIds = Array.from(
    new Set(records.map((r) => (r.plotId ? String(r.plotId) : null)).filter(Boolean))
  ).map((id) => new Types.ObjectId(id as string));

  const [farms, plots] = await Promise.all([
    FarmModel.find({
      _id: { $in: farmIds },
      organizationId: new Types.ObjectId(context.organizationId),
    })
      .select("name")
      .lean(),
    plotIds.length > 0
      ? PlotModel.find({
          _id: { $in: plotIds },
          organizationId: new Types.ObjectId(context.organizationId),
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
  ]);

  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));

  return {
    items: records.map((rec) =>
      serializeSoilRecord(
        rec as SoilRecordDocument,
        farmMap.get(String(rec.farmId)),
        rec.plotId ? plotMap.get(String(rec.plotId)) ?? null : null
      )
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createSoilRecord(
  context: TenantContext,
  input: SoilRecordPayloadInput
): Promise<SoilRecordDTO> {
  assertPermission(context.permissions, "farms.create");
  await connectToDatabase();

  const farm = await requireTenantFarm(context.organizationId, input.farmId);
  const plot = input.plotId
    ? await requireTenantPlot(
        context.organizationId,
        input.plotId,
        String(farm._id)
      )
    : null;

  const created = await SoilRecordModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    farmId: farm._id,
    plotId: plot ? plot._id : null,
    testedAt: input.testedAt,
    sampleCode: input.sampleCode || null,
    labName: input.labName || null,
    sampleDepthCm: input.sampleDepthCm ?? null,
    soilType: input.soilType,
    phLevel: input.phLevel,
    organicMatterPercent: input.organicMatterPercent ?? null,
    fertility: input.fertility,
    recommendations: input.recommendations || null,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "soil_record.create",
    resourceType: "organization",
    resourceId: String(created._id),
    metadata: {
      farmId: String(farm._id),
      plotId: plot ? String(plot._id) : null,
      phLevel: created.phLevel,
    },
  });

  return serializeSoilRecord(
    created,
    farm.name,
    plot ? plot.name : null
  );
}

export async function deleteSoilRecord(
  context: TenantContext,
  recordId: string
): Promise<void> {
  assertPermission(context.permissions, "farms.delete");
  await connectToDatabase();

  const record = await SoilRecordModel.findOne({
    _id: new Types.ObjectId(recordId),
    deletedAt: null,
  });

  if (!record) {
    throw new NotFoundError("Soil record not found");
  }
  assertRecordBelongsToTenant(record.organizationId, context.organizationId);

  record.deletedAt = new Date();
  record.updatedBy = new Types.ObjectId(context.userId);
  await record.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "soil_record.delete",
    resourceType: "organization",
    resourceId: String(record._id),
  });
}
