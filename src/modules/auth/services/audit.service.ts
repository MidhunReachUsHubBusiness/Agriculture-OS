import { Types, type ClientSession } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import {
  AuditLogModel,
  type AuditLogDocument,
} from "@/modules/auth/models/audit-log.model";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface WriteAuditLogInput {
  organizationId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  resourceType: AuditLogDocument["resourceType"];
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  session?: ClientSession;
}

export interface AuditLogDTO {
  id: string;
  organizationId: string | null;
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  resourceType: AuditLogDocument["resourceType"];
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export async function recordAuditLog(input: WriteAuditLogInput): Promise<void> {
  await connectToDatabase();

  const payload = {
    organizationId: input.organizationId
      ? new Types.ObjectId(input.organizationId)
      : null,
    actorUserId: input.actorUserId ? new Types.ObjectId(input.actorUserId) : null,
    actorEmail: input.actorEmail ?? null,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId ?? null,
    metadata: input.metadata ?? {},
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    createdBy: input.actorUserId ? new Types.ObjectId(input.actorUserId) : null,
  };

  if (input.session) {
    await AuditLogModel.create([payload], { session: input.session });
  } else {
    await AuditLogModel.create(payload);
  }
}

export async function listOrganizationAuditLogs(
  organizationId: string,
  params: Partial<PaginationParams> = {}
): Promise<PaginatedResult<AuditLogDTO>> {
  await connectToDatabase();

  const normalized = normalizePagination(params, ["createdAt", "action"]);
  const filter: Record<string, unknown> = {
    organizationId: new Types.ObjectId(organizationId),
    deletedAt: null,
  };

  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { action: { $regex: escaped, $options: "i" } },
      { actorEmail: { $regex: escaped, $options: "i" } },
      { resourceType: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    AuditLogModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  return {
    items: docs.map((doc) => ({
      id: String(doc._id),
      organizationId: doc.organizationId ? String(doc.organizationId) : null,
      actorUserId: doc.actorUserId ? String(doc.actorUserId) : null,
      actorEmail: doc.actorEmail ?? null,
      action: doc.action,
      resourceType: doc.resourceType,
      resourceId: doc.resourceId ?? null,
      metadata: (doc.metadata as Record<string, unknown>) ?? {},
      createdAt: doc.createdAt.toISOString(),
    })),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}
