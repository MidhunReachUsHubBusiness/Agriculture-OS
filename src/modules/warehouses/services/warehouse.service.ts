import { Types, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { requireTenantFarm } from "@/modules/farms/services/farm-guards";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import type { WarehousePayloadInput } from "@/modules/inventory/schemas/inventory.schema";
import { PurchaseOrderModel } from "@/modules/purchasing/models/purchase-order.model";
import type { PaginatedResult, PaginationParams } from "@/types";
import { WarehouseModel, type WarehouseDocument } from "../models/warehouse.model";

export interface WarehouseDTO {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  type: WarehouseDocument["type"];
  status: WarehouseDocument["status"];
  farmId: string | null;
  farmName: string | null;
  address: string | null;
  capacity: {
    value: number | null;
    unit: string | null;
  };
  temperatureControlled: boolean;
  targetTempC: number | null;
  managerName: string | null;
  contactPhone: string | null;
  activeBatchCount: number;
  totalUnitsOnHand: number;
  totalValuation: number;
  notes: string | null;
  createdAt: string;
}

export async function requireTenantWarehouse(
  organizationId: string,
  warehouseId: string
): Promise<HydratedDocument<WarehouseDocument>> {
  const warehouse = await WarehouseModel.findOne({
    _id: new Types.ObjectId(warehouseId),
    deletedAt: null,
  });
  if (!warehouse) {
    throw new NotFoundError("Warehouse not found");
  }
  assertRecordBelongsToTenant(warehouse.organizationId, organizationId);
  return warehouse;
}

async function hydrateWarehouses(
  organizationId: string,
  docs: WarehouseDocument[]
): Promise<WarehouseDTO[]> {
  if (docs.length === 0) return [];
  const orgObjectId = new Types.ObjectId(organizationId);
  const warehouseIds = docs.map((d) => d._id);
  const farmIds = docs
    .map((d) => d.farmId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [farms, stockAgg] = await Promise.all([
    farmIds.length > 0
      ? FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjectId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    InventoryBatchModel.aggregate<{
      _id: Types.ObjectId;
      batchCount: number;
      totalQty: number;
      totalValue: number;
    }>([
      {
        $match: {
          organizationId: orgObjectId,
          warehouseId: { $in: warehouseIds },
          deletedAt: null,
          quantityOnHand: { $ne: 0 },
        },
      },
      {
        $group: {
          _id: "$warehouseId",
          batchCount: { $sum: 1 },
          totalQty: { $sum: "$quantityOnHand" },
          totalValue: { $sum: { $multiply: ["$quantityOnHand", "$unitCost"] } },
        },
      },
    ]),
  ]);

  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const stockMap = new Map(stockAgg.map((s) => [String(s._id), s]));

  return docs.map((doc) => {
    const agg = stockMap.get(String(doc._id));
    return {
      id: String(doc._id),
      organizationId: String(doc.organizationId),
      name: doc.name,
      code: doc.code,
      type: doc.type,
      status: doc.status,
      farmId: doc.farmId ? String(doc.farmId) : null,
      farmName: doc.farmId ? (farmMap.get(String(doc.farmId)) ?? null) : null,
      address: doc.address ?? null,
      capacity: {
        value: doc.capacity?.value ?? null,
        unit: doc.capacity?.unit ?? null,
      },
      temperatureControlled: doc.temperatureControlled,
      targetTempC: doc.targetTempC ?? null,
      managerName: doc.managerName ?? null,
      contactPhone: doc.contactPhone ?? null,
      activeBatchCount: agg?.batchCount ?? 0,
      totalUnitsOnHand: Number((agg?.totalQty ?? 0).toFixed(3)),
      totalValuation: Number((agg?.totalValue ?? 0).toFixed(2)),
      notes: doc.notes ?? null,
      createdAt: doc.createdAt.toISOString(),
    };
  });
}

export async function listWarehouses(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    status?: string;
    type?: string;
    farmId?: string;
  } = {}
): Promise<PaginatedResult<WarehouseDTO>> {
  assertPermission(context.permissions, "warehouses.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["name", "code", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.status) filter.status = params.status;
  if (params.type) filter.type = params.type;
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
      { managerName: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    WarehouseModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    WarehouseModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateWarehouses(
      context.organizationId,
      docs as WarehouseDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getWarehouseById(
  context: TenantContext,
  warehouseId: string
): Promise<WarehouseDTO> {
  assertPermission(context.permissions, "warehouses.view");
  await connectToDatabase();

  const warehouse = await requireTenantWarehouse(
    context.organizationId,
    warehouseId
  );
  const [dto] = await hydrateWarehouses(context.organizationId, [warehouse]);
  return dto;
}

export async function createWarehouse(
  context: TenantContext,
  input: WarehousePayloadInput
): Promise<WarehouseDTO> {
  assertPermission(context.permissions, "warehouses.manage");
  await connectToDatabase();

  const duplicate = await WarehouseModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (duplicate) {
    throw new ConflictError(`Warehouse code "${input.code}" already exists`);
  }

  const farm = input.farmId
    ? await requireTenantFarm(context.organizationId, input.farmId)
    : null;

  const created = await WarehouseModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    code: input.code,
    type: input.type,
    status: input.status,
    farmId: farm?._id ?? null,
    address: input.address || null,
    capacity: {
      value: input.capacity?.value ?? null,
      unit: input.capacity?.unit || null,
    },
    temperatureControlled: input.temperatureControlled,
    targetTempC: input.temperatureControlled ? (input.targetTempC ?? null) : null,
    managerName: input.managerName || null,
    contactPhone: input.contactPhone || null,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "warehouse.create",
    resourceType: "warehouse",
    resourceId: String(created._id),
    metadata: { code: created.code, name: created.name },
  });

  return getWarehouseById(context, String(created._id));
}

export async function updateWarehouse(
  context: TenantContext,
  warehouseId: string,
  input: WarehousePayloadInput
): Promise<WarehouseDTO> {
  assertPermission(context.permissions, "warehouses.manage");
  await connectToDatabase();

  const warehouse = await requireTenantWarehouse(
    context.organizationId,
    warehouseId
  );

  if (input.code !== warehouse.code) {
    const duplicate = await WarehouseModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: warehouse._id },
        code: input.code,
      })
    ).lean();
    if (duplicate) {
      throw new ConflictError(`Warehouse code "${input.code}" already exists`);
    }
  }

  const farm = input.farmId
    ? await requireTenantFarm(context.organizationId, input.farmId)
    : null;

  warehouse.name = input.name.trim();
  warehouse.code = input.code;
  warehouse.type = input.type;
  warehouse.status = input.status;
  warehouse.farmId = farm?._id ?? null;
  warehouse.address = input.address || null;
  warehouse.capacity = {
    value: input.capacity?.value ?? null,
    unit: input.capacity?.unit || null,
  };
  warehouse.temperatureControlled = input.temperatureControlled;
  warehouse.targetTempC = input.temperatureControlled
    ? (input.targetTempC ?? null)
    : null;
  warehouse.managerName = input.managerName || null;
  warehouse.contactPhone = input.contactPhone || null;
  warehouse.notes = input.notes || null;
  warehouse.updatedBy = new Types.ObjectId(context.userId);
  await warehouse.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "warehouse.update",
    resourceType: "warehouse",
    resourceId: String(warehouse._id),
    metadata: { code: warehouse.code },
  });

  return getWarehouseById(context, String(warehouse._id));
}

export async function deleteWarehouse(
  context: TenantContext,
  warehouseId: string
): Promise<void> {
  assertPermission(context.permissions, "warehouses.manage");
  await connectToDatabase();

  const warehouse = await requireTenantWarehouse(
    context.organizationId,
    warehouseId
  );

  const [stockBatchCount, poCount] = await Promise.all([
    InventoryBatchModel.countDocuments(
      withTenantFilter(context.organizationId, {
        warehouseId: warehouse._id,
        quantityOnHand: { $ne: 0 },
      })
    ),
    PurchaseOrderModel.countDocuments(
      withTenantFilter(context.organizationId, {
        warehouseId: warehouse._id,
        status: {
          $in: [
            "draft" as const,
            "requisition_pending" as const,
            "approved" as const,
            "ordered" as const,
            "partially_received" as const,
          ],
        },
      })
    ),
  ]);

  if (stockBatchCount > 0 || poCount > 0) {
    throw new ConflictError(
      `Cannot delete warehouse "${warehouse.name}" while ${stockBatchCount} stocked batch(es) or ${poCount} open purchase order(s) exist.`
    );
  }

  warehouse.deletedAt = new Date();
  warehouse.status = "inactive";
  warehouse.updatedBy = new Types.ObjectId(context.userId);
  await warehouse.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "warehouse.delete",
    resourceType: "warehouse",
    resourceId: String(warehouse._id),
  });
}
