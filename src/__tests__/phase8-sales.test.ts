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
import { HarvestBatchModel } from "@/modules/harvest/models/harvest-batch.model";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryItemModel } from "@/modules/inventory/models/inventory-item.model";
import { InventoryTransactionModel } from "@/modules/inventory/models/inventory-transaction.model";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { CustomerModel } from "@/modules/sales/models/customer.model";
import { DeliveryModel } from "@/modules/sales/models/delivery.model";
import { InvoiceModel } from "@/modules/sales/models/invoice.model";
import { PaymentModel } from "@/modules/sales/models/payment.model";
import { PriceListModel } from "@/modules/sales/models/price-list.model";
import { ProductModel } from "@/modules/sales/models/product.model";
import { SalesOrderItemModel } from "@/modules/sales/models/sales-order-item.model";
import { SalesOrderModel } from "@/modules/sales/models/sales-order.model";
import { SalesReturnModel } from "@/modules/sales/models/sales-return.model";
import {
  createInvoice,
  createSalesOrder,
  createSalesReturn,
  recordSalesPayment,
  updateDeliveryStatus,
} from "@/modules/sales/services/sales.service";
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
  "Sales Manager": "sales-manager",
  "Field Worker": "field-worker",
};

const makeContext = (
  orgId: string,
  roleName: string = "Sales Manager"
): TenantContext => {
  const slug = ROLE_NAME_TO_SLUG[roleName] ?? "sales-manager";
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

describe("Phase 8 - RBAC & Tenant Isolation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks Field Worker from creating sales orders", async () => {
    const workerCtx = makeContext(String(new Types.ObjectId()), "Field Worker");
    await expect(
      createSalesOrder(workerCtx, {
        orderNumber: "SO-BAD",
        customerId: String(new Types.ObjectId()),
        warehouseId: String(new Types.ObjectId()),
        orderDate: new Date("2026-09-01"),
        isCreditSale: true,
        initialStatus: "pending_approval",
        items: [{ productId: String(new Types.ObjectId()), quantity: 10, discountPercent: 0 }],
      })
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("Phase 8 - Sales Order, Dispatch Inventory Deduction & Financial Consistency", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does NOT reduce inventory when creating a SalesOrder", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Sales Manager");
    const custId = new Types.ObjectId();
    const whId = new Types.ObjectId();
    const prodId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(SalesOrderModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );
    vi.spyOn(CustomerModel, "findOne").mockResolvedValue({
      _id: custId,
      organizationId: orgId,
      name: "Valley Market",
      status: "active",
      currency: "USD",
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockReturnValue(
      makeQueryMock({ _id: whId, organizationId: orgId, name: "Main Wh" }) as never
    );
    vi.spyOn(ProductModel, "findOne").mockReturnValue(
      makeQueryMock({
        _id: prodId,
        organizationId: orgId,
        sku: "WHT-A",
        name: "Wheat Grade A",
        unit: "kg",
        basePrice: 2.0,
        taxRatePercent: 5,
      }) as never
    );
    vi.spyOn(PriceListModel, "find").mockReturnValue(makeQueryMock([]) as never);
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Sales Lead" }) as never
    );
    vi.spyOn(SalesOrderModel, "create").mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      return arr.map((d) => ({ ...d })) as never;
    });
    vi.spyOn(SalesOrderItemModel, "create").mockResolvedValue([] as never);
    vi.spyOn(CustomerModel, "find").mockReturnValue(
      makeQueryMock([{ _id: custId, name: "Valley Market" }]) as never
    );
    vi.spyOn(WarehouseModel, "find").mockReturnValue(
      makeQueryMock([{ _id: whId, name: "Main Wh" }]) as never
    );
    vi.spyOn(SalesOrderItemModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );
    const txnSpy = vi.spyOn(InventoryTransactionModel, "create");

    const order = await createSalesOrder(ctx, {
      orderNumber: "SO-2026-01",
      customerId: String(custId),
      warehouseId: String(whId),
      orderDate: new Date("2026-09-01"),
      isCreditSale: true,
      initialStatus: "approved",
      items: [{ productId: String(prodId), quantity: 100, discountPercent: 0 }],
    });

    expect(order.inventoryDeducted).toBe(false);
    expect(order.totalAmount).toBe(210);
    expect(txnSpy).not.toHaveBeenCalled();
  });

  it("deducts inventory and updates HarvestBatch atomically on delivery dispatch", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Sales Manager");
    const orderId = new Types.ObjectId();
    const delId = new Types.ObjectId();
    const whId = new Types.ObjectId();
    const invItemId = new Types.ObjectId();
    const hbId = new Types.ObjectId();

    const orderDoc = {
      _id: orderId,
      organizationId: orgId,
      orderNumber: "SO-2026-02",
      customerId: new Types.ObjectId(),
      warehouseId: whId,
      status: "approved" as const,
      inventoryDeducted: false,
      save: vi.fn().mockResolvedValue(true),
    };
    const delDoc = {
      _id: delId,
      organizationId: orgId,
      deliveryNumber: "DEL-01",
      salesOrderId: orderId,
      customerId: orderDoc.customerId,
      warehouseId: whId,
      scheduledDate: new Date("2026-09-02"),
      status: "assigned" as const,
      save: vi.fn().mockResolvedValue(true),
    };
    const lineDoc = {
      _id: new Types.ObjectId(),
      salesOrderId: orderId,
      inventoryItemId: invItemId,
      harvestBatchId: hbId,
      orderedQuantity: 50,
      dispatchedQuantity: 0,
      save: vi.fn().mockResolvedValue(true),
    };
    const hbDoc = {
      _id: hbId,
      organizationId: orgId,
      batchCode: "HB-2026-01",
      currentQuantityKg: 100,
      status: "in_storage" as const,
      save: vi.fn().mockResolvedValue(true),
    };
    const invBatchDoc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      itemId: invItemId,
      warehouseId: whId,
      batchNumber: "HB-2026-01",
      quantityOnHand: 100,
      unitCost: 1.0,
      status: "available",
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(DeliveryModel, "findOne").mockResolvedValue(delDoc as never);
    vi.spyOn(SalesOrderModel, "findOne").mockResolvedValue(orderDoc as never);
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Dispatcher" }) as never
    );
    vi.spyOn(SalesOrderItemModel, "find").mockResolvedValue([lineDoc] as never);
    vi.spyOn(InventoryItemModel, "findOne").mockResolvedValue({
      _id: invItemId,
      organizationId: orgId,
      name: "Wheat",
      unit: "kg",
      standardUnitCost: 1.0,
    } as never);
    vi.spyOn(WarehouseModel, "findOne").mockResolvedValue({
      _id: whId,
      organizationId: orgId,
      name: "Main Wh",
      code: "WH-MAIN",
    } as never);
    vi.spyOn(OrganizationModel, "findById").mockReturnValue(
      makeQueryMock({ preferences: { allowNegativeInventory: false } }) as never
    );
    vi.spyOn(InventoryBatchModel, "find").mockReturnValue(
      makeQueryMock([invBatchDoc]) as never
    );
    const txnSpy = vi
      .spyOn(InventoryTransactionModel, "create")
      .mockImplementation(async (docs) => {
        const arr = Array.isArray(docs) ? docs : [docs];
        return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
      });
    vi.spyOn(HarvestBatchModel, "findOne").mockResolvedValue(hbDoc as never);
    vi.spyOn(DeliveryModel, "find").mockReturnValue(
      makeQueryMock([delDoc]) as never
    );
    vi.spyOn(SalesOrderModel, "find").mockReturnValue(makeQueryMock([]) as never);
    vi.spyOn(CustomerModel, "find").mockReturnValue(makeQueryMock([]) as never);
    vi.spyOn(WarehouseModel, "find").mockReturnValue(makeQueryMock([]) as never);

    await updateDeliveryStatus(ctx, String(delId), { status: "dispatched" });

    expect(orderDoc.inventoryDeducted).toBe(true);
    expect(invBatchDoc.quantityOnHand).toBe(50);
    expect(hbDoc.currentQuantityKg).toBe(50);
    expect(txnSpy).toHaveBeenCalledTimes(1);
    const txnPayload = (
      txnSpy.mock.calls[0][0] as Array<{ transactionType: string }>
    )[0];
    expect(txnPayload.transactionType).toBe("sales_dispatch");
  });

  it("maintains invoice, payment & customer balance consistency and guards over-payment & over-return", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Sales Manager");
    const custDoc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Market Co",
      paymentTermsDays: 30,
      outstandingBalance: 0,
      save: vi.fn().mockResolvedValue(true),
    };
    const orderDoc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      customerId: custDoc._id,
      subtotalAmount: 500,
      discountAmount: 0,
      taxAmount: 0,
      totalAmount: 500,
      isCreditSale: true,
      currency: "USD",
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(InvoiceModel, "findOne").mockReturnValueOnce(
      makeQueryMock(null) as never
    );
    vi.spyOn(SalesOrderModel, "findOne").mockResolvedValue(orderDoc as never);
    vi.spyOn(CustomerModel, "findOne").mockResolvedValue(custDoc as never);
    const invDoc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      invoiceNumber: "INV-01",
      salesOrderId: orderDoc._id,
      customerId: custDoc._id,
      issueDate: new Date(),
      dueDate: new Date(),
      subtotalAmount: 500,
      discountAmount: 0,
      taxAmount: 0,
      totalAmount: 500,
      paidAmount: 0,
      creditedAmount: 0,
      balanceDue: 500,
      isCreditSale: true,
      status: "unpaid" as const,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(InvoiceModel, "create").mockResolvedValue([invDoc] as never);
    vi.spyOn(InvoiceModel, "find").mockReturnValue(
      makeQueryMock([invDoc]) as never
    );
    vi.spyOn(SalesOrderModel, "find").mockReturnValue(makeQueryMock([]) as never);
    vi.spyOn(CustomerModel, "find").mockReturnValue(makeQueryMock([]) as never);

    await createInvoice(ctx, {
      invoiceNumber: "INV-01",
      salesOrderId: String(orderDoc._id),
    });
    expect(custDoc.outstandingBalance).toBe(500);

    // Over-payment rejected
    vi.spyOn(InvoiceModel, "findOne").mockResolvedValue(invDoc as never);
    await expect(
      recordSalesPayment(ctx, {
        receiptNumber: "RCP-BIG",
        invoiceId: String(invDoc._id),
        amount: 600,
        method: "bank_transfer",
      })
    ).rejects.toThrow(ValidationError);

    // Valid partial payment updates invoice & customer balance
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Accountant" }) as never
    );
    vi.spyOn(PaymentModel, "create").mockImplementation(async (docs) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      return arr.map((d) => ({ ...d, _id: new Types.ObjectId() })) as never;
    });
    vi.spyOn(PaymentModel, "find").mockReturnValue(makeQueryMock([]) as never);

    await recordSalesPayment(ctx, {
      receiptNumber: "RCP-01",
      invoiceId: String(invDoc._id),
      amount: 200,
      method: "bank_transfer",
    });

    expect(invDoc.paidAmount).toBe(200);
    expect(invDoc.balanceDue).toBe(300);
    expect(invDoc.status).toBe("partially_paid");
    expect(custDoc.outstandingBalance).toBe(300);

    // Over-return rejected
    vi.spyOn(SalesOrderItemModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      dispatchedQuantity: 10,
      returnedQuantity: 4,
    } as never);
    vi.spyOn(SalesReturnModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );
    await expect(
      createSalesReturn(ctx, {
        returnNumber: "SRET-01",
        salesOrderId: String(orderDoc._id),
        salesOrderItemId: String(new Types.ObjectId()),
        quantityReturned: 8,
        creditAmount: 50,
        restockToWarehouse: false,
        reason: "Spoiled crate",
      })
    ).rejects.toThrow(ConflictError);
  });
});
