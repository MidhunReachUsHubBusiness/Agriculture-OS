import { Types, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import type { StorageLocationPayloadInput } from "@/modules/harvest/schemas/harvest.schema";
import {
  StorageLocationModel,
  type StorageLocationDocument,
} from "../models/storage-location.model";
import { WarehouseModel } from "../models/warehouse.model";

export interface StorageLocationDTO {
  id: string;
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  name: string;
  code: string;
  locationType: StorageLocationDocument["locationType"];
  status: StorageLocationDocument["status"];
  capacityKg: number;
  currentOccupancyKg: number;
  availableKg: number;
  targetTempC: number | null;
  targetHumidityPercent: number | null;
  aisle: string | null;
  row: string | null;
  notes: string | null;
}

export async function requireTenantStorageLocation(
  organizationId: string,
  locationId: string
): Promise<HydratedDocument<StorageLocationDocument>> {
  const loc = await StorageLocationModel.findOne({
    _id: new Types.ObjectId(locationId),
    deletedAt: null,
  });
  if (!loc) {
    throw new NotFoundError("Storage location not found");
  }
  assertRecordBelongsToTenant(loc.organizationId, organizationId);
  return loc;
}

export async function listStorageLocations(
  context: TenantContext,
  warehouseId?: string
): Promise<StorageLocationDTO[]> {
  assertPermission(context.permissions, "warehouses.view");
  await connectToDatabase();

  const filter = withTenantFilter(
    context.organizationId,
    warehouseId ? { warehouseId: new Types.ObjectId(warehouseId) } : {}
  );

  const [docs, warehouses] = await Promise.all([
    StorageLocationModel.find(filter).sort({ code: 1 }).lean(),
    WarehouseModel.find(withTenantFilter(context.organizationId))
      .select("name code")
      .lean(),
  ]);

  const whMap = new Map(warehouses.map((w) => [String(w._id), w]));

  return (docs as StorageLocationDocument[]).map((d) => {
    const wh = whMap.get(String(d.warehouseId));
    return {
      id: String(d._id),
      warehouseId: String(d.warehouseId),
      warehouseName: wh?.name ?? "Warehouse",
      warehouseCode: wh?.code ?? "",
      name: d.name,
      code: d.code,
      locationType: d.locationType,
      status: d.status,
      capacityKg: d.capacityKg,
      currentOccupancyKg: d.currentOccupancyKg,
      availableKg: Math.max(0, Number((d.capacityKg - d.currentOccupancyKg).toFixed(2))),
      targetTempC: d.targetTempC ?? null,
      targetHumidityPercent: d.targetHumidityPercent ?? null,
      aisle: d.aisle ?? null,
      row: d.row ?? null,
      notes: d.notes ?? null,
    };
  });
}

export async function createStorageLocation(
  context: TenantContext,
  input: StorageLocationPayloadInput
): Promise<StorageLocationDTO> {
  assertPermission(context.permissions, "warehouses.manage");
  await connectToDatabase();

  const warehouse = await WarehouseModel.findOne({
    _id: new Types.ObjectId(input.warehouseId),
    deletedAt: null,
  }).lean();
  if (!warehouse) throw new NotFoundError("Warehouse not found");
  assertRecordBelongsToTenant(warehouse.organizationId, context.organizationId);

  const dup = await StorageLocationModel.findOne(
    withTenantFilter(context.organizationId, {
      warehouseId: warehouse._id,
      code: input.code,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Storage location code "${input.code}" already exists in this warehouse`
    );
  }

  const created = await StorageLocationModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    warehouseId: warehouse._id,
    name: input.name.trim(),
    code: input.code,
    locationType: input.locationType,
    status: input.status,
    capacityKg: input.capacityKg,
    currentOccupancyKg: 0,
    targetTempC: input.targetTempC ?? null,
    targetHumidityPercent: input.targetHumidityPercent ?? null,
    aisle: input.aisle || null,
    row: input.row || null,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "storage_location.create",
    resourceType: "storage",
    resourceId: String(created._id),
    metadata: { warehouseId: String(warehouse._id), code: created.code },
  });

  const all = await listStorageLocations(context, String(warehouse._id));
  return all.find((l) => l.id === String(created._id))!;
}

export async function deleteStorageLocation(
  context: TenantContext,
  locationId: string
): Promise<void> {
  assertPermission(context.permissions, "warehouses.manage");
  await connectToDatabase();

  const loc = await requireTenantStorageLocation(
    context.organizationId,
    locationId
  );
  if (loc.currentOccupancyKg > 0) {
    throw new ConflictError(
      `Cannot delete storage location "${loc.name}" while holding ${loc.currentOccupancyKg} kg of stock.`
    );
  }

  loc.deletedAt = new Date();
  loc.status = "inactive";
  loc.updatedBy = new Types.ObjectId(context.userId);
  await loc.save();
}
