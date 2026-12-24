import { Types } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { deleteTenantAsset } from "@/lib/storage/upload.service";
import { NotFoundError } from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { FarmModel } from "../models/farm.model";
import {
  LandDocumentModel,
  type LandDocumentRecord,
} from "../models/land-document.model";
import { PlotModel } from "../models/plot.model";
import type { LandDocumentPayloadInput } from "../schemas/farm.schema";
import { requireTenantFarm, requireTenantPlot } from "./farm-guards";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface LandDocumentDTO {
  id: string;
  organizationId: string;
  farmId: string;
  farmName: string;
  plotId: string | null;
  plotName: string | null;
  title: string;
  category: LandDocumentRecord["category"];
  file: LandDocumentRecord["file"];
  issuedAt: string | null;
  expiresAt: string | null;
  notes: string | null;
  createdAt: string;
}

function serializeLandDocument(
  doc: LandDocumentRecord,
  farmName = "Farm",
  plotName: string | null = null
): LandDocumentDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    farmId: String(doc.farmId),
    farmName,
    plotId: doc.plotId ? String(doc.plotId) : null,
    plotName,
    title: doc.title,
    category: doc.category,
    file: doc.file,
    issuedAt: doc.issuedAt ? doc.issuedAt.toISOString() : null,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
    notes: doc.notes ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listLandDocuments(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    farmId?: string;
    plotId?: string;
    category?: string;
  } = {}
): Promise<PaginatedResult<LandDocumentDTO>> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["createdAt", "title"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.plotId) filter.plotId = new Types.ObjectId(params.plotId);
  if (params.category) filter.category = params.category;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ title: { $regex: escaped, $options: "i" } }];
  }

  const [docs, totalItems] = await Promise.all([
    LandDocumentModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    LandDocumentModel.countDocuments(filter),
  ]);

  if (docs.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const farmIds = Array.from(new Set(docs.map((d) => String(d.farmId)))).map(
    (id) => new Types.ObjectId(id)
  );
  const plotIds = Array.from(
    new Set(docs.map((d) => (d.plotId ? String(d.plotId) : null)).filter(Boolean))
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
    items: docs.map((doc) =>
      serializeLandDocument(
        doc as LandDocumentRecord,
        farmMap.get(String(doc.farmId)),
        doc.plotId ? plotMap.get(String(doc.plotId)) ?? null : null
      )
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createLandDocument(
  context: TenantContext,
  input: LandDocumentPayloadInput
): Promise<LandDocumentDTO> {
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

  const created = await LandDocumentModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    farmId: farm._id,
    plotId: plot ? plot._id : null,
    title: input.title.trim(),
    category: input.category,
    file: {
      url: input.file.url,
      key: input.file.key || null,
      provider: input.file.provider,
      mimeType: input.file.mimeType || null,
      sizeBytes: input.file.sizeBytes ?? null,
      originalFilename: input.file.originalFilename || null,
    },
    issuedAt: input.issuedAt ?? null,
    expiresAt: input.expiresAt ?? null,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "land_document.create",
    resourceType: "upload",
    resourceId: String(created._id),
    metadata: {
      farmId: String(farm._id),
      plotId: plot ? String(plot._id) : null,
      category: created.category,
    },
  });

  return serializeLandDocument(created, farm.name, plot ? plot.name : null);
}

export async function deleteLandDocument(
  context: TenantContext,
  documentId: string
): Promise<void> {
  assertPermission(context.permissions, "farms.delete");
  await connectToDatabase();

  const existing = await LandDocumentModel.findOne({
    _id: new Types.ObjectId(documentId),
    deletedAt: null,
  });

  if (!existing) {
    throw new NotFoundError("Land document not found");
  }
  assertRecordBelongsToTenant(existing.organizationId, context.organizationId);

  existing.deletedAt = new Date();
  existing.updatedBy = new Types.ObjectId(context.userId);
  await existing.save();

  if (existing.file?.key && existing.file?.provider) {
    try {
      const resourceType =
        existing.file.mimeType === "application/pdf" ? "raw" : "image";
      await deleteTenantAsset(
        context.organizationId,
        existing.file.key,
        existing.file.provider,
        resourceType
      );
    } catch {
      // Remote storage cleanup is best-effort after soft-delete succeeds
    }
  }

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "land_document.delete",
    resourceType: "upload",
    resourceId: String(existing._id),
    metadata: { title: existing.title },
  });
}
