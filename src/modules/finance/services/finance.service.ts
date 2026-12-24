import crypto from "node:crypto";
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
} from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { CropModel } from "@/modules/crops/models/crop.model";
import { CultivationActivityModel } from "@/modules/cultivation/models/cultivation-activity.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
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
import {
  ExpenseCategoryModel,
  type ExpenseCategoryDocument,
} from "../models/expense-category.model";
import {
  FinanceAccountModel,
  type FinanceAccountDocument,
} from "../models/finance-account.model";
import {
  FinancialTransactionModel,
  type FinancialTransactionDocument,
} from "../models/financial-transaction.model";
import type {
  AccountTransferPayloadInput,
  ExpenseCategoryPayloadInput,
  FinanceAccountPayloadInput,
  FinancialTransactionPayloadInput,
} from "../schemas/finance.schema";

export interface FinanceAccountDTO {
  id: string;
  accountCode: string;
  name: string;
  accountType: FinanceAccountDocument["accountType"];
  bankName: string | null;
  accountNumberMasked: string | null;
  currency: string;
  openingBalance: number;
  currentBalance: number;
  isDefault: boolean;
  isActive: boolean;
}

export interface ExpenseCategoryDTO {
  id: string;
  code: string;
  name: string;
  group: ExpenseCategoryDocument["group"];
  description: string | null;
}

export interface FinancialTransactionDTO {
  id: string;
  transactionCode: string;
  transactionType: FinancialTransactionDocument["transactionType"];
  direction: "inflow" | "outflow";
  amount: number;
  currency: string;
  transactionDate: string;
  accountId: string;
  accountName: string;
  categoryName: string | null;
  categoryGroup: string | null;
  farmName: string | null;
  plotName: string | null;
  cycleName: string | null;
  sourceType: string;
  paymentMethod: string;
  reference: string | null;
  description: string;
  recordedByName: string;
}

export interface CultivationCostBreakdown {
  cycleId: string;
  cycleName: string;
  cropId: string;
  cropName: string;
  farmId: string;
  farmName: string;
  plotName: string;
  areaHectares: number;
  netYieldKg: number;
  seedsCost: number;
  fertilizersCost: number;
  pesticidesCost: number;
  labourCost: number;
  machineryCost: number;
  fuelCost: number;
  irrigationCost: number;
  otherExpenseCost: number;
  totalCultivationCost: number;
  costPerHectare: number;
  costPerUnitKg: number;
  harvestRevenue: number;
  profitability: number;
  marginPercent: number;
}

export interface ProfitabilitySummaryRow {
  id: string;
  name: string;
  totalRevenue: number;
  totalCost: number;
  profit: number;
  marginPercent: number;
}

export interface MonthlyFinancialSummary {
  month: string; // YYYY-MM
  income: number;
  expenses: number;
  netProfit: number;
  cashInflow: number;
  cashOutflow: number;
  netCashFlow: number;
}

export interface FinanceReportsSummary {
  totalCashBalance: number;
  totalBankBalance: number;
  totalAccountsPayable: number;
  totalAccountsReceivable: number;
  // Income & Expense / P&L (deduplicated across operational modules)
  invoicedSalesRevenue: number;
  otherOperatingIncome: number;
  totalRevenue: number;
  seedsAndInputsExpense: number;
  labourExpense: number;
  machineryAndFuelExpense: number;
  otherOperatingExpense: number;
  totalExpenses: number;
  netProfit: number;
  // Cash Flow
  customerReceiptsCashIn: number;
  manualIncomeCashIn: number;
  totalCashInflow: number;
  supplierPaymentsCashOut: number;
  wagesPaidCashOut: number;
  manualExpenseCashOut: number;
  totalCashOutflow: number;
  netCashFlow: number;
  // Breakdowns
  outstandingSuppliers: {
    id: string;
    name: string;
    code: string;
    outstandingBalance: number;
  }[];
  outstandingCustomers: {
    id: string;
    name: string;
    code: string;
    outstandingBalance: number;
  }[];
  cultivationCosts: CultivationCostBreakdown[];
  cropProfitability: ProfitabilitySummaryRow[];
  farmProfitability: ProfitabilitySummaryRow[];
  monthlySummaries: MonthlyFinancialSummary[];
}

const INFLOW_TYPES = new Set(["income", "customer_receipt", "transfer_in"]);

async function resolveActorName(userId: string): Promise<string> {
  const user = await UserModel.findById(userId).select("name").lean();
  return user?.name ?? "Operator";
}

function monthKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().slice(0, 7);
}

export async function requireTenantAccount(
  organizationId: string,
  accountId: string
): Promise<HydratedDocument<FinanceAccountDocument>> {
  const doc = await FinanceAccountModel.findOne({
    _id: new Types.ObjectId(accountId),
    deletedAt: null,
  });
  if (!doc) throw new NotFoundError("Finance account not found");
  assertRecordBelongsToTenant(doc.organizationId, organizationId);
  return doc;
}

// ============================================================================
// Accounts & Expense Categories
// ============================================================================

export async function listFinanceAccounts(
  context: TenantContext
): Promise<FinanceAccountDTO[]> {
  assertPermission(context.permissions, "finance.view");
  await connectToDatabase();

  const docs = await FinanceAccountModel.find(
    withTenantFilter(context.organizationId)
  )
    .sort({ accountType: 1, name: 1 })
    .lean();

  return (docs as FinanceAccountDocument[]).map((a) => ({
    id: String(a._id),
    accountCode: a.accountCode,
    name: a.name,
    accountType: a.accountType,
    bankName: a.bankName ?? null,
    accountNumberMasked: a.accountNumberMasked ?? null,
    currency: a.currency,
    openingBalance: a.openingBalance,
    currentBalance: a.currentBalance,
    isDefault: a.isDefault,
    isActive: a.isActive,
  }));
}

export async function createFinanceAccount(
  context: TenantContext,
  input: FinanceAccountPayloadInput
): Promise<FinanceAccountDTO> {
  assertPermission(context.permissions, "finance.manage");
  await connectToDatabase();

  const dup = await FinanceAccountModel.findOne(
    withTenantFilter(context.organizationId, {
      accountCode: input.accountCode,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(`Account code "${input.accountCode}" already exists`);
  }

  const created = await FinanceAccountModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    accountCode: input.accountCode,
    name: input.name.trim(),
    accountType: input.accountType,
    bankName: input.bankName || null,
    accountNumberMasked: input.accountNumberMasked || null,
    currency: input.currency,
    openingBalance: input.openingBalance,
    currentBalance: input.openingBalance,
    isDefault: input.isDefault,
    isActive: true,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "finance_account.create",
    resourceType: "finance",
    resourceId: String(created._id),
    metadata: { accountCode: created.accountCode, accountType: created.accountType },
  });

  const list = await listFinanceAccounts(context);
  return list.find((a) => a.id === String(created._id))!;
}

export async function listExpenseCategories(
  context: TenantContext
): Promise<ExpenseCategoryDTO[]> {
  assertPermission(context.permissions, "finance.view");
  await connectToDatabase();

  const docs = await ExpenseCategoryModel.find(
    withTenantFilter(context.organizationId)
  )
    .sort({ name: 1 })
    .lean();

  return (docs as ExpenseCategoryDocument[]).map((c) => ({
    id: String(c._id),
    code: c.code,
    name: c.name,
    group: c.group,
    description: c.description ?? null,
  }));
}

export async function createExpenseCategory(
  context: TenantContext,
  input: ExpenseCategoryPayloadInput
): Promise<ExpenseCategoryDTO> {
  assertPermission(context.permissions, "finance.manage");
  await connectToDatabase();

  const dup = await ExpenseCategoryModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (dup) {
    throw new ConflictError(`Expense category "${input.code}" already exists`);
  }

  const created = await ExpenseCategoryModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    code: input.code,
    name: input.name.trim(),
    group: input.group,
    description: input.description || null,
    isActive: true,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  const list = await listExpenseCategories(context);
  return list.find((c) => c.id === String(created._id))!;
}

// ============================================================================
// Financial Transactions & Transfers (Transactional & Deduplicated)
// ============================================================================

export async function listFinancialTransactions(
  context: TenantContext,
  filters?: { farmId?: string; cultivationCycleId?: string; transactionType?: string }
): Promise<FinancialTransactionDTO[]> {
  assertPermission(context.permissions, "finance.view");
  await connectToDatabase();

  const query: Record<string, unknown> = withTenantFilter(context.organizationId);
  if (filters?.farmId) query.farmId = new Types.ObjectId(filters.farmId);
  if (filters?.cultivationCycleId) {
    query.cultivationCycleId = new Types.ObjectId(filters.cultivationCycleId);
  }
  if (filters?.transactionType) query.transactionType = filters.transactionType;

  const [docs, accounts, categories, farms, plots, cycles] = await Promise.all([
    FinancialTransactionModel.find(query)
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(200)
      .lean(),
    FinanceAccountModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    ExpenseCategoryModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    FarmModel.find(withTenantFilter(context.organizationId)).select("name").lean(),
    PlotModel.find(withTenantFilter(context.organizationId)).select("name").lean(),
    CultivationCycleModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);

  const accMap = new Map(accounts.map((a) => [String(a._id), a.name]));
  const catMap = new Map(categories.map((c) => [String(c._id), c.name]));
  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));

  return (docs as FinancialTransactionDocument[]).map((t) => ({
    id: String(t._id),
    transactionCode: t.transactionCode,
    transactionType: t.transactionType,
    direction: t.direction,
    amount: t.amount,
    currency: t.currency,
    transactionDate: t.transactionDate.toISOString(),
    accountId: String(t.accountId),
    accountName: accMap.get(String(t.accountId)) ?? "Account",
    categoryName: t.expenseCategoryId
      ? catMap.get(String(t.expenseCategoryId)) ?? null
      : null,
    categoryGroup: t.categoryGroup ?? null,
    farmName: t.farmId ? farmMap.get(String(t.farmId)) ?? null : null,
    plotName: t.plotId ? plotMap.get(String(t.plotId)) ?? null : null,
    cycleName: t.cultivationCycleId
      ? cycleMap.get(String(t.cultivationCycleId)) ?? null
      : null,
    sourceType: t.sourceType,
    paymentMethod: t.paymentMethod,
    reference: t.reference ?? null,
    description: t.description,
    recordedByName: t.recordedByName,
  }));
}

export async function createFinancialTransaction(
  context: TenantContext,
  input: FinancialTransactionPayloadInput
): Promise<FinancialTransactionDTO> {
  assertPermission(context.permissions, "finance.manage");
  await connectToDatabase();

  if (input.sourceId) {
    const existingSource = await FinancialTransactionModel.findOne(
      withTenantFilter(context.organizationId, {
        sourceType: input.sourceType,
        sourceId: input.sourceId,
      })
    ).lean();
    if (existingSource) {
      throw new ConflictError(
        `A financial transaction is already recorded for ${input.sourceType}:${input.sourceId}`
      );
    }
  }

  const account = await requireTenantAccount(
    context.organizationId,
    input.accountId
  );
  const direction: "inflow" | "outflow" = INFLOW_TYPES.has(input.transactionType)
    ? "inflow"
    : "outflow";

  if (
    direction === "outflow" &&
    account.accountType === "cash" &&
    account.currentBalance + 0.01 < input.amount
  ) {
    throw new ConflictError(
      `Insufficient cash balance in "${account.name}" (available: ${account.currentBalance.toFixed(2)}, requested: ${input.amount.toFixed(2)})`
    );
  }

  let resolvedGroup = input.categoryGroup ?? null;
  if (input.expenseCategoryId && !resolvedGroup) {
    const cat = await ExpenseCategoryModel.findOne({
      _id: new Types.ObjectId(input.expenseCategoryId),
      organizationId: new Types.ObjectId(context.organizationId),
      deletedAt: null,
    }).lean();
    if (cat) resolvedGroup = cat.group;
  }

  const actorName = await resolveActorName(context.userId);

  const created = await withTransaction(async (session) => {
    const [txn] = await FinancialTransactionModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          transactionCode: input.transactionCode,
          transactionType: input.transactionType,
          direction,
          amount: Number(input.amount.toFixed(2)),
          currency: input.currency,
          transactionDate: input.transactionDate ?? new Date(),
          accountId: account._id,
          expenseCategoryId: input.expenseCategoryId
            ? new Types.ObjectId(input.expenseCategoryId)
            : null,
          categoryGroup: resolvedGroup,
          farmId: input.farmId ? new Types.ObjectId(input.farmId) : null,
          plotId: input.plotId ? new Types.ObjectId(input.plotId) : null,
          cultivationCycleId: input.cultivationCycleId
            ? new Types.ObjectId(input.cultivationCycleId)
            : null,
          supplierId: input.supplierId ? new Types.ObjectId(input.supplierId) : null,
          customerId: input.customerId ? new Types.ObjectId(input.customerId) : null,
          purchaseOrderId: input.purchaseOrderId
            ? new Types.ObjectId(input.purchaseOrderId)
            : null,
          invoiceId: input.invoiceId ? new Types.ObjectId(input.invoiceId) : null,
          sourceType: input.sourceType,
          sourceId: input.sourceId || null,
          paymentMethod: input.paymentMethod,
          reference: input.reference || null,
          description: input.description.trim(),
          recordedByName: actorName,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    const delta = direction === "inflow" ? input.amount : -input.amount;
    account.currentBalance = Number((account.currentBalance + delta).toFixed(2));
    account.updatedBy = new Types.ObjectId(context.userId);
    await account.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: `finance.${input.transactionType}`,
      resourceType: "finance",
      resourceId: String(txn._id),
      metadata: {
        transactionCode: txn.transactionCode,
        amount: txn.amount,
        direction,
        accountId: String(account._id),
      },
      session: session ?? undefined,
    });

    return txn;
  });

  const list = await listFinancialTransactions(context);
  return list.find((t) => t.id === String(created._id))!;
}

export async function transferBetweenAccounts(
  context: TenantContext,
  input: AccountTransferPayloadInput
): Promise<{ transferCode: string; amount: number }> {
  assertPermission(context.permissions, "finance.manage");
  await connectToDatabase();

  const [fromAcc, toAcc] = await Promise.all([
    requireTenantAccount(context.organizationId, input.fromAccountId),
    requireTenantAccount(context.organizationId, input.toAccountId),
  ]);
  if (fromAcc.accountType === "cash" && fromAcc.currentBalance + 0.01 < input.amount) {
    throw new ConflictError(
      `Insufficient cash in "${fromAcc.name}" for transfer`
    );
  }

  const actorName = await resolveActorName(context.userId);
  const transferCode = `FT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const txnDate = input.transactionDate ?? new Date();

  await withTransaction(async (session) => {
    await FinancialTransactionModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          transactionCode: `${transferCode}-OUT`,
          transactionType: "transfer_out",
          direction: "outflow",
          amount: Number(input.amount.toFixed(2)),
          currency: fromAcc.currency,
          transactionDate: txnDate,
          accountId: fromAcc._id,
          sourceType: "transfer",
          sourceId: `${transferCode}:out`,
          paymentMethod: fromAcc.accountType === "cash" ? "cash" : "bank_transfer",
          reference: input.reference || transferCode,
          description: `${input.description} (to ${toAcc.name})`,
          recordedByName: actorName,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
        {
          organizationId: new Types.ObjectId(context.organizationId),
          transactionCode: `${transferCode}-IN`,
          transactionType: "transfer_in",
          direction: "inflow",
          amount: Number(input.amount.toFixed(2)),
          currency: toAcc.currency,
          transactionDate: txnDate,
          accountId: toAcc._id,
          sourceType: "transfer",
          sourceId: `${transferCode}:in`,
          paymentMethod: toAcc.accountType === "cash" ? "cash" : "bank_transfer",
          reference: input.reference || transferCode,
          description: `${input.description} (from ${fromAcc.name})`,
          recordedByName: actorName,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    fromAcc.currentBalance = Number((fromAcc.currentBalance - input.amount).toFixed(2));
    toAcc.currentBalance = Number((toAcc.currentBalance + input.amount).toFixed(2));
    fromAcc.updatedBy = new Types.ObjectId(context.userId);
    toAcc.updatedBy = new Types.ObjectId(context.userId);
    await fromAcc.save(session ? { session } : undefined);
    await toAcc.save(session ? { session } : undefined);
  });

  return { transferCode, amount: input.amount };
}

// ============================================================================
// Financial Reports, P&L, Cash Flow & Cultivation Profitability Engine
// ============================================================================

export async function getFinanceReportsSummary(
  context: TenantContext
): Promise<FinanceReportsSummary> {
  assertPermission(context.permissions, "finance.view");
  await connectToDatabase();

  const orgFilter = withTenantFilter(context.organizationId);

  const [
    accounts,
    manualTxns,
    suppliers,
    customers,
    purchaseOrders,
    invoices,
    salesPayments,
    salesOrderItems,
    harvestBatches,
    harvestRecords,
    cycles,
    farms,
    plots,
    crops,
    activities,
    wages,
    maintenance,
    fuel,
    equipment,
  ] = await Promise.all([
    FinanceAccountModel.find(orgFilter).lean(),
    FinancialTransactionModel.find(orgFilter).lean(),
    SupplierModel.find(orgFilter).select("name code outstandingBalance").lean(),
    CustomerModel.find(orgFilter)
      .select("name customerCode outstandingBalance")
      .lean(),
    PurchaseOrderModel.find(orgFilter).select("payments").lean(),
    InvoiceModel.find(
      withTenantFilter(context.organizationId, { status: { $ne: "void" as const } })
    ).lean(),
    PaymentModel.find(orgFilter).lean(),
    SalesOrderItemModel.find(orgFilter).lean(),
    HarvestBatchModel.find(orgFilter).select("_id cultivationCycleId").lean(),
    HarvestRecordModel.find(orgFilter)
      .select("cultivationCycleId netYieldKg labourCost")
      .lean(),
    CultivationCycleModel.find(orgFilter).lean(),
    FarmModel.find(orgFilter).select("name").lean(),
    PlotModel.find(orgFilter).select("name areaHectares").lean(),
    CropModel.find(orgFilter).select("name").lean(),
    CultivationActivityModel.find(orgFilter)
      .select("cultivationCycleId activityType inventoryConsumption performedAt")
      .lean(),
    WageRecordModel.find(
      withTenantFilter(context.organizationId, {
        status: { $ne: "cancelled" as const },
      })
    ).lean(),
    MaintenanceRecordModel.find(
      withTenantFilter(context.organizationId, {
        status: { $ne: "cancelled" as const },
      })
    ).lean(),
    FuelRecordModel.find(orgFilter).lean(),
    EquipmentModel.find(orgFilter).select("_id assignedFarmId").lean(),
  ]);

  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p]));
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));
  const equipFarmMap = new Map(
    equipment.map((e) => [
      String(e._id),
      e.assignedFarmId ? String(e.assignedFarmId) : null,
    ])
  );
  const batchToCycle = new Map(
    harvestBatches.map((b) => [String(b._id), String(b.cultivationCycleId)])
  );

  // Cash & Bank balances
  const totalCashBalance = Number(
    accounts
      .filter((a) => a.accountType === "cash")
      .reduce((s, a) => s + a.currentBalance, 0)
      .toFixed(2)
  );
  const totalBankBalance = Number(
    accounts
      .filter((a) => a.accountType === "bank")
      .reduce((s, a) => s + a.currentBalance, 0)
      .toFixed(2)
  );

  // AP / AR from Purchasing & Sales masters (single source of truth)
  const outstandingSuppliers = suppliers
    .filter((s) => (s.outstandingBalance ?? 0) > 0)
    .map((s) => ({
      id: String(s._id),
      name: s.name,
      code: s.code,
      outstandingBalance: Number(s.outstandingBalance.toFixed(2)),
    }))
    .sort((a, b) => b.outstandingBalance - a.outstandingBalance);

  const outstandingCustomers = customers
    .filter((c) => (c.outstandingBalance ?? 0) > 0)
    .map((c) => ({
      id: String(c._id),
      name: c.name,
      code: c.customerCode,
      outstandingBalance: Number(c.outstandingBalance.toFixed(2)),
    }))
    .sort((a, b) => b.outstandingBalance - a.outstandingBalance);

  const totalAccountsPayable = Number(
    outstandingSuppliers.reduce((s, r) => s + r.outstandingBalance, 0).toFixed(2)
  );
  const totalAccountsReceivable = Number(
    outstandingCustomers.reduce((s, r) => s + r.outstandingBalance, 0).toFixed(2)
  );

  // Monthly accumulator
  const monthlyMap = new Map<string, MonthlyFinancialSummary>();
  const ensureMonth = (key: string) => {
    let m = monthlyMap.get(key);
    if (!m) {
      m = {
        month: key,
        income: 0,
        expenses: 0,
        netProfit: 0,
        cashInflow: 0,
        cashOutflow: 0,
        netCashFlow: 0,
      };
      monthlyMap.set(key, m);
    }
    return m;
  };

  // Deduplicated P&L Revenues
  let invoicedSalesRevenue = 0;
  for (const inv of invoices) {
    invoicedSalesRevenue += inv.totalAmount ?? 0;
    ensureMonth(monthKey(inv.issueDate)).income += inv.totalAmount ?? 0;
  }

  let otherOperatingIncome = 0;
  let manualIncomeCashIn = 0;
  let otherOperatingExpense = 0;
  let manualExpenseCashOut = 0;
  for (const t of manualTxns) {
    if (t.sourceType === "manual") {
      const m = ensureMonth(monthKey(t.transactionDate));
      if (t.transactionType === "income") {
        otherOperatingIncome += t.amount;
        manualIncomeCashIn += t.amount;
        m.income += t.amount;
        m.cashInflow += t.amount;
      } else if (t.transactionType === "expense") {
        otherOperatingExpense += t.amount;
        manualExpenseCashOut += t.amount;
        m.expenses += t.amount;
        m.cashOutflow += t.amount;
      }
    }
  }

  // Deduplicated Input Consumption Cost (from CultivationActivity)
  let seedsAndInputsExpense = 0;
  for (const act of activities) {
    const cost = act.inventoryConsumption?.totalCost ?? 0;
    if (cost > 0) {
      seedsAndInputsExpense += cost;
      ensureMonth(monthKey(act.performedAt)).expenses += cost;
    }
  }

  // Labour Expense (from WageRecord + Harvest labour)
  let labourExpense = 0;
  let wagesPaidCashOut = 0;
  for (const w of wages) {
    labourExpense += w.totalGrossPay ?? 0;
    ensureMonth(monthKey(w.periodEnd)).expenses += w.totalGrossPay ?? 0;
    if (w.status === "paid") {
      wagesPaidCashOut += w.totalGrossPay ?? 0;
      ensureMonth(monthKey(w.paidAt ?? w.periodEnd)).cashOutflow +=
        w.totalGrossPay ?? 0;
    }
  }

  // Machinery Maintenance & Fuel
  let machineryAndFuelExpense = 0;
  for (const mr of maintenance) {
    machineryAndFuelExpense += mr.totalCost ?? 0;
    ensureMonth(monthKey(mr.scheduledDate)).expenses += mr.totalCost ?? 0;
  }
  for (const fr of fuel) {
    machineryAndFuelExpense += fr.totalCost ?? 0;
    ensureMonth(monthKey(fr.fueledAt)).expenses += fr.totalCost ?? 0;
  }

  // Cash Flow from Sales Customer Receipts & PO Supplier Payments
  let customerReceiptsCashIn = 0;
  for (const p of salesPayments) {
    customerReceiptsCashIn += p.amount ?? 0;
    ensureMonth(monthKey(p.paymentDate)).cashInflow += p.amount ?? 0;
  }
  let supplierPaymentsCashOut = 0;
  for (const po of purchaseOrders) {
    for (const pay of po.payments ?? []) {
      supplierPaymentsCashOut += pay.amount ?? 0;
      ensureMonth(monthKey(pay.paymentDate)).cashOutflow += pay.amount ?? 0;
    }
  }

  // Cultivation Cost & Profitability Rollup
  const cycleAcc = new Map<string, CultivationCostBreakdown>();
  for (const c of cycles) {
    const id = String(c._id);
    const plotDoc = plotMap.get(String(c.plotId));
    const areaHa =
      (c as { cultivatedAreaHectares?: number }).cultivatedAreaHectares ??
      plotDoc?.areaHectares ??
      0;
    cycleAcc.set(id, {
      cycleId: id,
      cycleName: c.name,
      cropId: String(c.cropId),
      cropName: cropMap.get(String(c.cropId)) ?? "Crop",
      farmId: String(c.farmId),
      farmName: farmMap.get(String(c.farmId)) ?? "Farm",
      plotName: plotDoc?.name ?? "Plot",
      areaHectares: Number((areaHa || 0).toFixed(2)),
      netYieldKg: 0,
      seedsCost: 0,
      fertilizersCost: 0,
      pesticidesCost: 0,
      labourCost: 0,
      machineryCost: 0,
      fuelCost: 0,
      irrigationCost: 0,
      otherExpenseCost: 0,
      totalCultivationCost: 0,
      costPerHectare: 0,
      costPerUnitKg: 0,
      harvestRevenue: 0,
      profitability: 0,
      marginPercent: 0,
    });
  }

  for (const act of activities) {
    const row = cycleAcc.get(String(act.cultivationCycleId));
    const cost = act.inventoryConsumption?.totalCost ?? 0;
    if (!row || cost <= 0) continue;
    if (act.activityType === "planting") row.seedsCost += cost;
    else if (act.activityType === "fertilizer") row.fertilizersCost += cost;
    else if (act.activityType === "pesticide") row.pesticidesCost += cost;
    else if (act.activityType === "irrigation") row.irrigationCost += cost;
    else row.otherExpenseCost += cost;
  }

  for (const w of wages) {
    if (!w.cultivationCycleId) continue;
    const row = cycleAcc.get(String(w.cultivationCycleId));
    if (row) row.labourCost += w.totalGrossPay ?? 0;
  }
  for (const hr of harvestRecords) {
    const row = cycleAcc.get(String(hr.cultivationCycleId));
    if (!row) continue;
    row.netYieldKg += hr.netYieldKg ?? 0;
    row.labourCost += hr.labourCost ?? 0;
  }
  for (const fr of fuel) {
    if (!fr.cultivationCycleId) continue;
    const row = cycleAcc.get(String(fr.cultivationCycleId));
    if (row) row.fuelCost += fr.totalCost ?? 0;
  }
  for (const t of manualTxns) {
    if (!t.cultivationCycleId || t.sourceType !== "manual" || t.transactionType !== "expense") {
      continue;
    }
    const row = cycleAcc.get(String(t.cultivationCycleId));
    if (!row) continue;
    const g = t.categoryGroup;
    if (g === "seeds") row.seedsCost += t.amount;
    else if (g === "fertilizers") row.fertilizersCost += t.amount;
    else if (g === "pesticides") row.pesticidesCost += t.amount;
    else if (g === "labour") row.labourCost += t.amount;
    else if (g === "machinery") row.machineryCost += t.amount;
    else if (g === "fuel") row.fuelCost += t.amount;
    else if (g === "irrigation") row.irrigationCost += t.amount;
    else row.otherExpenseCost += t.amount;
  }
  // Revenue attributed back to cultivation cycles via HarvestBatch traceability
  for (const item of salesOrderItems) {
    if (!item.harvestBatchId) continue;
    const cId = batchToCycle.get(String(item.harvestBatchId));
    if (!cId) continue;
    const row = cycleAcc.get(cId);
    if (row) row.harvestRevenue += item.lineTotal ?? 0;
  }

  const cropProfMap = new Map<string, ProfitabilitySummaryRow>();
  const farmProfMap = new Map<string, ProfitabilitySummaryRow>();

  const cultivationCosts = Array.from(cycleAcc.values()).map((r) => {
    const total =
      r.seedsCost +
      r.fertilizersCost +
      r.pesticidesCost +
      r.labourCost +
      r.machineryCost +
      r.fuelCost +
      r.irrigationCost +
      r.otherExpenseCost;
    const profit = r.harvestRevenue - total;
    const row: CultivationCostBreakdown = {
      ...r,
      seedsCost: Number(r.seedsCost.toFixed(2)),
      fertilizersCost: Number(r.fertilizersCost.toFixed(2)),
      pesticidesCost: Number(r.pesticidesCost.toFixed(2)),
      labourCost: Number(r.labourCost.toFixed(2)),
      machineryCost: Number(r.machineryCost.toFixed(2)),
      fuelCost: Number(r.fuelCost.toFixed(2)),
      irrigationCost: Number(r.irrigationCost.toFixed(2)),
      otherExpenseCost: Number(r.otherExpenseCost.toFixed(2)),
      totalCultivationCost: Number(total.toFixed(2)),
      costPerHectare:
        r.areaHectares > 0 ? Number((total / r.areaHectares).toFixed(2)) : 0,
      costPerUnitKg:
        r.netYieldKg > 0 ? Number((total / r.netYieldKg).toFixed(2)) : 0,
      harvestRevenue: Number(r.harvestRevenue.toFixed(2)),
      profitability: Number(profit.toFixed(2)),
      marginPercent:
        r.harvestRevenue > 0
          ? Number(((profit / r.harvestRevenue) * 100).toFixed(1))
          : 0,
    };

    const cp = cropProfMap.get(r.cropId) ?? {
      id: r.cropId,
      name: r.cropName,
      totalRevenue: 0,
      totalCost: 0,
      profit: 0,
      marginPercent: 0,
    };
    cp.totalRevenue += row.harvestRevenue;
    cp.totalCost += row.totalCultivationCost;
    cropProfMap.set(r.cropId, cp);

    const fp = farmProfMap.get(r.farmId) ?? {
      id: r.farmId,
      name: r.farmName,
      totalRevenue: 0,
      totalCost: 0,
      profit: 0,
      marginPercent: 0,
    };
    fp.totalRevenue += row.harvestRevenue;
    fp.totalCost += row.totalCultivationCost;
    farmProfMap.set(r.farmId, fp);

    return row;
  });

  // Include farm-level maintenance costs not linked to a cycle
  for (const mr of maintenance) {
    const fId = equipFarmMap.get(String(mr.equipmentId));
    if (!fId) continue;
    const fp = farmProfMap.get(fId) ?? {
      id: fId,
      name: farmMap.get(fId) ?? "Farm",
      totalRevenue: 0,
      totalCost: 0,
      profit: 0,
      marginPercent: 0,
    };
    fp.totalCost += mr.totalCost ?? 0;
    farmProfMap.set(fId, fp);
  }

  const finalizeProfitability = (map: Map<string, ProfitabilitySummaryRow>) =>
    Array.from(map.values()).map((r) => {
      const profit = r.totalRevenue - r.totalCost;
      return {
        ...r,
        totalRevenue: Number(r.totalRevenue.toFixed(2)),
        totalCost: Number(r.totalCost.toFixed(2)),
        profit: Number(profit.toFixed(2)),
        marginPercent:
          r.totalRevenue > 0
            ? Number(((profit / r.totalRevenue) * 100).toFixed(1))
            : 0,
      };
    });

  const totalRevenue = Number((invoicedSalesRevenue + otherOperatingIncome).toFixed(2));
  const totalExpenses = Number(
    (
      seedsAndInputsExpense +
      labourExpense +
      machineryAndFuelExpense +
      otherOperatingExpense
    ).toFixed(2)
  );
  const totalCashInflow = Number(
    (customerReceiptsCashIn + manualIncomeCashIn).toFixed(2)
  );
  const totalCashOutflow = Number(
    (supplierPaymentsCashOut + wagesPaidCashOut + manualExpenseCashOut).toFixed(2)
  );

  const monthlySummaries = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      ...m,
      income: Number(m.income.toFixed(2)),
      expenses: Number(m.expenses.toFixed(2)),
      netProfit: Number((m.income - m.expenses).toFixed(2)),
      cashInflow: Number(m.cashInflow.toFixed(2)),
      cashOutflow: Number(m.cashOutflow.toFixed(2)),
      netCashFlow: Number((m.cashInflow - m.cashOutflow).toFixed(2)),
    }));

  return {
    totalCashBalance,
    totalBankBalance,
    totalAccountsPayable,
    totalAccountsReceivable,
    invoicedSalesRevenue: Number(invoicedSalesRevenue.toFixed(2)),
    otherOperatingIncome: Number(otherOperatingIncome.toFixed(2)),
    totalRevenue,
    seedsAndInputsExpense: Number(seedsAndInputsExpense.toFixed(2)),
    labourExpense: Number(labourExpense.toFixed(2)),
    machineryAndFuelExpense: Number(machineryAndFuelExpense.toFixed(2)),
    otherOperatingExpense: Number(otherOperatingExpense.toFixed(2)),
    totalExpenses,
    netProfit: Number((totalRevenue - totalExpenses).toFixed(2)),
    customerReceiptsCashIn: Number(customerReceiptsCashIn.toFixed(2)),
    manualIncomeCashIn: Number(manualIncomeCashIn.toFixed(2)),
    totalCashInflow,
    supplierPaymentsCashOut: Number(supplierPaymentsCashOut.toFixed(2)),
    wagesPaidCashOut: Number(wagesPaidCashOut.toFixed(2)),
    manualExpenseCashOut: Number(manualExpenseCashOut.toFixed(2)),
    totalCashOutflow,
    netCashFlow: Number((totalCashInflow - totalCashOutflow).toFixed(2)),
    outstandingSuppliers,
    outstandingCustomers,
    cultivationCosts,
    cropProfitability: finalizeProfitability(cropProfMap),
    farmProfitability: finalizeProfitability(farmProfMap),
    monthlySummaries,
  };
}
