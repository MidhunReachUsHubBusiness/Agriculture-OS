import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));
import { INITIAL_ROLE_MAP, PERMISSIONS, type InitialRoleSlug } from "@/lib/auth";
import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import { ConflictError, ForbiddenError } from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import * as auditService from "@/modules/auth/services/audit.service";
import { CropModel } from "@/modules/crops/models/crop.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { HarvestBatchModel } from "@/modules/harvest/models/harvest-batch.model";
import { HarvestRecordModel } from "@/modules/harvest/models/harvest-record.model";
import { ProductGradeModel } from "@/modules/harvest/models/product-grade.model";
import { QualityInspectionModel } from "@/modules/harvest/models/quality-inspection.model";
import { WastageRecordModel } from "@/modules/harvest/models/wastage-record.model";
import {
  harvestPlanPayloadSchema,
  harvestRecordPayloadSchema,
} from "@/modules/harvest/schemas/harvest.schema";
import {
  createHarvestRecord,
  createQualityInspection,
  createWastageRecord,
  getHarvestBatchById,
  receiveHarvestBatchIntoStorage,
} from "@/modules/harvest/services/harvest.service";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryItemModel } from "@/modules/inventory/models/inventory-item.model";
import { InventoryTransactionModel } from "@/modules/inventory/models/inventory-transaction.model";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { StorageLocationModel } from "@/modules/warehouses/models/storage-location.model";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";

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
  "Farm Manager": "farm-manager",
  "Field Worker": "field-worker",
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

describe("Phase 7 - Harvest Validation Schemas", () => {
  it("validates harvest plan date order and rejects loss exceeding actual yield", () => {
    const cycleId = String(new Types.ObjectId());
    expect(
      harvestPlanPayloadSchema.safeParse({
        planCode: "hp-01",
        title: "Wheat Harvest",
        cultivationCycleId: cycleId,
        scheduledStartDate: "2026-08-10",
        scheduledEndDate: "2026-08-05",
        expectedYieldKg: 1000,
      }).success
    ).toBe(false);

    expect(
      harvestRecordPayloadSchema.safeParse({
        recordCode: "hrv-01",
        cultivationCycleId: cycleId,
        harvestDate: "2026-08-10",
        actualYieldKg: 500,
        lossQuantityKg: 600,
      }).success
    ).toBe(false);
  });
});

describe("Phase 7 - RBAC & Cross-Tenant Isolation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks cross-organization access to harvest batches", async () => {
    const orgA = String(new Types.ObjectId());
    const orgB = new Types.ObjectId();
    const ctxA = makeContext(orgA, "Organization Owner");

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(HarvestBatchModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: orgB,
      batchCode: "HB-FOREIGN",
    } as never);

    await expect(
      getHarvestBatchById(ctxA, String(new Types.ObjectId()))
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("Phase 7 - Traceable Batch Generation, Warehouse Intake & Wastage Ledger Sync", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generates a traceable HarvestBatch automatically when logging a HarvestRecord", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const cycleId = new Types.ObjectId();
    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cropId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(HarvestRecordModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    vi.spyOn(CultivationCycleModel, "findOne").mockReturnValue(
      makeQueryMock({
        _id: cycleId,
        organizationId: orgId,
        farmId,
        plotId,
        cropId,
        name: "Wheat 2026",
      }) as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Marcus" }) as never
    );
    const batchCreateSpy = vi
      .spyOn(HarvestBatchModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({ ...d })) as never;
      });
    vi.spyOn(HarvestRecordModel, "create").mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      return arr.map((d) => ({ ...d })) as never;
    });
    vi.spyOn(FarmModel, "find").mockReturnValue(
      makeQueryMock([{ _id: farmId, name: "North Valley" }]) as never
    );
    vi.spyOn(PlotModel, "find").mockReturnValue(
      makeQueryMock([{ _id: plotId, name: "Plot N1" }]) as never
    );
    vi.spyOn(CultivationCycleModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cycleId, name: "Wheat 2026" }]) as never
    );
    vi.spyOn(CropModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cropId, name: "Winter Wheat" }]) as never
    );
    vi.spyOn(ProductGradeModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );
    vi.spyOn(HarvestBatchModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );

    const rec = await createHarvestRecord(ctx, {
      recordCode: "HRV-2026-99",
      cultivationCycleId: String(cycleId),
      harvestDate: new Date("2026-08-01"),
      expectedYieldKg: 5000,
      actualYieldKg: 4800,
      lossQuantityKg: 200,
      qualityRating: "good",
      labourCost: 600,
      currency: "USD",
      batchCode: "HB-TEST-01",
      packagingType: "jute_sacks",
      packagedUnits: 92,
    });

    expect(rec.netYieldKg).toBe(4600);
    expect(rec.varianceKg).toBe(-400);
    expect(batchCreateSpy).toHaveBeenCalledTimes(1);
    const createdBatch = (
      batchCreateSpy.mock.calls[0][0] as Array<{
        batchCode: string;
        farmId: Types.ObjectId;
        plotId: Types.ObjectId;
        cultivationCycleId: Types.ObjectId;
        cropId: Types.ObjectId;
        initialQuantityKg: number;
      }>
    )[0];
    expect(createdBatch.batchCode).toBe("HB-TEST-01");
    expect(String(createdBatch.farmId)).toBe(String(farmId));
    expect(String(createdBatch.plotId)).toBe(String(plotId));
    expect(String(createdBatch.cultivationCycleId)).toBe(String(cycleId));
    expect(String(createdBatch.cropId)).toBe(String(cropId));
    expect(createdBatch.initialQuantityKg).toBe(4600);
  });

  it("receives a harvest batch into warehouse storage creating an inventory harvest_intake transaction", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Warehouse Manager");
    const batchId = new Types.ObjectId();
    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cycleId = new Types.ObjectId();
    const cropId = new Types.ObjectId();
    const whId = new Types.ObjectId();
    const itemId = new Types.ObjectId();
    const locId = new Types.ObjectId();

    const batchDoc = {
      _id: batchId,
      organizationId: orgId,
      batchCode: "HB-INTAKE-01",
      harvestRecordId: new Types.ObjectId(),
      farmId,
      plotId,
      cultivationCycleId: cycleId,
      cropId,
      harvestDate: new Date("2026-08-01"),
      initialQuantityKg: 1000,
      currentQuantityKg: 1000,
      wastageQuantityKg: 0,
      packagingType: "jute_sacks" as const,
      packagedUnits: 20,
      status: "pending_intake" as const,
      unitCostEstimate: 0.5,
      save: vi.fn().mockResolvedValue(true),
    };
    const locDoc = {
      _id: locId,
      organizationId: orgId,
      warehouseId: whId,
      name: "Silo Bay A1",
      code: "SILO-A1",
      capacityKg: 5000,
      currentOccupancyKg: 0,
      status: "active" as const,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(HarvestBatchModel, "findOne").mockResolvedValue(batchDoc as never);
    vi.spyOn(WarehouseModel, "findOne").mockReturnValue(
      makeQueryMock({
        _id: whId,
        organizationId: orgId,
        name: "Main Store",
        code: "WH-MAIN",
      }) as never
    );
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: itemId,
      organizationId: orgId,
      name: "Harvested Wheat",
      unit: "kg",
      trackBatches: true,
      standardUnitCost: 0.5,
      save: vi.fn().mockResolvedValue(true),
    } as never);
    vi.spyOn(StorageLocationModel, "findOne").mockResolvedValue(locDoc as never);
    vi.spyOn(OrganizationModel, "findById").mockReturnValue(
      makeQueryMock({ preferences: { allowNegativeInventory: false } }) as never
    );
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "WH Manager" }) as never
    );
    vi.spyOn(InventoryBatchModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    vi.spyOn(InventoryBatchModel, "create").mockResolvedValue([
      { _id: new Types.ObjectId(), quantityOnHand: 1000 } as never,
    ] as never);
    vi.spyOn(InventoryBatchModel, "aggregate").mockReturnValue(
      makeQueryMock([{ totalQty: 1000, totalValue: 500 }]) as never
    );
    const txnSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
      });
    vi.spyOn(FarmModel, "find").mockReturnValue(
      makeQueryMock([{ _id: farmId, name: "North Valley" }]) as never
    );
    vi.spyOn(PlotModel, "find").mockReturnValue(
      makeQueryMock([{ _id: plotId, name: "Plot N1" }]) as never
    );
    vi.spyOn(CultivationCycleModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cycleId, name: "Wheat 2026" }]) as never
    );
    vi.spyOn(CropModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cropId, name: "Winter Wheat" }]) as never
    );
    vi.spyOn(ProductGradeModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );
    vi.spyOn(WarehouseModel, "find").mockReturnValue(
      makeQueryMock([{ _id: whId, name: "Main Store" }]) as never
    );
    vi.spyOn(StorageLocationModel, "find").mockReturnValue(
      makeQueryMock([locDoc]) as never
    );

    const updated = await receiveHarvestBatchIntoStorage(ctx, String(batchId), {
      warehouseId: String(whId),
      storageLocationId: String(locId),
      inventoryItemId: String(itemId),
      unitCostEstimate: 0.5,
    });

    expect(updated.status).toBe("in_storage");
    expect(locDoc.currentOccupancyKg).toBe(1000);
    expect(txnSpy).toHaveBeenCalledTimes(1);
    const txnInput = (
      txnSpy.mock.calls[0][0] as Array<{ transactionType: string; quantityDelta: number }>
    )[0];
    expect(txnInput.transactionType).toBe("harvest_intake");
    expect(txnInput.quantityDelta).toBe(1000);
  });

  it("quarantines a batch on failed inspection and deducts inventory atomically on wastage", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Farm Manager");
    const batchId = new Types.ObjectId();
    const whId = new Types.ObjectId();
    const itemId = new Types.ObjectId();
    const invBatchId = new Types.ObjectId();

    const batchDoc = {
      _id: batchId,
      organizationId: orgId,
      batchCode: "HB-QC-01",
      cropId: new Types.ObjectId(),
      farmId: new Types.ObjectId(),
      plotId: new Types.ObjectId(),
      cultivationCycleId: new Types.ObjectId(),
      warehouseId: whId,
      inventoryItemId: itemId,
      inventoryBatchId: invBatchId,
      currentQuantityKg: 200,
      wastageQuantityKg: 0,
      unitCostEstimate: 1.0,
      status: "in_storage" as const,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(QualityInspectionModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    vi.spyOn(HarvestBatchModel, "findOne").mockResolvedValue(batchDoc as never);
    vi.spyOn(QualityInspectionModel, "create").mockImplementation(
      async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
      }
    );
    vi.spyOn(InventoryBatchModel, "updateOne").mockResolvedValue({} as never);
    vi.spyOn(QualityInspectionModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );
    vi.spyOn(HarvestBatchModel, "find").mockReturnValue(
      makeQueryMock([batchDoc]) as never
    );
    vi.spyOn(CropModel, "find").mockReturnValue(makeQueryMock([]) as never);
    vi.spyOn(WarehouseModel, "find").mockReturnValue(makeQueryMock([]) as never);
    vi.spyOn(ProductGradeModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );

    await createQualityInspection(ctx, {
      inspectionCode: "QI-FAIL-01",
      harvestBatchId: String(batchId),
      inspectorName: "Dr. Chen",
      outcome: "quarantine",
      moisturePercent: 21,
    });

    expect(batchDoc.status).toBe("quarantined");

    // Wastage > remaining quantity must fail
    vi.spyOn(WastageRecordModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    await expect(
      createWastageRecord(ctx, {
        wastageCode: "WST-OVER",
        harvestBatchId: String(batchId),
        cause: "spoilage",
        quantityKg: 500,
      })
    ).rejects.toThrow(ConflictError);

    // Valid wastage deducts stock atomically
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Marcus" }) as never
    );
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: itemId,
      organizationId: orgId,
      name: "Wheat",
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
    const invBatchDoc = {
      _id: invBatchId,
      organizationId: orgId,
      itemId,
      warehouseId: whId,
      batchNumber: "HB-QC-01",
      quantityOnHand: 200,
      unitCost: 1.0,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(InventoryBatchModel, "findOne").mockReturnValue(
      makeQueryMock(invBatchDoc) as never
    );
    const txnSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
      });
    vi.spyOn(WastageRecordModel, "create").mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
    });
    vi.spyOn(WastageRecordModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );

    await createWastageRecord(ctx, {
      wastageCode: "WST-OK-01",
      harvestBatchId: String(batchId),
      cause: "spoilage",
      quantityKg: 50,
    });

    expect(batchDoc.currentQuantityKg).toBe(150);
    expect(invBatchDoc.quantityOnHand).toBe(150);
    expect(txnSpy).toHaveBeenCalledTimes(1);
    const wasteTxn = (
      txnSpy.mock.calls[0][0] as Array<{ transactionType: string }>
    )[0];
    expect(wasteTxn.transactionType).toBe("wastage");
  });
});
