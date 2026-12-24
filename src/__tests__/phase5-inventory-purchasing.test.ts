import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));
import { INITIAL_ROLE_MAP, PERMISSIONS, type InitialRoleSlug } from "@/lib/auth";
import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import * as auditService from "@/modules/auth/services/audit.service";
import { CropModel } from "@/modules/crops/models/crop.model";
import { CultivationActivityModel } from "@/modules/cultivation/models/cultivation-activity.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import {
  createCultivationActivity,
  deleteCultivationActivity,
} from "@/modules/cultivation/services/cultivation.service";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryItemModel } from "@/modules/inventory/models/inventory-item.model";
import { InventoryTransactionModel } from "@/modules/inventory/models/inventory-transaction.model";
import {
  stockMovementPayloadSchema,
  stockTransferPayloadSchema,
} from "@/modules/inventory/schemas/inventory.schema";
import {
  deleteInventoryItem,
  getInventoryItemById,
} from "@/modules/inventory/services/inventory.service";
import {
  recordStockMovement,
  transferInventoryStock,
} from "@/modules/inventory/services/stock-ledger.service";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { GoodsReceiptModel } from "@/modules/purchasing/models/goods-receipt.model";
import { PurchaseOrderItemModel } from "@/modules/purchasing/models/purchase-order-item.model";
import { PurchaseOrderModel } from "@/modules/purchasing/models/purchase-order.model";
import { SupplierModel } from "@/modules/purchasing/models/supplier.model";
import {
  goodsReceiptPayloadSchema,
  purchaseOrderPayloadSchema,
} from "@/modules/purchasing/schemas/purchasing.schema";
import {
  createGoodsReceipt,
  deleteSupplier,
  recordPurchaseReturn,
  recordSupplierPayment,
} from "@/modules/purchasing/services/purchasing.service";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import {
  deleteWarehouse,
  getWarehouseById,
} from "@/modules/warehouses/services/warehouse.service";

function makeQueryMock<T>(value: T) {
  const query = {
    select: () => query,
    sort: () => query,
    skip: () => query,
    limit: () => query,
    session: () => query,
    lean: async () => value,
    then: (
      onFulfilled?: (v: T) => unknown,
      onRejected?: (e: unknown) => unknown
    ) => Promise.resolve(value).then(onFulfilled, onRejected),
  };
  return query;
}

const ROLE_NAME_TO_SLUG: Record<string, InitialRoleSlug> = {
  "Organization Owner": "organization-owner",
  Admin: "admin",
  "Farm Manager": "farm-manager",
  "Agriculture Supervisor": "agriculture-supervisor",
  "Field Worker": "field-worker",
  "Inventory Manager": "inventory-manager",
  Accountant: "accountant",
  "Sales Manager": "sales-manager",
  "Warehouse Manager": "warehouse-manager",
};

const makeContext = (
  orgId: string,
  roleName: string = "Farm Manager"
): TenantContext => {
  const slug = ROLE_NAME_TO_SLUG[roleName] ?? "farm-manager";
  const role = INITIAL_ROLE_MAP[slug];
  return {
    userId: String(new Types.ObjectId()),
    organizationId: orgId,
    roleId: String(new Types.ObjectId()),
    roleName: role.name,
    permissions:
      roleName === "Organization Owner"
        ? [...PERMISSIONS]
        : [...role.permissions],
  };
};

describe("Phase 5 - Inventory & Purchasing Validation Schemas", () => {
  it("validates stock transfer distinct warehouses, stock movement bounds, PO lines & GRN batch numbers", () => {
    const wh1 = String(new Types.ObjectId());
    const wh2 = String(new Types.ObjectId());
    const itemId = String(new Types.ObjectId());

    expect(
      stockTransferPayloadSchema.safeParse({
        itemId,
        sourceWarehouseId: wh1,
        targetWarehouseId: wh1,
        quantity: 10,
      }).success
    ).toBe(false);

    const validTransfer = stockTransferPayloadSchema.parse({
      itemId,
      sourceWarehouseId: wh1,
      targetWarehouseId: wh2,
      quantity: 25,
    });
    expect(validTransfer.quantity).toBe(25);

    expect(
      stockMovementPayloadSchema.safeParse({
        movementKind: "stock_in",
        itemId,
        warehouseId: wh1,
        batchNumber: "INVALID BATCH!",
        quantity: 10,
      }).success
    ).toBe(false);

    expect(
      purchaseOrderPayloadSchema.safeParse({
        orderNumber: "po-01",
        supplierId: wh1,
        warehouseId: wh2,
        orderDate: "2026-06-01",
        items: [],
      }).success
    ).toBe(false);

    const validGrn = goodsReceiptPayloadSchema.parse({
      receiptNumber: "grn-100",
      purchaseOrderId: wh1,
      receivedDate: "2026-06-03",
      items: [
        {
          purchaseOrderItemId: wh2,
          quantityReceived: 50,
          batchNumber: "lot-alpha-1",
        },
      ],
    });
    expect(validGrn.receiptNumber).toBe("GRN-100");
    expect(validGrn.items[0].batchNumber).toBe("LOT-ALPHA-1");
  });
});

describe("Phase 5 - Tenant Isolation & RBAC", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks Field Worker from mutating stock, warehouses, or purchasing orders", async () => {
    const orgId = String(new Types.ObjectId());
    const workerCtx = makeContext(orgId, "Field Worker");

    await expect(
      recordStockMovement(workerCtx, {
        movementKind: "stock_in",
        itemId: String(new Types.ObjectId()),
        warehouseId: String(new Types.ObjectId()),
        quantity: 10,
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteWarehouse(workerCtx, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteSupplier(workerCtx, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);
  });

  it("blocks cross-organization access to inventory items and warehouses", async () => {
    const orgA = String(new Types.ObjectId());
    const orgB = new Types.ObjectId();
    const ctxA = makeContext(orgA, "Organization Owner");

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue(
      {} as never
    );
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgB,
      name: "Foreign Seed",
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgB,
      name: "Foreign Warehouse",
    } as never);

    await expect(
      getInventoryItemById(ctxA, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);

    await expect(
      getWarehouseById(ctxA, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("Phase 5 - Atomic Stock Ledger & Negative Stock Policy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects stock_out exceeding balance when allowNegativeInventory is false", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Inventory Manager");
    const itemId = new Types.ObjectId();
    const whId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: itemId,
      organizationId: orgId,
      name: "Granular Urea",
      unit: "kg",
      standardUnitCost: 1.2,
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockResolvedValue({
      _id: whId,
      organizationId: orgId,
      name: "Main Store",
      code: "WH-MAIN",
    } as never);
    vi.spyOn(OrganizationModel, "findById").mockReturnValue(
      makeQueryMock({ preferences: { allowNegativeInventory: false } }) as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Manager" }) as never
    );
    vi.spyOn(InventoryBatchModel, "find").mockReturnValue(
      makeQueryMock([
        {
          _id: new Types.ObjectId(),
          organizationId: orgId,
          itemId,
          warehouseId: whId,
          batchNumber: "B-001",
          quantityOnHand: 20,
          unitCost: 1.2,
          status: "available",
        },
      ]) as never
    );

    await expect(
      recordStockMovement(ctx, {
        movementKind: "stock_out",
        itemId: String(itemId),
        warehouseId: String(whId),
        quantity: 50,
      })
    ).rejects.toThrow(ConflictError);
  });

  it("permits negative stock and still writes paired InventoryTransaction when allowNegativeInventory is true", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Inventory Manager");
    const itemId = new Types.ObjectId();
    const whId = new Types.ObjectId();
    const batchDoc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      itemId,
      warehouseId: whId,
      batchNumber: "B-002",
      quantityOnHand: 10,
      unitCost: 2.5,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: itemId,
      organizationId: orgId,
      name: "Winter Wheat Seed",
      unit: "kg",
      standardUnitCost: 2.5,
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockResolvedValue({
      _id: whId,
      organizationId: orgId,
      name: "Main Store",
      code: "WH-MAIN",
    } as never);
    vi.spyOn(OrganizationModel, "findById").mockReturnValue(
      makeQueryMock({ preferences: { allowNegativeInventory: true } }) as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Manager" }) as never
    );
    vi.spyOn(InventoryBatchModel, "find").mockReturnValue(
      makeQueryMock([batchDoc]) as never
    );
    const txnSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockResolvedValue([
        { _id: new Types.ObjectId(), quantityDelta: -10 } as never,
      ] as never);

    const res = await recordStockMovement(ctx, {
      movementKind: "stock_out",
      itemId: String(itemId),
      warehouseId: String(whId),
      quantity: 25,
    });

    expect(res.totalQuantityMoved).toBe(25);
    expect(batchDoc.quantityOnHand).toBe(-15);
    expect(txnSpy).toHaveBeenCalledTimes(2);
    expect(batchDoc.save).toHaveBeenCalledTimes(2);
  });

  it("transfers stock between warehouses atomically preserving batch metadata & cost", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Warehouse Manager");
    const itemId = new Types.ObjectId();
    const wh1 = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Main Wh",
      code: "WH1",
    };
    const wh2 = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Field Store",
      code: "WH2",
    };
    const srcBatch = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      itemId,
      warehouseId: wh1._id,
      batchNumber: "LOT-2026-A",
      lotNumber: "L99",
      expiryDate: new Date("2027-01-01"),
      manufacturingDate: null,
      supplierId: null,
      unitCost: 3.5,
      quantityOnHand: 100,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };
    const dstBatch = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      itemId,
      warehouseId: wh2._id,
      batchNumber: "LOT-2026-A",
      unitCost: 3.5,
      quantityOnHand: 0,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "WH Manager" }) as never
    );
    vi.spyOn(OrganizationModel, "findById").mockReturnValue(
      makeQueryMock({ preferences: { allowNegativeInventory: false } }) as never
    );
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: itemId,
      organizationId: orgId,
      name: "Seed Lot",
      unit: "kg",
      standardUnitCost: 3.5,
      trackBatches: true,
      save: vi.fn().mockResolvedValue(true),
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockImplementation(((q: unknown) => {
      const idStr = String((q as { _id: Types.ObjectId })._id);
      if (idStr === String(wh1._id)) return Promise.resolve(wh1) as never;
      if (idStr === String(wh2._id)) return Promise.resolve(wh2) as never;
      return Promise.resolve(null) as never;
    }) as never);
    vi.spyOn(InventoryBatchModel, "find").mockReturnValue(
      makeQueryMock([srcBatch]) as never
    );
    vi.spyOn(InventoryBatchModel, "findOne").mockResolvedValue(null as never);
    const batchCreateSpy = vi
      .spyOn(InventoryBatchModel, "create")
      .mockResolvedValue([dstBatch] as never);
    const txnCreateSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({
          ...d,
          _id: new Types.ObjectId(),
        })) as never;
      });
    vi.spyOn(InventoryBatchModel, "aggregate").mockReturnValue(
      makeQueryMock([{ totalQty: 100, totalValue: 350 }]) as never
    );

    const res = await transferInventoryStock(ctx, {
      itemId: String(itemId),
      sourceWarehouseId: String(wh1._id),
      targetWarehouseId: String(wh2._id),
      quantity: 40,
      reason: "Stage for north field",
    });

    expect(res.transferReference).toMatch(/^TRF-/);
    expect(res.transferredQuantity).toBe(40);
    expect(srcBatch.quantityOnHand).toBe(60);
    expect(batchCreateSpy).toHaveBeenCalledTimes(1);
    const createdDestPayload = (
      batchCreateSpy.mock.calls[0][0] as Array<{
        batchNumber: string;
        unitCost: number;
        quantityOnHand: number;
      }>
    )[0];
    expect(createdDestPayload.batchNumber).toBe("LOT-2026-A");
    expect(createdDestPayload.unitCost).toBe(3.5);
    expect(createdDestPayload.quantityOnHand).toBe(40);
    expect(txnCreateSpy).toHaveBeenCalledTimes(2);
  });
});

describe("Phase 5 - Purchasing Guards, GRN, Payments, Returns & Deletion Safety", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks Goods Receipt over-receiving beyond remaining ordered quantity", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Organization Owner");
    const poId = new Types.ObjectId();
    const poItemId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(GoodsReceiptModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    vi.spyOn(PurchaseOrderModel, "findOne").mockResolvedValue({
      _id: poId,
      organizationId: orgId,
      orderNumber: "PO-2026-01",
      status: "ordered",
    } as never);
    vi.spyOn(PurchaseOrderItemModel, "find").mockResolvedValue([
      {
        _id: poItemId,
        organizationId: orgId,
        purchaseOrderId: poId,
        itemNameSnapshot: "Urea 46%",
        orderedQuantity: 100,
        receivedQuantity: 80,
      },
    ] as never);
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Owner" }) as never
    );

    await expect(
      createGoodsReceipt(ctx, {
        receiptNumber: "GRN-OVER-1",
        purchaseOrderId: String(poId),
        receivedDate: new Date("2026-06-05"),
        items: [
          {
            purchaseOrderItemId: String(poItemId),
            quantityReceived: 30,
            batchNumber: "B-1",
          },
        ],
      })
    ).rejects.toThrow(ConflictError);
  });

  it("blocks supplier payment exceeding supplier outstanding balance", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Inventory Manager");
    const poId = new Types.ObjectId();
    const supplierId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(PurchaseOrderModel, "findOne").mockResolvedValue({
      _id: poId,
      organizationId: orgId,
      supplierId,
      invoicedAmount: 500,
      paidAmount: 0,
    } as never);
    vi.spyOn(SupplierModel, "findOne").mockResolvedValue({
      _id: supplierId,
      organizationId: orgId,
      name: "Pacific Agri",
      outstandingBalance: 500,
    } as never);
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Accountant" }) as never
    );

    await expect(
      recordSupplierPayment(ctx, String(poId), {
        paymentReference: "PAY-999",
        paymentDate: new Date("2026-06-06"),
        amount: 750,
        method: "bank_transfer",
      })
    ).rejects.toThrow(ValidationError);
  });

  it("blocks purchase returns exceeding received net quantity", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Organization Owner");
    const poId = new Types.ObjectId();
    const poLineId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(PurchaseOrderModel, "findOne").mockResolvedValue({
      _id: poId,
      organizationId: orgId,
    } as never);
    vi.spyOn(PurchaseOrderItemModel, "findOne").mockResolvedValue({
      _id: poLineId,
      organizationId: orgId,
      purchaseOrderId: poId,
      itemNameSnapshot: "Fungicide",
      receivedQuantity: 10,
      returnedQuantity: 4,
    } as never);

    await expect(
      recordPurchaseReturn(ctx, String(poId), {
        returnNumber: "RET-01",
        purchaseOrderItemId: String(poLineId),
        quantity: 8,
        refundAmount: 200,
        reason: "Damaged drums",
      })
    ).rejects.toThrow(ConflictError);
  });

  it("blocks deletion of warehouses, items, or suppliers with active stock or PO obligations", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Organization Owner");

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(WarehouseModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Main Store",
    } as never);
    vi.spyOn(InventoryBatchModel, "countDocuments").mockResolvedValue(2);
    vi.spyOn(PurchaseOrderModel, "countDocuments").mockResolvedValue(1);

    await expect(
      deleteWarehouse(ctx, String(new Types.ObjectId()))
    ).rejects.toThrow(ConflictError);

    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Urea",
    } as never);
    vi.spyOn(PurchaseOrderItemModel, "countDocuments").mockResolvedValue(0);

    await expect(
      deleteInventoryItem(ctx, String(new Types.ObjectId()))
    ).rejects.toThrow(ConflictError);

    vi.spyOn(SupplierModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Supplier Co",
      outstandingBalance: 450,
    } as never);

    await expect(
      deleteSupplier(ctx, String(new Types.ObjectId()))
    ).rejects.toThrow(ConflictError);
  });
});

describe("Phase 5 - Cultivation Input Consumption Integration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deducts inventory atomically when logging a cultivation activity with inventoryConsumption", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const cycleId = new Types.ObjectId();
    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cropId = new Types.ObjectId();
    const itemId = new Types.ObjectId();
    const whId = new Types.ObjectId();
    const batchDoc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      itemId,
      warehouseId: whId,
      batchNumber: "UREA-01",
      quantityOnHand: 200,
      unitCost: 1.0,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(CultivationCycleModel, "findOne").mockResolvedValue({
      _id: cycleId,
      organizationId: orgId,
      farmId,
      plotId,
      cropId,
      code: "WHEAT-26",
      name: "Winter Wheat North",
    } as never);
    vi.spyOn(CultivationCycleModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cycleId, name: "Winter Wheat North" }]) as never
    );
    vi.spyOn(FarmModel, "find").mockReturnValue(
      makeQueryMock([{ _id: farmId, name: "Home Farm" }]) as never
    );
    vi.spyOn(PlotModel, "find").mockReturnValue(
      makeQueryMock([{ _id: plotId, name: "Plot N1" }]) as never
    );
    vi.spyOn(CropModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cropId, name: "Winter Wheat" }]) as never
    );
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: itemId,
      organizationId: orgId,
      name: "Urea 46%",
      unit: "kg",
      standardUnitCost: 1.0,
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockResolvedValue({
      _id: whId,
      organizationId: orgId,
      name: "Main Store",
      code: "WH-MAIN",
    } as never);
    vi.spyOn(OrganizationModel, "findById").mockReturnValue(
      makeQueryMock({ preferences: { allowNegativeInventory: false } }) as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Marcus Vance" }) as never
    );
    vi.spyOn(InventoryBatchModel, "find").mockReturnValue(
      makeQueryMock([batchDoc]) as never
    );
    const txnSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({
          ...d,
          _id: new Types.ObjectId(),
        })) as never;
      });
    const activitySpy = vi
      .spyOn(CultivationActivityModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({
          ...d,
          createdAt: new Date("2026-06-01T10:00:00Z"),
        })) as never;
      });

    const dto = await createCultivationActivity(ctx, String(cycleId), {
      activityType: "fertilizer",
      title: "Top-dress Urea 46%",
      performedAt: new Date("2026-06-01"),
      details: {
        productName: "Urea 46%",
        dosage: 75,
        dosageUnit: "kg",
      },
      inventoryConsumption: {
        itemId: String(itemId),
        warehouseId: String(whId),
        quantity: 75,
      },
    });

    expect(batchDoc.quantityOnHand).toBe(125);
    expect(txnSpy).toHaveBeenCalledTimes(1);
    const txnInput = (
      txnSpy.mock.calls[0][0] as Array<{
        transactionType: string;
        cultivationCycleId: Types.ObjectId;
      }>
    )[0];
    expect(txnInput.transactionType).toBe("cultivation_consumption");
    expect(String(txnInput.cultivationCycleId)).toBe(String(cycleId));
    expect(activitySpy).toHaveBeenCalledTimes(1);
    expect(dto.inventoryConsumption?.quantity).toBe(75);
    expect(dto.inventoryConsumption?.totalCost).toBe(75);
  });

  it("blocks deleting a cultivation activity linked to an inventory stock deduction", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const cycleId = new Types.ObjectId();
    const activityId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(CultivationCycleModel, "findOne").mockResolvedValue({
      _id: cycleId,
      organizationId: orgId,
    } as never);
    vi.spyOn(CultivationActivityModel, "findOne").mockResolvedValue({
      _id: activityId,
      organizationId: orgId,
      cultivationCycleId: cycleId,
      inventoryConsumption: {
        transactionId: new Types.ObjectId(),
      },
    } as never);

    await expect(
      deleteCultivationActivity(ctx, String(cycleId), String(activityId))
    ).rejects.toThrow(ConflictError);
  });
});
