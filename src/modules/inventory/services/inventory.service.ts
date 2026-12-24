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
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { PurchaseOrderItemModel } from "@/modules/purchasing/models/purchase-order-item.model";
import { PurchaseOrderModel } from "@/modules/purchasing/models/purchase-order.model";
import { SupplierModel } from "@/modules/purchasing/models/supplier.model";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import { requireTenantWarehouse } from "@/modules/warehouses/services/warehouse.service";
import type { PaginatedResult, PaginationParams } from "@/types";
import {
  InventoryBatchModel,
  type InventoryBatchDocument,
} from "../models/inventory-batch.model";
import {
  InventoryCategoryModel,
  type InventoryCategoryDocument,
} from "../models/inventory-category.model";
import {
  InventoryItemModel,
  type InventoryItemDocument,
} from "../models/inventory-item.model";
import {
  InventoryTransactionModel,
  type InventoryTransactionDocument,
} from "../models/inventory-transaction.model";
import type {
  InventoryCategoryPayloadInput,
  InventoryItemPayloadInput,
} from "../schemas/inventory.schema";
import { requireTenantInventoryItem } from "./stock-ledger.service";

export interface InventoryCategoryDTO {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  itemGroup: InventoryCategoryDocument["itemGroup"];
  defaultUnit: InventoryCategoryDocument["defaultUnit"];
  trackBatches: boolean;
  trackExpiry: boolean;
  description: string | null;
  isActive: boolean;
  itemCount: number;
  createdAt: string;
}

export interface InventoryItemDTO {
  id: string;
  organizationId: string;
  name: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  itemGroup: InventoryItemDocument["itemGroup"];
  unit: InventoryItemDocument["unit"];
  description: string | null;
  minimumStockLevel: number;
  reorderQuantity: number;
  defaultWarehouseId: string | null;
  defaultWarehouseName: string | null;
  preferredSupplierId: string | null;
  preferredSupplierName: string | null;
  standardUnitCost: number;
  averageUnitCost: number;
  currency: string;
  trackBatches: boolean;
  trackExpiry: boolean;
  manufacturer: string | null;
  activeIngredient: string | null;
  status: InventoryItemDocument["status"];
  totalQuantityOnHand: number;
  totalValuation: number;
  batchCount: number;
  isLowStock: boolean;
  notes: string | null;
  createdAt: string;
}

export interface InventoryBatchDTO {
  id: string;
  itemId: string;
  itemName: string;
  itemSku: string;
  itemGroup: string;
  unit: string;
  warehouseId: string;
  warehouseName: string;
  supplierId: string | null;
  supplierName: string | null;
  batchNumber: string;
  lotNumber: string | null;
  expiryDate: string | null;
  daysUntilExpiry: number | null;
  isExpired: boolean;
  receivedAt: string;
  unitCost: number;
  quantityOnHand: number;
  valuation: number;
  status: InventoryBatchDocument["status"];
}

export interface InventoryTransactionDTO {
  id: string;
  transactionCode: string;
  transactionType: InventoryTransactionDocument["transactionType"];
  itemId: string;
  itemName: string;
  itemSku: string;
  unit: string;
  warehouseId: string;
  warehouseName: string;
  targetWarehouseId: string | null;
  targetWarehouseName: string | null;
  batchId: string;
  batchNumber: string;
  quantityDelta: number;
  quantityAbs: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCost: number;
  totalValue: number;
  referenceType: InventoryTransactionDocument["referenceType"];
  referenceCode: string | null;
  cultivationCycleId: string | null;
  cultivationCycleName: string | null;
  reason: string | null;
  notes: string | null;
  performedByName: string;
  performedAt: string;
}

export interface InventoryDashboardStats {
  totalItems: number;
  activeItems: number;
  totalCategories: number;
  totalWarehouses: number;
  activeBatches: number;
  totalUnitsOnHand: number;
  totalValuation: number;
  lowStockCount: number;
  expiringSoonCount: number;
  expiredBatchCount: number;
  openPurchaseOrders: number;
  totalSupplierPayables: number;
  valuationByGroup: { itemGroup: string; valuation: number; itemCount: number }[];
  valuationByWarehouse: {
    warehouseName: string;
    valuation: number;
    batches: number;
  }[];
  recentMovementsByType: { transactionType: string; count: number; totalValue: number }[];
}

async function requireTenantCategory(
  organizationId: string,
  categoryId: string
): Promise<HydratedDocument<InventoryCategoryDocument>> {
  const category = await InventoryCategoryModel.findOne({
    _id: new Types.ObjectId(categoryId),
    deletedAt: null,
  });
  if (!category) {
    throw new NotFoundError("Inventory category not found");
  }
  assertRecordBelongsToTenant(category.organizationId, organizationId);
  return category;
}

// ============================================================================
// Inventory Categories
// ============================================================================

export async function listInventoryCategories(
  context: TenantContext
): Promise<InventoryCategoryDTO[]> {
  assertPermission(context.permissions, "inventory.view");
  await connectToDatabase();

  const orgObjectId = new Types.ObjectId(context.organizationId);
  const [cats, itemCounts] = await Promise.all([
    InventoryCategoryModel.find(withTenantFilter(context.organizationId))
      .sort({ name: 1 })
      .lean(),
    InventoryItemModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { organizationId: orgObjectId, deletedAt: null } },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(itemCounts.map((c) => [String(c._id), c.count]));
  return cats.map((doc) => ({
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    name: doc.name,
    code: doc.code,
    itemGroup: doc.itemGroup,
    defaultUnit: doc.defaultUnit,
    trackBatches: doc.trackBatches,
    trackExpiry: doc.trackExpiry,
    description: doc.description ?? null,
    isActive: doc.isActive,
    itemCount: countMap.get(String(doc._id)) ?? 0,
    createdAt: doc.createdAt.toISOString(),
  }));
}

export async function createInventoryCategory(
  context: TenantContext,
  input: InventoryCategoryPayloadInput
): Promise<InventoryCategoryDTO> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const dup = await InventoryCategoryModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (dup) {
    throw new ConflictError(`Category code "${input.code}" already exists`);
  }

  const created = await InventoryCategoryModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    code: input.code,
    itemGroup: input.itemGroup,
    defaultUnit: input.defaultUnit,
    trackBatches: input.trackBatches,
    trackExpiry: input.trackExpiry,
    description: input.description || null,
    isActive: input.isActive,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "inventory_category.create",
    resourceType: "inventory",
    resourceId: String(created._id),
    metadata: { code: created.code, itemGroup: created.itemGroup },
  });

  return {
    id: String(created._id),
    organizationId: String(created.organizationId),
    name: created.name,
    code: created.code,
    itemGroup: created.itemGroup,
    defaultUnit: created.defaultUnit,
    trackBatches: created.trackBatches,
    trackExpiry: created.trackExpiry,
    description: created.description ?? null,
    isActive: created.isActive,
    itemCount: 0,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function updateInventoryCategory(
  context: TenantContext,
  categoryId: string,
  input: InventoryCategoryPayloadInput
): Promise<InventoryCategoryDTO> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const cat = await requireTenantCategory(context.organizationId, categoryId);
  if (input.code !== cat.code) {
    const dup = await InventoryCategoryModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: cat._id },
        code: input.code,
      })
    ).lean();
    if (dup) {
      throw new ConflictError(`Category code "${input.code}" already exists`);
    }
  }

  cat.name = input.name.trim();
  cat.code = input.code;
  cat.itemGroup = input.itemGroup;
  cat.defaultUnit = input.defaultUnit;
  cat.trackBatches = input.trackBatches;
  cat.trackExpiry = input.trackExpiry;
  cat.description = input.description || null;
  cat.isActive = input.isActive;
  cat.updatedBy = new Types.ObjectId(context.userId);
  await cat.save();

  const list = await listInventoryCategories(context);
  return list.find((c) => c.id === String(cat._id))!;
}

export async function deleteInventoryCategory(
  context: TenantContext,
  categoryId: string
): Promise<void> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const cat = await requireTenantCategory(context.organizationId, categoryId);
  const itemCount = await InventoryItemModel.countDocuments(
    withTenantFilter(context.organizationId, { categoryId: cat._id })
  );
  if (itemCount > 0) {
    throw new ConflictError(
      `Cannot delete category "${cat.name}" while ${itemCount} inventory item(s) belong to it.`
    );
  }

  cat.deletedAt = new Date();
  cat.isActive = false;
  cat.updatedBy = new Types.ObjectId(context.userId);
  await cat.save();
}

// ============================================================================
// Inventory Items
// ============================================================================

async function hydrateItems(
  organizationId: string,
  docs: InventoryItemDocument[]
): Promise<InventoryItemDTO[]> {
  if (docs.length === 0) return [];
  const orgObjectId = new Types.ObjectId(organizationId);
  const itemIds = docs.map((d) => d._id);
  const categoryIds = Array.from(new Set(docs.map((d) => d.categoryId)));
  const warehouseIds = docs
    .map((d) => d.defaultWarehouseId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const supplierIds = docs
    .map((d) => d.preferredSupplierId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [cats, warehouses, suppliers, stockAgg] = await Promise.all([
    InventoryCategoryModel.find({
      _id: { $in: categoryIds },
      organizationId: orgObjectId,
    })
      .select("name")
      .lean(),
    warehouseIds.length > 0
      ? WarehouseModel.find({
          _id: { $in: warehouseIds },
          organizationId: orgObjectId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
    supplierIds.length > 0
      ? SupplierModel.find({
          _id: { $in: supplierIds },
          organizationId: orgObjectId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
    InventoryBatchModel.aggregate<{
      _id: Types.ObjectId;
      totalQty: number;
      totalValue: number;
      batchCount: number;
    }>([
      {
        $match: {
          organizationId: orgObjectId,
          itemId: { $in: itemIds },
          deletedAt: null,
          quantityOnHand: { $ne: 0 },
        },
      },
      {
        $group: {
          _id: "$itemId",
          totalQty: { $sum: "$quantityOnHand" },
          totalValue: { $sum: { $multiply: ["$quantityOnHand", "$unitCost"] } },
          batchCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const catMap = new Map(cats.map((c) => [String(c._id), c.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));
  const supMap = new Map(suppliers.map((s) => [String(s._id), s.name]));
  const stockMap = new Map(stockAgg.map((s) => [String(s._id), s]));

  return docs.map((doc) => {
    const agg = stockMap.get(String(doc._id));
    const totalQty = Number((agg?.totalQty ?? 0).toFixed(3));
    const isLowStock =
      doc.status === "active" && totalQty <= doc.minimumStockLevel;
    return {
      id: String(doc._id),
      organizationId: String(doc.organizationId),
      name: doc.name,
      sku: doc.sku,
      categoryId: String(doc.categoryId),
      categoryName: catMap.get(String(doc.categoryId)) ?? "Category",
      itemGroup: doc.itemGroup,
      unit: doc.unit,
      description: doc.description ?? null,
      minimumStockLevel: doc.minimumStockLevel,
      reorderQuantity: doc.reorderQuantity,
      defaultWarehouseId: doc.defaultWarehouseId
        ? String(doc.defaultWarehouseId)
        : null,
      defaultWarehouseName: doc.defaultWarehouseId
        ? (whMap.get(String(doc.defaultWarehouseId)) ?? null)
        : null,
      preferredSupplierId: doc.preferredSupplierId
        ? String(doc.preferredSupplierId)
        : null,
      preferredSupplierName: doc.preferredSupplierId
        ? (supMap.get(String(doc.preferredSupplierId)) ?? null)
        : null,
      standardUnitCost: doc.standardUnitCost,
      averageUnitCost: doc.averageUnitCost,
      currency: doc.currency,
      trackBatches: doc.trackBatches,
      trackExpiry: doc.trackExpiry,
      manufacturer: doc.manufacturer ?? null,
      activeIngredient: doc.activeIngredient ?? null,
      status: doc.status,
      totalQuantityOnHand: totalQty,
      totalValuation: Number((agg?.totalValue ?? 0).toFixed(2)),
      batchCount: agg?.batchCount ?? 0,
      isLowStock,
      notes: doc.notes ?? null,
      createdAt: doc.createdAt.toISOString(),
    };
  });
}

export async function listInventoryItems(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    categoryId?: string;
    itemGroup?: string;
    status?: string;
    lowStockOnly?: boolean;
  } = {}
): Promise<PaginatedResult<InventoryItemDTO>> {
  assertPermission(context.permissions, "inventory.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "name",
    "sku",
    "itemGroup",
    "createdAt",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.categoryId) {
    filter.categoryId = new Types.ObjectId(params.categoryId);
  }
  if (params.itemGroup) filter.itemGroup = params.itemGroup;
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { sku: { $regex: escaped, $options: "i" } },
      { activeIngredient: { $regex: escaped, $options: "i" } },
    ];
  }

  if (params.lowStockOnly) {
    const allDocs = await InventoryItemModel.find(filter)
      .sort(normalized.sortRecord)
      .lean();
    const hydratedAll = await hydrateItems(
      context.organizationId,
      allDocs as InventoryItemDocument[]
    );
    const lowStock = hydratedAll.filter((i) => i.isLowStock);
    return {
      items: lowStock.slice(
        normalized.skip,
        normalized.skip + normalized.limit
      ),
      meta: buildPaginationMeta(
        normalized.page,
        normalized.limit,
        lowStock.length
      ),
    };
  }

  const [docs, totalItems] = await Promise.all([
    InventoryItemModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    InventoryItemModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateItems(
      context.organizationId,
      docs as InventoryItemDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getInventoryItemById(
  context: TenantContext,
  itemId: string
): Promise<InventoryItemDTO> {
  assertPermission(context.permissions, "inventory.view");
  await connectToDatabase();

  const item = await requireTenantInventoryItem(context.organizationId, itemId);
  const [dto] = await hydrateItems(context.organizationId, [item]);
  return dto;
}

export async function createInventoryItem(
  context: TenantContext,
  input: InventoryItemPayloadInput
): Promise<InventoryItemDTO> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const dup = await InventoryItemModel.findOne(
    withTenantFilter(context.organizationId, { sku: input.sku })
  ).lean();
  if (dup) {
    throw new ConflictError(`SKU "${input.sku}" already exists`);
  }

  const category = await requireTenantCategory(
    context.organizationId,
    input.categoryId
  );

  if (input.defaultWarehouseId) {
    await requireTenantWarehouse(
      context.organizationId,
      input.defaultWarehouseId
    );
  }
  if (input.preferredSupplierId) {
    const sup = await SupplierModel.findOne({
      _id: new Types.ObjectId(input.preferredSupplierId),
      deletedAt: null,
    }).lean();
    if (!sup) throw new NotFoundError("Preferred supplier not found");
    assertRecordBelongsToTenant(sup.organizationId, context.organizationId);
  }

  const created = await InventoryItemModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    sku: input.sku,
    categoryId: category._id,
    itemGroup: category.itemGroup,
    unit: input.unit,
    description: input.description || null,
    minimumStockLevel: input.minimumStockLevel,
    reorderQuantity: input.reorderQuantity,
    defaultWarehouseId: input.defaultWarehouseId
      ? new Types.ObjectId(input.defaultWarehouseId)
      : null,
    preferredSupplierId: input.preferredSupplierId
      ? new Types.ObjectId(input.preferredSupplierId)
      : null,
    standardUnitCost: input.standardUnitCost,
    averageUnitCost: input.standardUnitCost,
    currency: input.currency,
    trackBatches: input.trackBatches,
    trackExpiry: input.trackExpiry,
    manufacturer: input.manufacturer || null,
    activeIngredient: input.activeIngredient || null,
    status: input.status,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "inventory_item.create",
    resourceType: "inventory",
    resourceId: String(created._id),
    metadata: { sku: created.sku, name: created.name },
  });

  return getInventoryItemById(context, String(created._id));
}

export async function updateInventoryItem(
  context: TenantContext,
  itemId: string,
  input: InventoryItemPayloadInput
): Promise<InventoryItemDTO> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const item = await requireTenantInventoryItem(context.organizationId, itemId);
  if (input.sku !== item.sku) {
    const dup = await InventoryItemModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: item._id },
        sku: input.sku,
      })
    ).lean();
    if (dup) {
      throw new ConflictError(`SKU "${input.sku}" already exists`);
    }
  }

  const category = await requireTenantCategory(
    context.organizationId,
    input.categoryId
  );

  if (input.defaultWarehouseId) {
    await requireTenantWarehouse(
      context.organizationId,
      input.defaultWarehouseId
    );
  }

  item.name = input.name.trim();
  item.sku = input.sku;
  item.categoryId = category._id;
  item.itemGroup = category.itemGroup;
  item.unit = input.unit;
  item.description = input.description || null;
  item.minimumStockLevel = input.minimumStockLevel;
  item.reorderQuantity = input.reorderQuantity;
  item.defaultWarehouseId = input.defaultWarehouseId
    ? new Types.ObjectId(input.defaultWarehouseId)
    : null;
  item.preferredSupplierId = input.preferredSupplierId
    ? new Types.ObjectId(input.preferredSupplierId)
    : null;
  item.standardUnitCost = input.standardUnitCost;
  item.currency = input.currency;
  item.trackBatches = input.trackBatches;
  item.trackExpiry = input.trackExpiry;
  item.manufacturer = input.manufacturer || null;
  item.activeIngredient = input.activeIngredient || null;
  item.status = input.status;
  item.notes = input.notes || null;
  item.updatedBy = new Types.ObjectId(context.userId);
  await item.save();

  return getInventoryItemById(context, String(item._id));
}

export async function deleteInventoryItem(
  context: TenantContext,
  itemId: string
): Promise<void> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const item = await requireTenantInventoryItem(context.organizationId, itemId);
  const [nonZeroBatchCount, openPoItemCount] = await Promise.all([
    InventoryBatchModel.countDocuments(
      withTenantFilter(context.organizationId, {
        itemId: item._id,
        quantityOnHand: { $ne: 0 },
      })
    ),
    PurchaseOrderItemModel.countDocuments(
      withTenantFilter(context.organizationId, {
        itemId: item._id,
      })
    ),
  ]);

  if (nonZeroBatchCount > 0) {
    throw new ConflictError(
      `Cannot delete "${item.name}" while ${nonZeroBatchCount} batch(es) still carry stock on hand.`
    );
  }
  if (openPoItemCount > 0) {
    throw new ConflictError(
      `Cannot delete "${item.name}" while referenced by purchase orders. Set status to discontinued instead.`
    );
  }

  item.deletedAt = new Date();
  item.status = "discontinued";
  item.updatedBy = new Types.ObjectId(context.userId);
  await item.save();
}

// ============================================================================
// Batches, Stock Movements & Reports
// ============================================================================

export async function listInventoryBatches(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    itemId?: string;
    warehouseId?: string;
    status?: string;
    expiringWithinDays?: number | null;
    includeDepleted?: boolean;
  } = {}
): Promise<PaginatedResult<InventoryBatchDTO>> {
  assertPermission(context.permissions, "inventory.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "expiryDate",
    "receivedAt",
    "quantityOnHand",
    "batchNumber",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.itemId) filter.itemId = new Types.ObjectId(params.itemId);
  if (params.warehouseId) {
    filter.warehouseId = new Types.ObjectId(params.warehouseId);
  }
  if (params.status) filter.status = params.status;
  if (!params.includeDepleted) {
    filter.quantityOnHand = { $ne: 0 };
  }
  if (params.expiringWithinDays != null) {
    const cutoff = new Date(
      Date.now() + params.expiringWithinDays * 24 * 60 * 60 * 1000
    );
    filter.expiryDate = { $ne: null, $lte: cutoff };
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { batchNumber: { $regex: escaped, $options: "i" } },
      { lotNumber: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    InventoryBatchModel.find(filter)
      .sort({ expiryDate: 1, receivedAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    InventoryBatchModel.countDocuments(filter),
  ]);

  if (docs.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const orgObjectId = new Types.ObjectId(context.organizationId);
  const itemIds = Array.from(new Set(docs.map((d) => d.itemId)));
  const whIds = Array.from(new Set(docs.map((d) => d.warehouseId)));
  const supIds = docs
    .map((d) => d.supplierId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [items, warehouses, suppliers] = await Promise.all([
    InventoryItemModel.find({ _id: { $in: itemIds }, organizationId: orgObjectId })
      .select("name sku itemGroup unit")
      .lean(),
    WarehouseModel.find({ _id: { $in: whIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    supIds.length > 0
      ? SupplierModel.find({ _id: { $in: supIds }, organizationId: orgObjectId })
          .select("name")
          .lean()
      : Promise.resolve([]),
  ]);

  const itemMap = new Map(items.map((i) => [String(i._id), i]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));
  const supMap = new Map(suppliers.map((s) => [String(s._id), s.name]));
  const nowMs = Date.now();

  return {
    items: (docs as InventoryBatchDocument[]).map((b) => {
      const it = itemMap.get(String(b.itemId));
      const daysUntilExpiry = b.expiryDate
        ? Math.ceil((b.expiryDate.getTime() - nowMs) / (24 * 60 * 60 * 1000))
        : null;
      return {
        id: String(b._id),
        itemId: String(b.itemId),
        itemName: it?.name ?? "Item",
        itemSku: it?.sku ?? "—",
        itemGroup: it?.itemGroup ?? "other",
        unit: it?.unit ?? "kg",
        warehouseId: String(b.warehouseId),
        warehouseName: whMap.get(String(b.warehouseId)) ?? "Warehouse",
        supplierId: b.supplierId ? String(b.supplierId) : null,
        supplierName: b.supplierId
          ? (supMap.get(String(b.supplierId)) ?? null)
          : null,
        batchNumber: b.batchNumber,
        lotNumber: b.lotNumber ?? null,
        expiryDate: b.expiryDate ? b.expiryDate.toISOString() : null,
        daysUntilExpiry,
        isExpired:
          b.expiryDate != null && b.expiryDate.getTime() < nowMs,
        receivedAt: b.receivedAt.toISOString(),
        unitCost: b.unitCost,
        quantityOnHand: Number(b.quantityOnHand.toFixed(3)),
        valuation: Number((b.quantityOnHand * b.unitCost).toFixed(2)),
        status: b.status,
      };
    }),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function listInventoryTransactions(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    itemId?: string;
    warehouseId?: string;
    transactionType?: string;
    cultivationCycleId?: string;
  } = {}
): Promise<PaginatedResult<InventoryTransactionDTO>> {
  assertPermission(context.permissions, "inventory.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["performedAt", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.itemId) filter.itemId = new Types.ObjectId(params.itemId);
  if (params.warehouseId) {
    filter.warehouseId = new Types.ObjectId(params.warehouseId);
  }
  if (params.transactionType) filter.transactionType = params.transactionType;
  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { transactionCode: { $regex: escaped, $options: "i" } },
      { referenceCode: { $regex: escaped, $options: "i" } },
      { reason: { $regex: escaped, $options: "i" } },
      { performedByName: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    InventoryTransactionModel.find(filter)
      .sort({ performedAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    InventoryTransactionModel.countDocuments(filter),
  ]);

  if (docs.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const orgObjectId = new Types.ObjectId(context.organizationId);
  const itemIds = Array.from(new Set(docs.map((d) => d.itemId)));
  const whIds = Array.from(
    new Set(
      docs
        .flatMap((d) => [d.warehouseId, d.targetWarehouseId])
        .filter((id): id is Types.ObjectId => Boolean(id))
    )
  );
  const batchIds = Array.from(new Set(docs.map((d) => d.batchId)));
  const cycleIds = docs
    .map((d) => d.cultivationCycleId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [items, warehouses, batches, cycles] = await Promise.all([
    InventoryItemModel.find({ _id: { $in: itemIds }, organizationId: orgObjectId })
      .select("name sku unit")
      .lean(),
    WarehouseModel.find({ _id: { $in: whIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    InventoryBatchModel.find({ _id: { $in: batchIds }, organizationId: orgObjectId })
      .select("batchNumber")
      .lean(),
    cycleIds.length > 0
      ? CultivationCycleModel.find({
          _id: { $in: cycleIds },
          organizationId: orgObjectId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
  ]);

  const itemMap = new Map(items.map((i) => [String(i._id), i]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));
  const batchMap = new Map(batches.map((b) => [String(b._id), b.batchNumber]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));

  return {
    items: (docs as InventoryTransactionDocument[]).map((t) => {
      const it = itemMap.get(String(t.itemId));
      return {
        id: String(t._id),
        transactionCode: t.transactionCode,
        transactionType: t.transactionType,
        itemId: String(t.itemId),
        itemName: it?.name ?? "Item",
        itemSku: it?.sku ?? "—",
        unit: it?.unit ?? "kg",
        warehouseId: String(t.warehouseId),
        warehouseName: whMap.get(String(t.warehouseId)) ?? "Warehouse",
        targetWarehouseId: t.targetWarehouseId
          ? String(t.targetWarehouseId)
          : null,
        targetWarehouseName: t.targetWarehouseId
          ? (whMap.get(String(t.targetWarehouseId)) ?? null)
          : null,
        batchId: String(t.batchId),
        batchNumber: batchMap.get(String(t.batchId)) ?? "BATCH",
        quantityDelta: t.quantityDelta,
        quantityAbs: t.quantityAbs,
        balanceBefore: t.balanceBefore,
        balanceAfter: t.balanceAfter,
        unitCost: t.unitCost,
        totalValue: t.totalValue,
        referenceType: t.referenceType,
        referenceCode: t.referenceCode ?? null,
        cultivationCycleId: t.cultivationCycleId
          ? String(t.cultivationCycleId)
          : null,
        cultivationCycleName: t.cultivationCycleId
          ? (cycleMap.get(String(t.cultivationCycleId)) ?? null)
          : null,
        reason: t.reason ?? null,
        notes: t.notes ?? null,
        performedByName: t.performedByName,
        performedAt: t.performedAt.toISOString(),
      };
    }),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getInventoryDashboardStats(
  context: TenantContext
): Promise<InventoryDashboardStats> {
  assertPermission(context.permissions, "inventory.view");
  await connectToDatabase();

  const [items, categoryCount, warehouses, batches, transactions, openPoCount, suppliers] =
    await Promise.all([
      InventoryItemModel.find(withTenantFilter(context.organizationId)).lean(),
      InventoryCategoryModel.countDocuments(
        withTenantFilter(context.organizationId)
      ),
      WarehouseModel.find(withTenantFilter(context.organizationId))
        .select("name")
        .lean(),
      InventoryBatchModel.find(
        withTenantFilter(context.organizationId, { quantityOnHand: { $ne: 0 } })
      ).lean(),
      InventoryTransactionModel.find(
        withTenantFilter(context.organizationId)
      )
        .select("transactionType totalValue")
        .lean(),
      PurchaseOrderModel.countDocuments(
        withTenantFilter(context.organizationId, {
          status: {
            $in: [
              "requisition_pending" as const,
              "approved" as const,
              "ordered" as const,
              "partially_received" as const,
            ],
          },
        })
      ),
      SupplierModel.find(withTenantFilter(context.organizationId))
        .select("outstandingBalance")
        .lean(),
    ]);

  const itemMap = new Map(items.map((i) => [String(i._id), i]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));

  let totalUnitsOnHand = 0;
  let totalValuation = 0;
  let expiringSoonCount = 0;
  let expiredBatchCount = 0;

  const nowMs = Date.now();
  const soonMs = nowMs + 60 * 24 * 60 * 60 * 1000;

  const itemQtyMap = new Map<string, number>();
  const itemValMap = new Map<string, number>();
  const whValMap = new Map<string, { valuation: number; batches: number }>();

  for (const b of batches) {
    totalUnitsOnHand += b.quantityOnHand;
    const val = b.quantityOnHand * b.unitCost;
    totalValuation += val;

    const iid = String(b.itemId);
    itemQtyMap.set(iid, (itemQtyMap.get(iid) ?? 0) + b.quantityOnHand);
    itemValMap.set(iid, (itemValMap.get(iid) ?? 0) + val);

    const wName = whMap.get(String(b.warehouseId)) ?? "Warehouse";
    const wEntry = whValMap.get(wName) ?? { valuation: 0, batches: 0 };
    wEntry.valuation += val;
    wEntry.batches += 1;
    whValMap.set(wName, wEntry);

    if (b.expiryDate && b.quantityOnHand > 0) {
      if (b.expiryDate.getTime() < nowMs) {
        expiredBatchCount += 1;
      } else if (b.expiryDate.getTime() <= soonMs) {
        expiringSoonCount += 1;
      }
    }
  }

  let lowStockCount = 0;
  const groupValMap = new Map<string, { valuation: number; itemCount: number }>();

  for (const it of items) {
    const qty = itemQtyMap.get(String(it._id)) ?? 0;
    const val = itemValMap.get(String(it._id)) ?? 0;
    if (it.status === "active" && qty <= it.minimumStockLevel) {
      lowStockCount += 1;
    }

    const gEntry = groupValMap.get(it.itemGroup) ?? {
      valuation: 0,
      itemCount: 0,
    };
    gEntry.valuation += val;
    gEntry.itemCount += 1;
    groupValMap.set(it.itemGroup, gEntry);
  }

  const txnMap = new Map<string, { count: number; totalValue: number }>();
  for (const t of transactions) {
    const entry = txnMap.get(t.transactionType) ?? { count: 0, totalValue: 0 };
    entry.count += 1;
    entry.totalValue += t.totalValue ?? 0;
    txnMap.set(t.transactionType, entry);
  }

  const totalSupplierPayables = suppliers.reduce(
    (sum, s) => sum + (s.outstandingBalance ?? 0),
    0
  );

  void itemMap;

  return {
    totalItems: items.length,
    activeItems: items.filter((i) => i.status === "active").length,
    totalCategories: categoryCount,
    totalWarehouses: warehouses.length,
    activeBatches: batches.length,
    totalUnitsOnHand: Number(totalUnitsOnHand.toFixed(2)),
    totalValuation: Number(totalValuation.toFixed(2)),
    lowStockCount,
    expiringSoonCount,
    expiredBatchCount,
    openPurchaseOrders: openPoCount,
    totalSupplierPayables: Number(totalSupplierPayables.toFixed(2)),
    valuationByGroup: Array.from(groupValMap.entries()).map(
      ([itemGroup, v]) => ({
        itemGroup,
        valuation: Number(v.valuation.toFixed(2)),
        itemCount: v.itemCount,
      })
    ),
    valuationByWarehouse: Array.from(whValMap.entries()).map(
      ([warehouseName, v]) => ({
        warehouseName,
        valuation: Number(v.valuation.toFixed(2)),
        batches: v.batches,
      })
    ),
    recentMovementsByType: Array.from(txnMap.entries()).map(
      ([transactionType, v]) => ({
        transactionType,
        count: v.count,
        totalValue: Number(v.totalValue.toFixed(2)),
      })
    ),
  };
}
