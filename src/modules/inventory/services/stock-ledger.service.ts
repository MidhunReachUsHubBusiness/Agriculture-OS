import crypto from "node:crypto";
import { Types, type ClientSession, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { requireTenantWarehouse } from "@/modules/warehouses/services/warehouse.service";
import type {
  InventoryReferenceType,
  InventoryTransactionType,
} from "../constants/inventory.constants";
import {
  InventoryBatchModel,
  type InventoryBatchDocument,
} from "../models/inventory-batch.model";
import {
  InventoryItemModel,
  type InventoryItemDocument,
} from "../models/inventory-item.model";
import {
  InventoryTransactionModel,
  type InventoryTransactionDocument,
} from "../models/inventory-transaction.model";
import type {
  StockMovementPayloadInput,
  StockTransferPayloadInput,
} from "../schemas/inventory.schema";

export async function requireTenantInventoryItem(
  organizationId: string,
  itemId: string
): Promise<HydratedDocument<InventoryItemDocument>> {
  const item = await InventoryItemModel.findOne({
    _id: new Types.ObjectId(itemId),
    deletedAt: null,
  });
  if (!item) {
    throw new NotFoundError("Inventory item not found");
  }
  assertRecordBelongsToTenant(item.organizationId, organizationId);
  return item;
}

async function resolveActorName(userId: string): Promise<string> {
  const user = await UserModel.findById(userId).select("name").lean();
  return user?.name ?? "Operator";
}

function makeTxnCode(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;
}

async function refreshItemAverageCostTx(
  organizationId: string,
  item: HydratedDocument<InventoryItemDocument>,
  actorUserId: string,
  session: ClientSession | null
): Promise<void> {
  const aggQuery = InventoryBatchModel.aggregate<{
    totalQty: number;
    totalValue: number;
  }>([
    {
      $match: {
        organizationId: new Types.ObjectId(organizationId),
        itemId: item._id,
        deletedAt: null,
        quantityOnHand: { $gt: 0 },
      },
    },
    {
      $group: {
        _id: null,
        totalQty: { $sum: "$quantityOnHand" },
        totalValue: { $sum: { $multiply: ["$quantityOnHand", "$unitCost"] } },
      },
    },
  ]);
  if (session) aggQuery.session(session);
  const agg = await aggQuery;

  const row = agg[0];
  if (row && row.totalQty > 0) {
    item.averageUnitCost = Number((row.totalValue / row.totalQty).toFixed(4));
    item.updatedBy = new Types.ObjectId(actorUserId);
    await item.save(session ? { session } : undefined);
  }
}

export interface InternalStockMovementParams {
  context: TenantContext;
  transactionType: InventoryTransactionType;
  itemId: string;
  warehouseId: string;
  batchId?: string | null;
  batchNumber?: string | null;
  lotNumber?: string | null;
  expiryDate?: Date | null;
  manufacturingDate?: Date | null;
  supplierId?: string | null;
  purchaseOrderId?: string | null;
  goodsReceiptId?: string | null;
  quantity: number;
  unitCost?: number | null;
  referenceType: InventoryReferenceType;
  referenceId?: string | null;
  referenceCode?: string | null;
  targetWarehouseId?: string | null;
  cultivationCycleId?: string | null;
  cultivationActivityId?: string | null;
  farmId?: string | null;
  plotId?: string | null;
  reason?: string | null;
  notes?: string | null;
  performedAt?: Date | null;
  actorName?: string;
  session?: ClientSession | null;
}

export interface MovementExecutionResult {
  transactions: HydratedDocument<InventoryTransactionDocument>[];
  batchesAffected: HydratedDocument<InventoryBatchDocument>[];
  totalQuantityMoved: number;
  totalValueMoved: number;
}

const POSITIVE_MOVEMENT_TYPES = new Set<InventoryTransactionType>([
  "stock_in",
  "adjustment_in",
  "transfer_in",
  "goods_receipt",
  "harvest_intake",
  "sales_return",
]);

/**
 * Core atomic stock ledger engine.
 * Every stock balance change MUST execute through this function inside a MongoDB
 * transaction so InventoryBatch.quantityOnHand and InventoryTransaction remain
 * strictly consistent and policy-checked.
 */
export async function applyInventoryMovementTx(
  params: InternalStockMovementParams
): Promise<MovementExecutionResult> {
  const { context } = params;
  const session = params.session ?? null;
  if (params.quantity <= 0) {
    throw new ValidationError("Stock movement quantity must be greater than 0");
  }

  const [item, warehouse, org] = await Promise.all([
    requireTenantInventoryItem(context.organizationId, params.itemId),
    requireTenantWarehouse(context.organizationId, params.warehouseId),
    OrganizationModel.findById(context.organizationId)
      .select("preferences.allowNegativeInventory")
      .lean(),
  ]);

  const allowNegativeInventory =
    org?.preferences?.allowNegativeInventory ?? false;
  const actorName = params.actorName ?? (await resolveActorName(context.userId));
  const performedAt = params.performedAt ?? new Date();
  const isPositive = POSITIVE_MOVEMENT_TYPES.has(params.transactionType);

  if (isPositive) {
    const resolvedBatchNo = (
      params.batchNumber?.trim() ||
      (item.trackBatches
        ? `B-${performedAt.toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
            .randomBytes(2)
            .toString("hex")
            .toUpperCase()}`
        : `STD-${warehouse.code}`)
    ).toUpperCase();

    const effectiveUnitCost =
      params.unitCost != null ? params.unitCost : item.standardUnitCost;

    const batchQuery = params.batchId
      ? InventoryBatchModel.findOne({
          _id: new Types.ObjectId(params.batchId),
          deletedAt: null,
        })
      : InventoryBatchModel.findOne({
          organizationId: new Types.ObjectId(context.organizationId),
          itemId: item._id,
          warehouseId: warehouse._id,
          batchNumber: resolvedBatchNo,
          deletedAt: null,
        });
    if (session) batchQuery.session(session);
    let batch = await batchQuery;

    let balanceBefore = 0;
    if (batch) {
      assertRecordBelongsToTenant(batch.organizationId, context.organizationId);
      balanceBefore = batch.quantityOnHand;
      batch.quantityOnHand = Number(
        (batch.quantityOnHand + params.quantity).toFixed(4)
      );
      if (params.unitCost != null) {
        const totalBefore = Math.max(0, balanceBefore) * batch.unitCost;
        const totalAdded = params.quantity * params.unitCost;
        const denom = Math.max(params.quantity, batch.quantityOnHand);
        batch.unitCost =
          denom > 0 ? Number(((totalBefore + totalAdded) / denom).toFixed(4)) : params.unitCost;
      }
      if (params.expiryDate) batch.expiryDate = params.expiryDate;
      if (batch.status === "depleted" && batch.quantityOnHand > 0) {
        batch.status = "available";
      }
      batch.updatedBy = new Types.ObjectId(context.userId);
      await batch.save(session ? { session } : undefined);
    } else {
      const [createdBatch] = await InventoryBatchModel.create(
        [
          {
            organizationId: new Types.ObjectId(context.organizationId),
            itemId: item._id,
            warehouseId: warehouse._id,
            supplierId: params.supplierId
              ? new Types.ObjectId(params.supplierId)
              : null,
            purchaseOrderId: params.purchaseOrderId
              ? new Types.ObjectId(params.purchaseOrderId)
              : null,
            goodsReceiptId: params.goodsReceiptId
              ? new Types.ObjectId(params.goodsReceiptId)
              : null,
            batchNumber: resolvedBatchNo,
            lotNumber: params.lotNumber?.trim().toUpperCase() || null,
            manufacturingDate: params.manufacturingDate ?? null,
            expiryDate: params.expiryDate ?? null,
            receivedAt: performedAt,
            unitCost: effectiveUnitCost,
            quantityOnHand: Number(params.quantity.toFixed(4)),
            status: "available",
            notes: params.notes || null,
            createdBy: new Types.ObjectId(context.userId),
            updatedBy: new Types.ObjectId(context.userId),
          },
        ],
        session ? { session } : undefined
      );
      batch = createdBatch;
    }

    const totalValue = Number((params.quantity * effectiveUnitCost).toFixed(2));
    const [txn] = await InventoryTransactionModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          transactionCode: makeTxnCode("INV-IN"),
          transactionType: params.transactionType,
          itemId: item._id,
          warehouseId: warehouse._id,
          targetWarehouseId: params.targetWarehouseId
            ? new Types.ObjectId(params.targetWarehouseId)
            : null,
          batchId: batch._id,
          quantityDelta: Number(params.quantity.toFixed(4)),
          quantityAbs: Number(params.quantity.toFixed(4)),
          balanceBefore,
          balanceAfter: batch.quantityOnHand,
          unitCost: effectiveUnitCost,
          totalValue,
          referenceType: params.referenceType,
          referenceId: params.referenceId
            ? new Types.ObjectId(params.referenceId)
            : null,
          referenceCode: params.referenceCode || null,
          reason: params.reason || null,
          notes: params.notes || null,
          performedByUserId: new Types.ObjectId(context.userId),
          performedByName: actorName,
          performedAt,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    await refreshItemAverageCostTx(
      context.organizationId,
      item,
      context.userId,
      session
    );

    return {
      transactions: [txn],
      batchesAffected: [batch],
      totalQuantityMoved: params.quantity,
      totalValueMoved: totalValue,
    };
  }

  // Negative movement (stock_out, adjustment_out, transfer_out, cultivation_consumption, purchase_return)
  const transactions: HydratedDocument<InventoryTransactionDocument>[] = [];
  const batchesAffected: HydratedDocument<InventoryBatchDocument>[] = [];
  let remainingToDeduct = params.quantity;
  let totalValueMoved = 0;

  if (params.batchId) {
    const batchQuery = InventoryBatchModel.findOne({
      _id: new Types.ObjectId(params.batchId),
      deletedAt: null,
    });
    if (session) batchQuery.session(session);
    const batch = await batchQuery;
    if (!batch) {
      throw new NotFoundError("Selected inventory batch not found");
    }
    assertRecordBelongsToTenant(batch.organizationId, context.organizationId);
    if (
      String(batch.itemId) !== String(item._id) ||
      String(batch.warehouseId) !== String(warehouse._id)
    ) {
      throw new ValidationError(
        "Selected batch does not belong to the chosen item and warehouse"
      );
    }

    if (!allowNegativeInventory && batch.quantityOnHand + 1e-6 < remainingToDeduct) {
      throw new ConflictError(
        `Insufficient stock in batch ${batch.batchNumber}: available ${batch.quantityOnHand} ${item.unit}, requested ${remainingToDeduct} ${item.unit}`
      );
    }

    const before = batch.quantityOnHand;
    batch.quantityOnHand = Number((before - remainingToDeduct).toFixed(4));
    if (batch.quantityOnHand === 0) {
      batch.status = "depleted";
    }
    batch.updatedBy = new Types.ObjectId(context.userId);
    await batch.save(session ? { session } : undefined);

    const lineValue = Number((remainingToDeduct * batch.unitCost).toFixed(2));
    totalValueMoved += lineValue;

    const [txn] = await InventoryTransactionModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          transactionCode: makeTxnCode("INV-OUT"),
          transactionType: params.transactionType,
          itemId: item._id,
          warehouseId: warehouse._id,
          targetWarehouseId: params.targetWarehouseId
            ? new Types.ObjectId(params.targetWarehouseId)
            : null,
          batchId: batch._id,
          quantityDelta: Number((-remainingToDeduct).toFixed(4)),
          quantityAbs: Number(remainingToDeduct.toFixed(4)),
          balanceBefore: before,
          balanceAfter: batch.quantityOnHand,
          unitCost: batch.unitCost,
          totalValue: lineValue,
          referenceType: params.referenceType,
          referenceId: params.referenceId
            ? new Types.ObjectId(params.referenceId)
            : null,
          referenceCode: params.referenceCode || null,
          cultivationCycleId: params.cultivationCycleId
            ? new Types.ObjectId(params.cultivationCycleId)
            : null,
          cultivationActivityId: params.cultivationActivityId
            ? new Types.ObjectId(params.cultivationActivityId)
            : null,
          farmId: params.farmId ? new Types.ObjectId(params.farmId) : null,
          plotId: params.plotId ? new Types.ObjectId(params.plotId) : null,
          reason: params.reason || null,
          notes: params.notes || null,
          performedByUserId: new Types.ObjectId(context.userId),
          performedByName: actorName,
          performedAt,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    transactions.push(txn);
    batchesAffected.push(batch);
  } else {
    // FEFO / FIFO allocation across warehouse batches
    const candidateQuery = InventoryBatchModel.find({
      organizationId: new Types.ObjectId(context.organizationId),
      itemId: item._id,
      warehouseId: warehouse._id,
      deletedAt: null,
      status: { $ne: "quarantined" },
      ...(allowNegativeInventory ? {} : { quantityOnHand: { $gt: 0 } }),
    }).sort({ expiryDate: 1, receivedAt: 1 });
    if (session) candidateQuery.session(session);
    const candidateBatches = await candidateQuery;

    const totalAvailable = candidateBatches.reduce(
      (sum, b) => sum + Math.max(0, b.quantityOnHand),
      0
    );

    if (!allowNegativeInventory && totalAvailable + 1e-6 < remainingToDeduct) {
      throw new ConflictError(
        `Insufficient stock of "${item.name}" in "${warehouse.name}": available ${totalAvailable} ${item.unit}, requested ${remainingToDeduct} ${item.unit}`
      );
    }

    for (const batch of candidateBatches) {
      if (remainingToDeduct <= 0) break;
      const available = Math.max(0, batch.quantityOnHand);
      if (available <= 0) continue;

      const take = Math.min(available, remainingToDeduct);
      const before = batch.quantityOnHand;
      batch.quantityOnHand = Number((before - take).toFixed(4));
      if (batch.quantityOnHand === 0) {
        batch.status = "depleted";
      }
      batch.updatedBy = new Types.ObjectId(context.userId);
      await batch.save(session ? { session } : undefined);

      const lineValue = Number((take * batch.unitCost).toFixed(2));
      totalValueMoved += lineValue;

      const [txn] = await InventoryTransactionModel.create(
        [
          {
            organizationId: new Types.ObjectId(context.organizationId),
            transactionCode: makeTxnCode("INV-OUT"),
            transactionType: params.transactionType,
            itemId: item._id,
            warehouseId: warehouse._id,
            targetWarehouseId: params.targetWarehouseId
              ? new Types.ObjectId(params.targetWarehouseId)
              : null,
            batchId: batch._id,
            quantityDelta: Number((-take).toFixed(4)),
            quantityAbs: Number(take.toFixed(4)),
            balanceBefore: before,
            balanceAfter: batch.quantityOnHand,
            unitCost: batch.unitCost,
            totalValue: lineValue,
            referenceType: params.referenceType,
            referenceId: params.referenceId
              ? new Types.ObjectId(params.referenceId)
              : null,
            referenceCode: params.referenceCode || null,
            cultivationCycleId: params.cultivationCycleId
              ? new Types.ObjectId(params.cultivationCycleId)
              : null,
            cultivationActivityId: params.cultivationActivityId
              ? new Types.ObjectId(params.cultivationActivityId)
              : null,
            farmId: params.farmId ? new Types.ObjectId(params.farmId) : null,
            plotId: params.plotId ? new Types.ObjectId(params.plotId) : null,
            reason: params.reason || null,
            notes: params.notes || null,
            performedByUserId: new Types.ObjectId(context.userId),
            performedByName: actorName,
            performedAt,
            createdBy: new Types.ObjectId(context.userId),
            updatedBy: new Types.ObjectId(context.userId),
          },
        ],
        session ? { session } : undefined
      );

      transactions.push(txn);
      batchesAffected.push(batch);
      remainingToDeduct = Number((remainingToDeduct - take).toFixed(4));
    }

    // Only reachable when allowNegativeInventory === true and stock fell short
    if (remainingToDeduct > 0 && allowNegativeInventory) {
      const targetBatch =
        candidateBatches[0] ??
        (
          await InventoryBatchModel.create(
            [
              {
                organizationId: new Types.ObjectId(context.organizationId),
                itemId: item._id,
                warehouseId: warehouse._id,
                batchNumber: `NEG-${warehouse.code}`,
                receivedAt: performedAt,
                unitCost: item.standardUnitCost,
                quantityOnHand: 0,
                status: "available",
                createdBy: new Types.ObjectId(context.userId),
                updatedBy: new Types.ObjectId(context.userId),
              },
            ],
            session ? { session } : undefined
          )
        )[0];

      const before = targetBatch.quantityOnHand;
      targetBatch.quantityOnHand = Number(
        (before - remainingToDeduct).toFixed(4)
      );
      targetBatch.updatedBy = new Types.ObjectId(context.userId);
      await targetBatch.save(session ? { session } : undefined);

      const lineValue = Number(
        (remainingToDeduct * targetBatch.unitCost).toFixed(2)
      );
      totalValueMoved += lineValue;

      const [txn] = await InventoryTransactionModel.create(
        [
          {
            organizationId: new Types.ObjectId(context.organizationId),
            transactionCode: makeTxnCode("INV-NEG"),
            transactionType: params.transactionType,
            itemId: item._id,
            warehouseId: warehouse._id,
            batchId: targetBatch._id,
            quantityDelta: Number((-remainingToDeduct).toFixed(4)),
            quantityAbs: Number(remainingToDeduct.toFixed(4)),
            balanceBefore: before,
            balanceAfter: targetBatch.quantityOnHand,
            unitCost: targetBatch.unitCost,
            totalValue: lineValue,
            referenceType: params.referenceType,
            referenceId: params.referenceId
              ? new Types.ObjectId(params.referenceId)
              : null,
            referenceCode: params.referenceCode || null,
            cultivationCycleId: params.cultivationCycleId
              ? new Types.ObjectId(params.cultivationCycleId)
              : null,
            cultivationActivityId: params.cultivationActivityId
              ? new Types.ObjectId(params.cultivationActivityId)
              : null,
            farmId: params.farmId ? new Types.ObjectId(params.farmId) : null,
            plotId: params.plotId ? new Types.ObjectId(params.plotId) : null,
            reason: params.reason || "Negative stock policy override",
            notes: params.notes || null,
            performedByUserId: new Types.ObjectId(context.userId),
            performedByName: actorName,
            performedAt,
            createdBy: new Types.ObjectId(context.userId),
            updatedBy: new Types.ObjectId(context.userId),
          },
        ],
        session ? { session } : undefined
      );

      transactions.push(txn);
      batchesAffected.push(targetBatch);
    }
  }

  return {
    transactions,
    batchesAffected,
    totalQuantityMoved: params.quantity,
    totalValueMoved: Number(totalValueMoved.toFixed(2)),
  };
}

export async function recordStockMovement(
  context: TenantContext,
  input: StockMovementPayloadInput
): Promise<{
  transactionCount: number;
  totalQuantityMoved: number;
  totalValueMoved: number;
}> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const actorName = await resolveActorName(context.userId);
  const referenceType: InventoryReferenceType =
    input.movementKind === "adjustment_in" ||
    input.movementKind === "adjustment_out"
      ? "stock_adjustment"
      : "manual";

  const result = await withTransaction(async (session) => {
    const moveRes = await applyInventoryMovementTx({
      context,
      transactionType: input.movementKind,
      itemId: input.itemId,
      warehouseId: input.warehouseId,
      batchId: input.batchId,
      batchNumber: input.batchNumber,
      lotNumber: input.lotNumber,
      expiryDate: input.expiryDate,
      manufacturingDate: input.manufacturingDate,
      quantity: input.quantity,
      unitCost: input.unitCost,
      cultivationCycleId: input.cultivationCycleId,
      referenceType,
      reason: input.reason,
      notes: input.notes,
      performedAt: input.performedAt,
      actorName,
      session,
    });

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: `inventory.${input.movementKind}`,
      resourceType: "inventory",
      resourceId: input.itemId,
      metadata: {
        warehouseId: input.warehouseId,
        quantity: input.quantity,
        totalValue: moveRes.totalValueMoved,
      },
      session: session ?? undefined,
    });

    return moveRes;
  });

  return {
    transactionCount: result.transactions.length,
    totalQuantityMoved: result.totalQuantityMoved,
    totalValueMoved: result.totalValueMoved,
  };
}

export async function transferInventoryStock(
  context: TenantContext,
  input: StockTransferPayloadInput
): Promise<{
  transferReference: string;
  transferredQuantity: number;
}> {
  assertPermission(context.permissions, "inventory.manage");
  await connectToDatabase();

  const [sourceWh, targetWh] = await Promise.all([
    requireTenantWarehouse(context.organizationId, input.sourceWarehouseId),
    requireTenantWarehouse(context.organizationId, input.targetWarehouseId),
  ]);
  const actorName = await resolveActorName(context.userId);
  const transferRef = makeTxnCode("TRF");

  await withTransaction(async (session) => {
    const outRes = await applyInventoryMovementTx({
      context,
      transactionType: "transfer_out",
      itemId: input.itemId,
      warehouseId: String(sourceWh._id),
      targetWarehouseId: String(targetWh._id),
      batchId: input.batchId,
      quantity: input.quantity,
      referenceType: "transfer",
      referenceCode: transferRef,
      reason: input.reason || `Transfer to ${targetWh.name}`,
      notes: input.notes,
      actorName,
      session,
    });

    // Preserve exact batch metadata & cost when crediting destination warehouse
    for (let idx = 0; idx < outRes.transactions.length; idx += 1) {
      const outTxn = outRes.transactions[idx];
      const srcBatch = outRes.batchesAffected[idx];
      await applyInventoryMovementTx({
        context,
        transactionType: "transfer_in",
        itemId: input.itemId,
        warehouseId: String(targetWh._id),
        batchNumber: srcBatch?.batchNumber,
        lotNumber: srcBatch?.lotNumber,
        expiryDate: srcBatch?.expiryDate ?? null,
        manufacturingDate: srcBatch?.manufacturingDate ?? null,
        supplierId: srcBatch?.supplierId ? String(srcBatch.supplierId) : null,
        quantity: outTxn.quantityAbs,
        unitCost: outTxn.unitCost,
        referenceType: "transfer",
        referenceCode: transferRef,
        reason: input.reason || `Transfer from ${sourceWh.name}`,
        notes: input.notes,
        actorName,
        session,
      });
    }

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "inventory.transfer",
      resourceType: "inventory",
      resourceId: input.itemId,
      metadata: {
        transferRef,
        sourceWarehouseId: String(sourceWh._id),
        targetWarehouseId: String(targetWh._id),
        quantity: input.quantity,
      },
      session: session ?? undefined,
    });
  });

  return {
    transferReference: transferRef,
    transferredQuantity: input.quantity,
  };
}
