import { Types, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { InventoryItemModel } from "@/modules/inventory/models/inventory-item.model";
import {
  applyInventoryMovementTx,
  requireTenantInventoryItem,
} from "@/modules/inventory/services/stock-ledger.service";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import { requireTenantWarehouse } from "@/modules/warehouses/services/warehouse.service";
import type { PaginatedResult, PaginationParams } from "@/types";
import {
  GoodsReceiptModel,
  type GoodsReceiptDocument,
} from "../models/goods-receipt.model";
import {
  PurchaseOrderItemModel,
  type PurchaseOrderItemDocument,
} from "../models/purchase-order-item.model";
import {
  PurchaseOrderModel,
  type PurchaseOrderDocument,
} from "../models/purchase-order.model";
import { SupplierModel, type SupplierDocument } from "../models/supplier.model";
import type {
  GoodsReceiptPayloadInput,
  PurchaseOrderPayloadInput,
  PurchaseReturnPayloadInput,
  SupplierInvoicePayloadInput,
  SupplierPayloadInput,
  SupplierPaymentPayloadInput,
} from "../schemas/purchasing.schema";

export interface SupplierDTO {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  category: SupplierDocument["category"];
  status: SupplierDocument["status"];
  contactName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  taxId: string | null;
  paymentTerms: SupplierDocument["paymentTerms"];
  address: SupplierDocument["address"];
  outstandingBalance: number;
  purchaseOrderCount: number;
  totalSpend: number;
  notes: string | null;
  createdAt: string;
}

export interface PurchaseOrderItemDTO {
  id: string;
  purchaseOrderId: string;
  itemId: string;
  skuSnapshot: string;
  itemNameSnapshot: string;
  unitSnapshot: string;
  orderedQuantity: number;
  receivedQuantity: number;
  returnedQuantity: number;
  remainingQuantity: number;
  unitPrice: number;
  lineTotal: number;
  notes: string | null;
}

export interface PurchaseOrderDTO {
  id: string;
  organizationId: string;
  orderNumber: string;
  documentType: PurchaseOrderDocument["documentType"];
  status: PurchaseOrderDocument["status"];
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  requestedByName: string;
  approvedByName: string | null;
  approvedAt: string | null;
  orderDate: string;
  expectedDeliveryDate: string | null;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  invoicedAmount: number;
  paidAmount: number;
  returnedAmount: number;
  invoiceStatus: PurchaseOrderDocument["invoiceStatus"];
  items: PurchaseOrderItemDTO[];
  supplierInvoices: {
    id: string;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string | null;
    amount: number;
    notes: string | null;
    recordedByName: string;
  }[];
  payments: {
    id: string;
    paymentReference: string;
    paymentDate: string;
    amount: number;
    method: string;
    notes: string | null;
    recordedByName: string;
  }[];
  returns: {
    id: string;
    returnNumber: string;
    returnedAt: string;
    quantity: number;
    refundAmount: number;
    reason: string;
    recordedByName: string;
  }[];
  notes: string | null;
  createdAt: string;
}

export interface GoodsReceiptDTO {
  id: string;
  receiptNumber: string;
  purchaseOrderId: string;
  orderNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  receivedDate: string;
  receivedByName: string;
  deliveryNoteNumber: string | null;
  totalReceivedValue: number;
  items: {
    purchaseOrderItemId: string;
    itemId: string;
    itemNameSnapshot: string;
    quantityReceived: number;
    batchNumber: string;
    expiryDate: string | null;
    unitCost: number;
  }[];
  notes: string | null;
  createdAt: string;
}

async function resolveActorName(userId: string): Promise<string> {
  const user = await UserModel.findById(userId).select("name").lean();
  return user?.name ?? "Operator";
}

async function requireTenantSupplier(
  organizationId: string,
  supplierId: string
): Promise<HydratedDocument<SupplierDocument>> {
  const sup = await SupplierModel.findOne({
    _id: new Types.ObjectId(supplierId),
    deletedAt: null,
  });
  if (!sup) {
    throw new NotFoundError("Supplier not found");
  }
  assertRecordBelongsToTenant(sup.organizationId, organizationId);
  return sup;
}

async function requireTenantPurchaseOrder(
  organizationId: string,
  orderId: string
): Promise<HydratedDocument<PurchaseOrderDocument>> {
  const po = await PurchaseOrderModel.findOne({
    _id: new Types.ObjectId(orderId),
    deletedAt: null,
  });
  if (!po) {
    throw new NotFoundError("Purchase order not found");
  }
  assertRecordBelongsToTenant(po.organizationId, organizationId);
  return po;
}

// ============================================================================
// Suppliers
// ============================================================================

async function hydrateSuppliers(
  organizationId: string,
  docs: SupplierDocument[]
): Promise<SupplierDTO[]> {
  if (docs.length === 0) return [];
  const orgObjectId = new Types.ObjectId(organizationId);
  const supIds = docs.map((d) => d._id);

  const poAgg = await PurchaseOrderModel.aggregate<{
    _id: Types.ObjectId;
    poCount: number;
    totalSpend: number;
  }>([
    {
      $match: {
        organizationId: orgObjectId,
        supplierId: { $in: supIds },
        deletedAt: null,
        status: { $ne: "cancelled" },
      },
    },
    {
      $group: {
        _id: "$supplierId",
        poCount: { $sum: 1 },
        totalSpend: { $sum: "$totalAmount" },
      },
    },
  ]);

  const aggMap = new Map(poAgg.map((r) => [String(r._id), r]));

  return docs.map((doc) => {
    const agg = aggMap.get(String(doc._id));
    return {
      id: String(doc._id),
      organizationId: String(doc.organizationId),
      name: doc.name,
      code: doc.code,
      category: doc.category,
      status: doc.status,
      contactName: doc.contactName ?? null,
      email: doc.email ?? null,
      phone: doc.phone ?? null,
      website: doc.website ?? null,
      taxId: doc.taxId ?? null,
      paymentTerms: doc.paymentTerms,
      address: doc.address ?? {},
      outstandingBalance: Number((doc.outstandingBalance ?? 0).toFixed(2)),
      purchaseOrderCount: agg?.poCount ?? 0,
      totalSpend: Number((agg?.totalSpend ?? 0).toFixed(2)),
      notes: doc.notes ?? null,
      createdAt: doc.createdAt.toISOString(),
    };
  });
}

export async function listSuppliers(
  context: TenantContext,
  params: Partial<PaginationParams> & { category?: string; status?: string } = {}
): Promise<PaginatedResult<SupplierDTO>> {
  assertPermission(context.permissions, "purchasing.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["name", "code", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.category) filter.category = params.category;
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
      { contactName: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    SupplierModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    SupplierModel.countDocuments(filter),
  ]);

  return {
    items: await hydrateSuppliers(
      context.organizationId,
      docs as SupplierDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getSupplierById(
  context: TenantContext,
  supplierId: string
): Promise<SupplierDTO> {
  assertPermission(context.permissions, "purchasing.view");
  await connectToDatabase();

  const sup = await requireTenantSupplier(context.organizationId, supplierId);
  const [dto] = await hydrateSuppliers(context.organizationId, [sup]);
  return dto;
}

export async function createSupplier(
  context: TenantContext,
  input: SupplierPayloadInput
): Promise<SupplierDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const dup = await SupplierModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (dup) {
    throw new ConflictError(`Supplier code "${input.code}" already exists`);
  }

  const created = await SupplierModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    code: input.code,
    category: input.category,
    status: input.status,
    contactName: input.contactName || null,
    email: input.email || null,
    phone: input.phone || null,
    website: input.website || null,
    taxId: input.taxId || null,
    paymentTerms: input.paymentTerms,
    address: input.address ?? {},
    outstandingBalance: 0,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "supplier.create",
    resourceType: "supplier",
    resourceId: String(created._id),
    metadata: { code: created.code, name: created.name },
  });

  return getSupplierById(context, String(created._id));
}

export async function updateSupplier(
  context: TenantContext,
  supplierId: string,
  input: SupplierPayloadInput
): Promise<SupplierDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const sup = await requireTenantSupplier(context.organizationId, supplierId);
  if (input.code !== sup.code) {
    const dup = await SupplierModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: sup._id },
        code: input.code,
      })
    ).lean();
    if (dup) {
      throw new ConflictError(`Supplier code "${input.code}" already exists`);
    }
  }

  sup.name = input.name.trim();
  sup.code = input.code;
  sup.category = input.category;
  sup.status = input.status;
  sup.contactName = input.contactName || null;
  sup.email = input.email || null;
  sup.phone = input.phone || null;
  sup.website = input.website || null;
  sup.taxId = input.taxId || null;
  sup.paymentTerms = input.paymentTerms;
  sup.address = input.address ?? {};
  sup.notes = input.notes || null;
  sup.updatedBy = new Types.ObjectId(context.userId);
  await sup.save();

  return getSupplierById(context, String(sup._id));
}

export async function deleteSupplier(
  context: TenantContext,
  supplierId: string
): Promise<void> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const sup = await requireTenantSupplier(context.organizationId, supplierId);
  const poCount = await PurchaseOrderModel.countDocuments(
    withTenantFilter(context.organizationId, { supplierId: sup._id })
  );
  if (poCount > 0 || sup.outstandingBalance > 0) {
    throw new ConflictError(
      `Cannot delete supplier "${sup.name}" with ${poCount} purchase order(s) or outstanding balance ${sup.outstandingBalance.toFixed(2)}.`
    );
  }

  sup.deletedAt = new Date();
  sup.status = "inactive";
  sup.updatedBy = new Types.ObjectId(context.userId);
  await sup.save();
}

// ============================================================================
// Purchase Orders & Requisitions
// ============================================================================

async function hydratePurchaseOrders(
  organizationId: string,
  orders: PurchaseOrderDocument[]
): Promise<PurchaseOrderDTO[]> {
  if (orders.length === 0) return [];
  const orgObjectId = new Types.ObjectId(organizationId);
  const poIds = orders.map((o) => o._id);
  const supIds = Array.from(new Set(orders.map((o) => o.supplierId)));
  const whIds = Array.from(new Set(orders.map((o) => o.warehouseId)));

  const [suppliers, warehouses, lines] = await Promise.all([
    SupplierModel.find({ _id: { $in: supIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    WarehouseModel.find({ _id: { $in: whIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    PurchaseOrderItemModel.find({
      purchaseOrderId: { $in: poIds },
      organizationId: orgObjectId,
      deletedAt: null,
    }).lean(),
  ]);

  const supMap = new Map(suppliers.map((s) => [String(s._id), s.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));
  const linesMap = new Map<string, PurchaseOrderItemDTO[]>();

  for (const l of lines as PurchaseOrderItemDocument[]) {
    const pid = String(l.purchaseOrderId);
    const list = linesMap.get(pid) ?? [];
    list.push({
      id: String(l._id),
      purchaseOrderId: pid,
      itemId: String(l.itemId),
      skuSnapshot: l.skuSnapshot,
      itemNameSnapshot: l.itemNameSnapshot,
      unitSnapshot: l.unitSnapshot,
      orderedQuantity: l.orderedQuantity,
      receivedQuantity: l.receivedQuantity,
      returnedQuantity: l.returnedQuantity,
      remainingQuantity: Number(
        Math.max(0, l.orderedQuantity - l.receivedQuantity).toFixed(4)
      ),
      unitPrice: l.unitPrice,
      lineTotal: l.lineTotal,
      notes: l.notes ?? null,
    });
    linesMap.set(pid, list);
  }

  return orders.map((po) => ({
    id: String(po._id),
    organizationId: String(po.organizationId),
    orderNumber: po.orderNumber,
    documentType: po.documentType,
    status: po.status,
    supplierId: String(po.supplierId),
    supplierName: supMap.get(String(po.supplierId)) ?? "Supplier",
    warehouseId: String(po.warehouseId),
    warehouseName: whMap.get(String(po.warehouseId)) ?? "Warehouse",
    requestedByName: po.requestedByName,
    approvedByName: po.approvedByName ?? null,
    approvedAt: po.approvedAt ? po.approvedAt.toISOString() : null,
    orderDate: po.orderDate.toISOString(),
    expectedDeliveryDate: po.expectedDeliveryDate
      ? po.expectedDeliveryDate.toISOString()
      : null,
    subtotalAmount: po.subtotalAmount,
    taxAmount: po.taxAmount,
    totalAmount: po.totalAmount,
    invoicedAmount: po.invoicedAmount,
    paidAmount: po.paidAmount,
    returnedAmount: po.returnedAmount,
    invoiceStatus: po.invoiceStatus,
    items: linesMap.get(String(po._id)) ?? [],
    supplierInvoices: (po.supplierInvoices ?? []).map((inv) => ({
      id: String(inv._id ?? ""),
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.invoiceDate.toISOString(),
      dueDate: inv.dueDate ? inv.dueDate.toISOString() : null,
      amount: inv.amount,
      notes: inv.notes ?? null,
      recordedByName: inv.recordedByName,
    })),
    payments: (po.payments ?? []).map((pmt) => ({
      id: String(pmt._id ?? ""),
      paymentReference: pmt.paymentReference,
      paymentDate: pmt.paymentDate.toISOString(),
      amount: pmt.amount,
      method: pmt.method,
      notes: pmt.notes ?? null,
      recordedByName: pmt.recordedByName,
    })),
    returns: (po.returns ?? []).map((ret) => ({
      id: String(ret._id ?? ""),
      returnNumber: ret.returnNumber,
      returnedAt: ret.returnedAt.toISOString(),
      quantity: ret.quantity,
      refundAmount: ret.refundAmount,
      reason: ret.reason,
      recordedByName: ret.recordedByName,
    })),
    notes: po.notes ?? null,
    createdAt: po.createdAt.toISOString(),
  }));
}

export async function listPurchaseOrders(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    supplierId?: string;
    warehouseId?: string;
    documentType?: string;
    status?: string;
  } = {}
): Promise<PaginatedResult<PurchaseOrderDTO>> {
  assertPermission(context.permissions, "purchasing.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "orderDate",
    "createdAt",
    "totalAmount",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.supplierId) filter.supplierId = new Types.ObjectId(params.supplierId);
  if (params.warehouseId) {
    filter.warehouseId = new Types.ObjectId(params.warehouseId);
  }
  if (params.documentType) filter.documentType = params.documentType;
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { orderNumber: { $regex: escaped, $options: "i" } },
      { requestedByName: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    PurchaseOrderModel.find(filter)
      .sort({ orderDate: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    PurchaseOrderModel.countDocuments(filter),
  ]);

  return {
    items: await hydratePurchaseOrders(
      context.organizationId,
      docs as PurchaseOrderDocument[]
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getPurchaseOrderById(
  context: TenantContext,
  orderId: string
): Promise<PurchaseOrderDTO> {
  assertPermission(context.permissions, "purchasing.view");
  await connectToDatabase();

  const po = await requireTenantPurchaseOrder(context.organizationId, orderId);
  const [dto] = await hydratePurchaseOrders(context.organizationId, [po]);
  return dto;
}

export async function createPurchaseOrder(
  context: TenantContext,
  input: PurchaseOrderPayloadInput
): Promise<PurchaseOrderDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const dup = await PurchaseOrderModel.findOne(
    withTenantFilter(context.organizationId, { orderNumber: input.orderNumber })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Order number "${input.orderNumber}" already exists`
    );
  }

  const [supplier, warehouse] = await Promise.all([
    requireTenantSupplier(context.organizationId, input.supplierId),
    requireTenantWarehouse(context.organizationId, input.warehouseId),
  ]);

  const itemIds = Array.from(new Set(input.items.map((l) => l.itemId)));
  const items = await InventoryItemModel.find({
    _id: { $in: itemIds.map((id) => new Types.ObjectId(id)) },
    organizationId: new Types.ObjectId(context.organizationId),
    deletedAt: null,
  }).lean();
  const itemMap = new Map(items.map((i) => [String(i._id), i]));

  for (const line of input.items) {
    if (!itemMap.has(line.itemId)) {
      throw new NotFoundError(
        `Inventory item ${line.itemId} not found in organization`
      );
    }
  }

  const actorName = await resolveActorName(context.userId);
  let subtotalAmount = 0;
  for (const line of input.items) {
    subtotalAmount += line.orderedQuantity * line.unitPrice;
  }
  subtotalAmount = Number(subtotalAmount.toFixed(2));
  const totalAmount = Number((subtotalAmount + input.taxAmount).toFixed(2));

  const status =
    input.documentType === "requisition" && input.initialStatus === "ordered"
      ? "requisition_pending"
      : input.initialStatus;

  const created = await withTransaction(async (session) => {
    const [po] = await PurchaseOrderModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          orderNumber: input.orderNumber,
          documentType: input.documentType,
          status,
          supplierId: supplier._id,
          warehouseId: warehouse._id,
          requestedByUserId: new Types.ObjectId(context.userId),
          requestedByName: actorName,
          approvedByUserId:
            status === "ordered" ? new Types.ObjectId(context.userId) : null,
          approvedByName: status === "ordered" ? actorName : null,
          approvedAt: status === "ordered" ? new Date() : null,
          orderDate: input.orderDate,
          expectedDeliveryDate: input.expectedDeliveryDate ?? null,
          subtotalAmount,
          taxAmount: Number(input.taxAmount.toFixed(2)),
          totalAmount,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    const linePayloads = input.items.map((line) => {
      const it = itemMap.get(line.itemId)!;
      return {
        organizationId: new Types.ObjectId(context.organizationId),
        purchaseOrderId: po._id,
        itemId: it._id,
        skuSnapshot: it.sku,
        itemNameSnapshot: it.name,
        unitSnapshot: it.unit,
        orderedQuantity: line.orderedQuantity,
        receivedQuantity: 0,
        returnedQuantity: 0,
        unitPrice: line.unitPrice,
        lineTotal: Number((line.orderedQuantity * line.unitPrice).toFixed(2)),
        notes: line.notes || null,
        createdBy: new Types.ObjectId(context.userId),
        updatedBy: new Types.ObjectId(context.userId),
      };
    });

    await PurchaseOrderItemModel.create(
      linePayloads,
      session ? { session } : undefined
    );

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "purchase_order.create",
      resourceType: "procurement",
      resourceId: String(po._id),
      metadata: {
        orderNumber: po.orderNumber,
        documentType: po.documentType,
        status: po.status,
        totalAmount: po.totalAmount,
      },
      session: session ?? undefined,
    });

    return po;
  });

  return getPurchaseOrderById(context, String(created._id));
}

export async function approvePurchaseOrder(
  context: TenantContext,
  orderId: string
): Promise<PurchaseOrderDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const po = await requireTenantPurchaseOrder(context.organizationId, orderId);
  if (
    po.status !== "draft" &&
    po.status !== "requisition_pending" &&
    po.status !== "approved"
  ) {
    throw new ConflictError(
      `Cannot approve or dispatch order in "${po.status}" status`
    );
  }

  const actorName = await resolveActorName(context.userId);
  po.documentType = "purchase_order";
  po.status = "ordered";
  po.approvedByUserId = new Types.ObjectId(context.userId);
  po.approvedByName = actorName;
  po.approvedAt = new Date();
  po.updatedBy = new Types.ObjectId(context.userId);
  await po.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "purchase_order.approve",
    resourceType: "procurement",
    resourceId: String(po._id),
    metadata: { orderNumber: po.orderNumber },
  });

  return getPurchaseOrderById(context, String(po._id));
}

export async function cancelPurchaseOrder(
  context: TenantContext,
  orderId: string
): Promise<PurchaseOrderDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const po = await requireTenantPurchaseOrder(context.organizationId, orderId);
  if (
    po.status === "partially_received" ||
    po.status === "received" ||
    po.status === "closed"
  ) {
    throw new ConflictError(
      "Cannot cancel a purchase order that has already received goods"
    );
  }

  po.status = "cancelled";
  po.updatedBy = new Types.ObjectId(context.userId);
  await po.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "purchase_order.cancel",
    resourceType: "procurement",
    resourceId: String(po._id),
    metadata: { orderNumber: po.orderNumber },
  });

  return getPurchaseOrderById(context, String(po._id));
}

// ============================================================================
// Goods Receipt (Atomic Stock-In & PO Receiving)
// ============================================================================

export async function createGoodsReceipt(
  context: TenantContext,
  input: GoodsReceiptPayloadInput
): Promise<GoodsReceiptDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const dup = await GoodsReceiptModel.findOne(
    withTenantFilter(context.organizationId, {
      receiptNumber: input.receiptNumber,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(
      `Goods receipt "${input.receiptNumber}" already exists`
    );
  }

  const po = await requireTenantPurchaseOrder(
    context.organizationId,
    input.purchaseOrderId
  );

  if (
    po.status !== "ordered" &&
    po.status !== "approved" &&
    po.status !== "partially_received"
  ) {
    throw new ConflictError(
      `Purchase order "${po.orderNumber}" cannot receive goods while in "${po.status}" status`
    );
  }

  const poLines = await PurchaseOrderItemModel.find(
    withTenantFilter(context.organizationId, { purchaseOrderId: po._id })
  );
  const lineMap = new Map(poLines.map((l) => [String(l._id), l]));
  const actorName = await resolveActorName(context.userId);

  const receiptId = new Types.ObjectId();

  const createdReceipt = await withTransaction(async (session) => {
    const grnLines: GoodsReceiptDocument["items"] = [];
    let totalReceivedValue = 0;

    for (const lineInput of input.items) {
      const poLine = lineMap.get(lineInput.purchaseOrderItemId);
      if (!poLine) {
        throw new NotFoundError("Purchase order line item not found");
      }

      const remaining = poLine.orderedQuantity - poLine.receivedQuantity;
      if (lineInput.quantityReceived > remaining + 1e-6) {
        throw new ConflictError(
          `Cannot receive ${lineInput.quantityReceived} of "${poLine.itemNameSnapshot}" — only ${remaining} remaining on order`
        );
      }

      const effectiveCost =
        lineInput.unitCost != null ? lineInput.unitCost : poLine.unitPrice;

      const moveRes = await applyInventoryMovementTx({
        context,
        transactionType: "goods_receipt",
        itemId: String(poLine.itemId),
        warehouseId: String(po.warehouseId),
        batchNumber: lineInput.batchNumber,
        expiryDate: lineInput.expiryDate ?? null,
        supplierId: String(po.supplierId),
        purchaseOrderId: String(po._id),
        goodsReceiptId: String(receiptId),
        quantity: lineInput.quantityReceived,
        unitCost: effectiveCost,
        referenceType: "goods_receipt",
        referenceId: String(receiptId),
        referenceCode: input.receiptNumber,
        reason: `Goods receipt against PO ${po.orderNumber}`,
        notes: input.notes,
        performedAt: input.receivedDate,
        actorName,
        session,
      });

      poLine.receivedQuantity = Number(
        (poLine.receivedQuantity + lineInput.quantityReceived).toFixed(4)
      );
      poLine.updatedBy = new Types.ObjectId(context.userId);
      await poLine.save(session ? { session } : undefined);

      totalReceivedValue += moveRes.totalValueMoved;

      grnLines.push({
        purchaseOrderItemId: poLine._id,
        itemId: poLine.itemId,
        itemNameSnapshot: poLine.itemNameSnapshot,
        quantityReceived: lineInput.quantityReceived,
        batchNumber: lineInput.batchNumber,
        expiryDate: lineInput.expiryDate ?? null,
        unitCost: effectiveCost,
        inventoryBatchId: moveRes.batchesAffected[0]._id,
        inventoryTransactionId: moveRes.transactions[0]._id,
      });
    }

    const [grnDoc] = await GoodsReceiptModel.create(
      [
        {
          _id: receiptId,
          organizationId: new Types.ObjectId(context.organizationId),
          receiptNumber: input.receiptNumber,
          purchaseOrderId: po._id,
          supplierId: po.supplierId,
          warehouseId: po.warehouseId,
          receivedDate: input.receivedDate,
          receivedByUserId: new Types.ObjectId(context.userId),
          receivedByName: actorName,
          deliveryNoteNumber: input.deliveryNoteNumber || null,
          status: "posted",
          items: grnLines,
          totalReceivedValue: Number(totalReceivedValue.toFixed(2)),
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    const allReceived = poLines.every(
      (l) => l.receivedQuantity + 1e-6 >= l.orderedQuantity
    );
    po.status = allReceived ? "received" : "partially_received";
    po.updatedBy = new Types.ObjectId(context.userId);
    await po.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "goods_receipt.create",
      resourceType: "procurement",
      resourceId: String(grnDoc._id),
      metadata: {
        receiptNumber: grnDoc.receiptNumber,
        purchaseOrderId: String(po._id),
        totalReceivedValue: grnDoc.totalReceivedValue,
      },
      session: session ?? undefined,
    });

    return grnDoc;
  });

  const list = await listGoodsReceipts(context, {
    purchaseOrderId: String(po._id),
    limit: 50,
  });
  return list.items.find((g) => g.id === String(createdReceipt._id))!;
}

export async function listGoodsReceipts(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    purchaseOrderId?: string;
    supplierId?: string;
    warehouseId?: string;
  } = {}
): Promise<PaginatedResult<GoodsReceiptDTO>> {
  assertPermission(context.permissions, "purchasing.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["receivedDate", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.purchaseOrderId) {
    filter.purchaseOrderId = new Types.ObjectId(params.purchaseOrderId);
  }
  if (params.supplierId) filter.supplierId = new Types.ObjectId(params.supplierId);
  if (params.warehouseId) {
    filter.warehouseId = new Types.ObjectId(params.warehouseId);
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { receiptNumber: { $regex: escaped, $options: "i" } },
      { deliveryNoteNumber: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    GoodsReceiptModel.find(filter)
      .sort({ receivedDate: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    GoodsReceiptModel.countDocuments(filter),
  ]);

  if (docs.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const orgObjectId = new Types.ObjectId(context.organizationId);
  const poIds = Array.from(new Set(docs.map((d) => d.purchaseOrderId)));
  const supIds = Array.from(new Set(docs.map((d) => d.supplierId)));
  const whIds = Array.from(new Set(docs.map((d) => d.warehouseId)));

  const [pos, suppliers, warehouses] = await Promise.all([
    PurchaseOrderModel.find({ _id: { $in: poIds }, organizationId: orgObjectId })
      .select("orderNumber")
      .lean(),
    SupplierModel.find({ _id: { $in: supIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
    WarehouseModel.find({ _id: { $in: whIds }, organizationId: orgObjectId })
      .select("name")
      .lean(),
  ]);

  const poMap = new Map(pos.map((p) => [String(p._id), p.orderNumber]));
  const supMap = new Map(suppliers.map((s) => [String(s._id), s.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));

  return {
    items: (docs as GoodsReceiptDocument[]).map((grn) => ({
      id: String(grn._id),
      receiptNumber: grn.receiptNumber,
      purchaseOrderId: String(grn.purchaseOrderId),
      orderNumber: poMap.get(String(grn.purchaseOrderId)) ?? "PO",
      supplierId: String(grn.supplierId),
      supplierName: supMap.get(String(grn.supplierId)) ?? "Supplier",
      warehouseId: String(grn.warehouseId),
      warehouseName: whMap.get(String(grn.warehouseId)) ?? "Warehouse",
      receivedDate: grn.receivedDate.toISOString(),
      receivedByName: grn.receivedByName,
      deliveryNoteNumber: grn.deliveryNoteNumber ?? null,
      totalReceivedValue: grn.totalReceivedValue,
      items: grn.items.map((l) => ({
        purchaseOrderItemId: String(l.purchaseOrderItemId),
        itemId: String(l.itemId),
        itemNameSnapshot: l.itemNameSnapshot,
        quantityReceived: l.quantityReceived,
        batchNumber: l.batchNumber,
        expiryDate: l.expiryDate ? l.expiryDate.toISOString() : null,
        unitCost: l.unitCost,
      })),
      notes: grn.notes ?? null,
      createdAt: grn.createdAt.toISOString(),
    })),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

// ============================================================================
// Supplier Invoices, Payments & Purchase Returns
// ============================================================================

export async function recordSupplierInvoice(
  context: TenantContext,
  orderId: string,
  input: SupplierInvoicePayloadInput
): Promise<PurchaseOrderDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const po = await requireTenantPurchaseOrder(context.organizationId, orderId);
  if (po.status === "cancelled") {
    throw new ConflictError("Cannot invoice a cancelled purchase order");
  }

  const supplier = await requireTenantSupplier(
    context.organizationId,
    String(po.supplierId)
  );
  const actorName = await resolveActorName(context.userId);

  await withTransaction(async (session) => {
    po.supplierInvoices.push({
      invoiceNumber: input.invoiceNumber.trim(),
      invoiceDate: input.invoiceDate,
      dueDate: input.dueDate ?? null,
      amount: Number(input.amount.toFixed(2)),
      notes: input.notes || null,
      recordedAt: new Date(),
      recordedByName: actorName,
    });
    po.invoicedAmount = Number((po.invoicedAmount + input.amount).toFixed(2));
    po.invoiceStatus =
      po.paidAmount >= po.invoicedAmount && po.invoicedAmount > 0
        ? "paid"
        : po.invoicedAmount >= po.totalAmount
          ? "invoiced"
          : "partially_invoiced";
    po.updatedBy = new Types.ObjectId(context.userId);
    await po.save(session ? { session } : undefined);

    supplier.outstandingBalance = Number(
      (supplier.outstandingBalance + input.amount).toFixed(2)
    );
    supplier.updatedBy = new Types.ObjectId(context.userId);
    await supplier.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "supplier_invoice.record",
      resourceType: "procurement",
      resourceId: String(po._id),
      metadata: {
        invoiceNumber: input.invoiceNumber,
        amount: input.amount,
      },
      session: session ?? undefined,
    });
  });

  return getPurchaseOrderById(context, String(po._id));
}

export async function recordSupplierPayment(
  context: TenantContext,
  orderId: string,
  input: SupplierPaymentPayloadInput
): Promise<PurchaseOrderDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const po = await requireTenantPurchaseOrder(context.organizationId, orderId);
  const supplier = await requireTenantSupplier(
    context.organizationId,
    String(po.supplierId)
  );
  const actorName = await resolveActorName(context.userId);

  if (input.amount > supplier.outstandingBalance + 0.01 && po.invoicedAmount > 0) {
    throw new ValidationError(
      `Payment amount (${input.amount.toFixed(2)}) exceeds supplier outstanding balance (${supplier.outstandingBalance.toFixed(2)})`
    );
  }

  await withTransaction(async (session) => {
    po.payments.push({
      paymentReference: input.paymentReference.trim(),
      paymentDate: input.paymentDate,
      amount: Number(input.amount.toFixed(2)),
      method: input.method,
      notes: input.notes || null,
      recordedAt: new Date(),
      recordedByName: actorName,
    });
    po.paidAmount = Number((po.paidAmount + input.amount).toFixed(2));
    if (po.invoicedAmount > 0 && po.paidAmount >= po.invoicedAmount - 0.01) {
      po.invoiceStatus = "paid";
    }
    po.updatedBy = new Types.ObjectId(context.userId);
    await po.save(session ? { session } : undefined);

    supplier.outstandingBalance = Number(
      Math.max(0, supplier.outstandingBalance - input.amount).toFixed(2)
    );
    supplier.updatedBy = new Types.ObjectId(context.userId);
    await supplier.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "supplier_payment.record",
      resourceType: "procurement",
      resourceId: String(po._id),
      metadata: {
        paymentReference: input.paymentReference,
        amount: input.amount,
      },
      session: session ?? undefined,
    });
  });

  return getPurchaseOrderById(context, String(po._id));
}

export async function recordPurchaseReturn(
  context: TenantContext,
  orderId: string,
  input: PurchaseReturnPayloadInput
): Promise<PurchaseOrderDTO> {
  assertPermission(context.permissions, "purchasing.manage");
  await connectToDatabase();

  const po = await requireTenantPurchaseOrder(context.organizationId, orderId);
  const poLine = await PurchaseOrderItemModel.findOne({
    _id: new Types.ObjectId(input.purchaseOrderItemId),
    purchaseOrderId: po._id,
    organizationId: new Types.ObjectId(context.organizationId),
    deletedAt: null,
  });
  if (!poLine) {
    throw new NotFoundError("Purchase order line item not found");
  }

  const returnableQty = poLine.receivedQuantity - poLine.returnedQuantity;
  if (input.quantity > returnableQty + 1e-6) {
    throw new ConflictError(
      `Cannot return ${input.quantity} of "${poLine.itemNameSnapshot}" — only ${returnableQty} received units are eligible for return`
    );
  }

  await requireTenantInventoryItem(context.organizationId, String(poLine.itemId));
  const supplier = await requireTenantSupplier(
    context.organizationId,
    String(po.supplierId)
  );
  const actorName = await resolveActorName(context.userId);

  await withTransaction(async (session) => {
    await applyInventoryMovementTx({
      context,
      transactionType: "purchase_return",
      itemId: String(poLine.itemId),
      warehouseId: String(po.warehouseId),
      batchId: input.batchId ?? null,
      quantity: input.quantity,
      referenceType: "purchase_order",
      referenceId: String(po._id),
      referenceCode: input.returnNumber,
      reason: `Purchase return (${input.returnNumber}): ${input.reason}`,
      actorName,
      session,
    });

    poLine.returnedQuantity = Number(
      (poLine.returnedQuantity + input.quantity).toFixed(4)
    );
    poLine.updatedBy = new Types.ObjectId(context.userId);
    await poLine.save(session ? { session } : undefined);

    po.returns.push({
      returnNumber: input.returnNumber,
      returnedAt: new Date(),
      itemId: poLine.itemId,
      warehouseId: po.warehouseId,
      batchId: input.batchId ? new Types.ObjectId(input.batchId) : null,
      quantity: input.quantity,
      refundAmount: Number(input.refundAmount.toFixed(2)),
      reason: input.reason.trim(),
      recordedByName: actorName,
    });
    po.returnedAmount = Number(
      (po.returnedAmount + input.refundAmount).toFixed(2)
    );
    po.updatedBy = new Types.ObjectId(context.userId);
    await po.save(session ? { session } : undefined);

    if (input.refundAmount > 0 && supplier.outstandingBalance > 0) {
      supplier.outstandingBalance = Number(
        Math.max(0, supplier.outstandingBalance - input.refundAmount).toFixed(2)
      );
      supplier.updatedBy = new Types.ObjectId(context.userId);
      await supplier.save(session ? { session } : undefined);
    }

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "purchase_return.create",
      resourceType: "procurement",
      resourceId: String(po._id),
      metadata: {
        returnNumber: input.returnNumber,
        quantity: input.quantity,
        refundAmount: input.refundAmount,
      },
      session: session ?? undefined,
    });
  });

  return getPurchaseOrderById(context, String(po._id));
}
