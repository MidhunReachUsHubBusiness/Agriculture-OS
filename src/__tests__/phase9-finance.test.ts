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
import { CultivationActivityModel } from "@/modules/cultivation/models/cultivation-activity.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { ExpenseCategoryModel } from "@/modules/finance/models/expense-category.model";
import { FinanceAccountModel } from "@/modules/finance/models/finance-account.model";
import { FinancialTransactionModel } from "@/modules/finance/models/financial-transaction.model";
import {
  createFinancialTransaction,
  getFinanceReportsSummary,
  transferBetweenAccounts,
} from "@/modules/finance/services/finance.service";
import { HarvestBatchModel } from "@/modules/harvest/models/harvest-batch.model";
import { HarvestRecordModel } from "@/modules/harvest/models/harvest-record.model";
import { EquipmentModel } from "@/modules/machinery/models/equipment.model";
import { FuelRecordModel } from "@/modules/machinery/models/fuel-record.model";
import { MaintenanceRecordModel } from "@/modules/machinery/models/maintenance-record.model";
import { PurchaseOrderModel } from "@/modules/purchasing/models/purchase-order.model";
import { SupplierModel } from "@/modules/purchasing/models/supplier.model";
import { CustomerModel } from "@/modules/sales/models/customer.model";
import { InvoiceModel } from "@/modules/sales/models/invoice.model";
import { PaymentModel } from "@/modules/sales/models/payment.model";
import { SalesOrderItemModel } from "@/modules/sales/models/sales-order-item.model";
import { WageRecordModel } from "@/modules/workforce/models/wage-record.model";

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
  Accountant: "accountant",
  "Field Worker": "field-worker",
};

const makeContext = (
  orgId: string,
  roleName: string = "Accountant"
): TenantContext => {
  const slug = ROLE_NAME_TO_SLUG[roleName] ?? "accountant";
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

describe("Phase 9 - Finance RBAC & Deduplication Guards", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks Field Worker from reading finance reports or recording transactions", async () => {
    const workerCtx = makeContext(String(new Types.ObjectId()), "Field Worker");

    await expect(getFinanceReportsSummary(workerCtx)).rejects.toThrow(
      ForbiddenError
    );
    await expect(
      createFinancialTransaction(workerCtx, {
        transactionCode: "FIN-NO",
        transactionType: "expense",
        amount: 100,
        currency: "USD",
        accountId: String(new Types.ObjectId()),
        sourceType: "manual",
        paymentMethod: "cash",
        description: "Unauthorized expense",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it("rejects duplicate recording for the same sourceType + sourceId", async () => {
    const orgId = String(new Types.ObjectId());
    const ctx = makeContext(orgId, "Accountant");

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(FinancialTransactionModel, "findOne").mockReturnValue(
      makeQueryMock({ _id: new Types.ObjectId() }) as never
    );

    await expect(
      createFinancialTransaction(ctx, {
        transactionCode: "FIN-DUP",
        transactionType: "supplier_payment",
        amount: 500,
        currency: "USD",
        accountId: String(new Types.ObjectId()),
        sourceType: "supplier_payment",
        sourceId: "PO-PAY-123",
        paymentMethod: "bank_transfer",
        description: "Duplicate payment",
      })
    ).rejects.toThrow(ConflictError);
  });

  it("prevents overdraft on cash accounts and updates balances atomically on transfers", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Accountant");
    const cashAcc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Petty Cash",
      accountType: "cash" as const,
      currency: "USD",
      currentBalance: 150,
      save: vi.fn().mockResolvedValue(true),
    };
    const bankAcc = {
      _id: new Types.ObjectId(),
      organizationId: orgId,
      name: "Operating Bank",
      accountType: "bank" as const,
      currency: "USD",
      currentBalance: 5000,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined as never)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue();
    vi.spyOn(FinanceAccountModel, "findOne").mockResolvedValueOnce(
      cashAcc as never
    );
    vi.spyOn(FinancialTransactionModel, "findOne").mockReturnValue(
      makeQueryMock(null) as never
    );

    await expect(
      createFinancialTransaction(ctx, {
        transactionCode: "FIN-OVER",
        transactionType: "expense",
        amount: 300,
        currency: "USD",
        accountId: String(cashAcc._id),
        sourceType: "manual",
        paymentMethod: "cash",
        description: "Exceeds petty cash",
      })
    ).rejects.toThrow(ConflictError);

    vi.spyOn(FinanceAccountModel, "findOne").mockImplementation(((q: unknown) => {
      const id = String((q as { _id: Types.ObjectId })._id);
      if (id === String(bankAcc._id)) return Promise.resolve(bankAcc) as never;
      if (id === String(cashAcc._id)) return Promise.resolve(cashAcc) as never;
      return Promise.resolve(null) as never;
    }) as never);
    vi.spyOn(UserModel, "findById").mockReturnValue(
      makeQueryMock({ name: "Priya" }) as never
    );
    vi.spyOn(FinancialTransactionModel, "create").mockResolvedValue([] as never);

    await transferBetweenAccounts(ctx, {
      fromAccountId: String(bankAcc._id),
      toAccountId: String(cashAcc._id),
      amount: 500,
      description: "Replenish field petty cash",
    });

    expect(bankAcc.currentBalance).toBe(4500);
    expect(cashAcc.currentBalance).toBe(650);
  });
});

describe("Phase 9 - Cultivation Costing, P&L, Cash Flow & Zero-Duplication Rollups", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("accurately calculates cultivation cost/ha, cost/kg, profitability, P&L, and cash flow without duplicating linked module records", async () => {
    const orgId = new Types.ObjectId();
    const ctx = makeContext(String(orgId), "Accountant");
    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cropId = new Types.ObjectId();
    const cycleId = new Types.ObjectId();
    const batchId = new Types.ObjectId();
    const eqId = new Types.ObjectId();

    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(FinanceAccountModel, "find").mockReturnValue(
      makeQueryMock([
        { accountType: "cash", currentBalance: 1000 },
        { accountType: "bank", currentBalance: 25000 },
      ]) as never
    );
    vi.spyOn(FinancialTransactionModel, "find").mockReturnValue(
      makeQueryMock([
        // Linked sales payment must NOT be double counted in P&L / cash flow
        {
          sourceType: "sales_payment",
          transactionType: "customer_receipt",
          amount: 10000,
          transactionDate: new Date("2026-08-15"),
        },
        // Manual irrigation expense linked to cycle
        {
          sourceType: "manual",
          transactionType: "expense",
          amount: 300,
          cultivationCycleId: cycleId,
          categoryGroup: "irrigation",
          transactionDate: new Date("2026-08-05"),
        },
        // Manual grant income
        {
          sourceType: "manual",
          transactionType: "income",
          amount: 500,
          transactionDate: new Date("2026-08-10"),
        },
      ]) as never
    );
    vi.spyOn(SupplierModel, "find").mockReturnValue(
      makeQueryMock([
        { _id: new Types.ObjectId(), name: "Agri Supply", code: "SUP1", outstandingBalance: 1200 },
      ]) as never
    );
    vi.spyOn(CustomerModel, "find").mockReturnValue(
      makeQueryMock([
        { _id: new Types.ObjectId(), name: "Valley Mart", customerCode: "CUS1", outstandingBalance: 2500 },
      ]) as never
    );
    vi.spyOn(PurchaseOrderModel, "find").mockReturnValue(
      makeQueryMock([
        { payments: [{ amount: 1500, paymentDate: new Date("2026-08-02") }] },
      ]) as never
    );
    vi.spyOn(InvoiceModel, "find").mockReturnValue(
      makeQueryMock([
        { totalAmount: 10000, issueDate: new Date("2026-08-12") },
      ]) as never
    );
    vi.spyOn(PaymentModel, "find").mockReturnValue(
      makeQueryMock([
        { amount: 7500, paymentDate: new Date("2026-08-15") },
      ]) as never
    );
    vi.spyOn(SalesOrderItemModel, "find").mockReturnValue(
      makeQueryMock([
        { harvestBatchId: batchId, lineTotal: 10000 },
      ]) as never
    );
    vi.spyOn(HarvestBatchModel, "find").mockReturnValue(
      makeQueryMock([{ _id: batchId, cultivationCycleId: cycleId }]) as never
    );
    vi.spyOn(HarvestRecordModel, "find").mockReturnValue(
      makeQueryMock([
        { cultivationCycleId: cycleId, netYieldKg: 2000, labourCost: 200 },
      ]) as never
    );
    vi.spyOn(CultivationCycleModel, "find").mockReturnValue(
      makeQueryMock([
        {
          _id: cycleId,
          name: "Winter Wheat 2026",
          cropId,
          farmId,
          plotId,
          cultivatedAreaHectares: 10,
        },
      ]) as never
    );
    vi.spyOn(FarmModel, "find").mockReturnValue(
      makeQueryMock([{ _id: farmId, name: "North Valley" }]) as never
    );
    vi.spyOn(PlotModel, "find").mockReturnValue(
      makeQueryMock([{ _id: plotId, name: "Plot N1", areaHectares: 10 }]) as never
    );
    vi.spyOn(CropModel, "find").mockReturnValue(
      makeQueryMock([{ _id: cropId, name: "Winter Wheat" }]) as never
    );
    vi.spyOn(CultivationActivityModel, "find").mockReturnValue(
      makeQueryMock([
        {
          cultivationCycleId: cycleId,
          activityType: "planting",
          performedAt: new Date("2026-08-01"),
          inventoryConsumption: { totalCost: 800 },
        },
        {
          cultivationCycleId: cycleId,
          activityType: "fertilizer",
          performedAt: new Date("2026-08-03"),
          inventoryConsumption: { totalCost: 600 },
        },
        {
          cultivationCycleId: cycleId,
          activityType: "pesticide",
          performedAt: new Date("2026-08-04"),
          inventoryConsumption: { totalCost: 400 },
        },
      ]) as never
    );
    vi.spyOn(WageRecordModel, "find").mockReturnValue(
      makeQueryMock([
        {
          cultivationCycleId: cycleId,
          totalGrossPay: 1000,
          status: "paid",
          periodEnd: new Date("2026-08-07"),
          paidAt: new Date("2026-08-07"),
        },
      ]) as never
    );
    vi.spyOn(MaintenanceRecordModel, "find").mockReturnValue(
      makeQueryMock([
        {
          equipmentId: eqId,
          totalCost: 250,
          scheduledDate: new Date("2026-08-06"),
        },
      ]) as never
    );
    vi.spyOn(FuelRecordModel, "find").mockReturnValue(
      makeQueryMock([
        {
          cultivationCycleId: cycleId,
          totalCost: 200,
          fueledAt: new Date("2026-08-04"),
        },
      ]) as never
    );
    vi.spyOn(EquipmentModel, "find").mockReturnValue(
      makeQueryMock([{ _id: eqId, assignedFarmId: farmId }]) as never
    );
    vi.spyOn(ExpenseCategoryModel, "find").mockReturnValue(
      makeQueryMock([]) as never
    );

    const summary = await getFinanceReportsSummary(ctx);

    // P&L: 10000 invoiced + 500 manual = 10500 (linked sales_payment NOT double-counted!)
    expect(summary.totalRevenue).toBe(10500);
    // Expenses: (800+600+400) inputs + 1000 wages + (250+200) maint/fuel + 300 irrigation = 3550
    expect(summary.totalExpenses).toBe(3550);
    expect(summary.netProfit).toBe(6950);

    // Cash Flow: 7500 sales receipts + 500 manual = 8000 in; 1500 supplier + 1000 paid wages + 300 manual = 2800 out
    expect(summary.totalCashInflow).toBe(8000);
    expect(summary.totalCashOutflow).toBe(2800);
    expect(summary.netCashFlow).toBe(5200);

    // AP / AR
    expect(summary.totalAccountsPayable).toBe(1200);
    expect(summary.totalAccountsReceivable).toBe(2500);

    // Cultivation Costing: 800+600+400 + (1000+200 harvest labour) + 200 fuel + 300 irrigation = 3500
    const cycleCost = summary.cultivationCosts[0];
    expect(cycleCost.totalCultivationCost).toBe(3500);
    expect(cycleCost.costPerHectare).toBe(350);
    expect(cycleCost.costPerUnitKg).toBe(1.75);
    expect(cycleCost.harvestRevenue).toBe(10000);
    expect(cycleCost.profitability).toBe(6500);
    expect(cycleCost.marginPercent).toBe(65);
  });
});
