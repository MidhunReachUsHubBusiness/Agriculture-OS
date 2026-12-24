import { Types } from "mongoose";
import { hasPermission, type TenantContext } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ForbiddenError } from "@/lib/utils/errors";
import { CropModel } from "@/modules/crops/models/crop.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { FinancialTransactionModel } from "@/modules/finance/models/financial-transaction.model";
import { HarvestBatchModel } from "@/modules/harvest/models/harvest-batch.model";
import { HarvestRecordModel } from "@/modules/harvest/models/harvest-record.model";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryCategoryModel } from "@/modules/inventory/models/inventory-category.model";
import { InventoryTransactionModel } from "@/modules/inventory/models/inventory-transaction.model";
import { FuelRecordModel } from "@/modules/machinery/models/fuel-record.model";
import { MaintenanceRecordModel } from "@/modules/machinery/models/maintenance-record.model";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { PurchaseOrderModel } from "@/modules/purchasing/models/purchase-order.model";
import { SupplierModel } from "@/modules/purchasing/models/supplier.model";
import { CustomerModel } from "@/modules/sales/models/customer.model";
import { InvoiceModel } from "@/modules/sales/models/invoice.model";
import { SalesOrderItemModel } from "@/modules/sales/models/sales-order-item.model";
import { FieldTaskModel } from "@/modules/tasks/models/field-task.model";
import { StorageLocationModel } from "@/modules/warehouses/models/storage-location.model";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import { AttendanceModel } from "@/modules/workforce/models/attendance.model";
import { EmployeeModel } from "@/modules/workforce/models/employee.model";
import { WageRecordModel } from "@/modules/workforce/models/wage-record.model";
import type {
  AnalyticsFilterInput,
  AnalyticsSection,
} from "../schemas/analytics.schema";
import type { ExportCell } from "../utils/export";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function buildDateRange(filters: Partial<AnalyticsFilterInput>): Record<string, Date> | null {
  const range: Record<string, Date> = {};
  if (filters.dateFrom) {
    range.$gte = new Date(filters.dateFrom);
  }
  if (filters.dateTo) {
    const end = new Date(filters.dateTo);
    end.setUTCHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return Object.keys(range).length > 0 ? range : null;
}

function assertTenantMatch(
  context: TenantContext,
  requestedOrgId?: string
): void {
  if (requestedOrgId && requestedOrgId !== context.organizationId) {
    throw new ForbiddenError(
      "Cross-organization analytics access is strictly forbidden"
    );
  }
}

export interface AnalyticsKpis {
  totalFarms: number | null;
  totalLandAreaHectares: number | null;
  totalPlots: number | null;
  activeCultivationCycles: number | null;
  activeCrops: number | null;
  totalEmployees: number | null;
  pendingTasks: number | null;
  completedTasks: number | null;
  expectedProductionKg: number | null;
  actualProductionKg: number | null;
  totalInventoryValue: number | null;
  totalExpenses: number | null;
  totalSales: number | null;
  outstandingReceivables: number | null;
  outstandingPayables: number | null;
  outstandingPayments: number | null;
  overallProfitability: number | null;
  profitMarginPercent: number | null;
}

export interface AnalyticsFilterOptions {
  farms: Array<{ id: string; label: string }>;
  plots: Array<{ id: string; label: string; farmId: string }>;
  crops: Array<{ id: string; label: string }>;
  cycles: Array<{ id: string; label: string; farmId: string; cropId: string }>;
  productCategories: string[];
}

export interface AnalyticsSummaryDTO {
  permissions: {
    farms: boolean;
    crops: boolean;
    cultivation: boolean;
    tasks: boolean;
    employees: boolean;
    inventory: boolean;
    purchasing: boolean;
    harvest: boolean;
    sales: boolean;
    finance: boolean;
  };
  kpis: AnalyticsKpis;
  cropProduction: Array<{
    cropId: string;
    cropName: string;
    expectedYieldKg: number;
    actualYieldKg: number;
    netYieldKg: number;
    lossKg: number;
    harvestCount: number;
  }>;
  farmPerformance: Array<{
    farmId: string;
    farmName: string;
    areaHa: number;
    plotCount: number;
    activeCycles: number;
    harvestKg: number;
    expenses: number;
    revenue: number;
  }>;
  plotProductivity: Array<{
    plotId: string;
    plotName: string;
    farmName: string;
    areaHa: number;
    harvestKg: number;
    yieldPerHa: number;
    cycleCount: number;
  }>;
  cultivationProfitability: Array<{
    cycleId: string;
    cycleName: string;
    cropName: string;
    areaHa: number;
    totalCost: number;
    harvestRevenue: number;
    profit: number;
    marginPercent: number;
  }>;
  inventoryConsumption: Array<{
    categoryType: string;
    quantityConsumed: number;
    totalValue: number;
    transactionCount: number;
  }>;
  labourProductivity: Array<{
    employeeId: string;
    employeeName: string;
    department: string;
    daysWorked: number;
    regularHours: number;
    overtimeHours: number;
    wageCost: number;
    tasksCompleted: number;
  }>;
  harvestComparison: Array<{
    period: string;
    expectedYieldKg: number;
    actualYieldKg: number;
    netYieldKg: number;
    lossKg: number;
  }>;
  monthlySales: Array<{ month: string; sales: number; invoiceCount: number }>;
  monthlyExpenses: Array<{ month: string; expenses: number }>;
  monthlyCashTrend: Array<{
    month: string;
    sales: number;
    expenses: number;
    net: number;
  }>;
  supplierPerformance: Array<{
    supplierId: string;
    supplierName: string;
    category: string;
    orderCount: number;
    totalSpend: number;
    paidAmount: number;
    outstandingBalance: number;
  }>;
  customerPerformance: Array<{
    customerId: string;
    customerName: string;
    category: string;
    invoiceCount: number;
    totalInvoiced: number;
    paidAmount: number;
    outstandingBalance: number;
  }>;
  warehousePerformance: Array<{
    warehouseId: string;
    warehouseName: string;
    batchCount: number;
    inventoryValue: number;
    totalCapacityKg: number;
    currentOccupancyKg: number;
    utilizationPercent: number;
  }>;
  generatedAt: string;
}

export async function getAnalyticsFilterOptions(
  context: TenantContext
): Promise<AnalyticsFilterOptions> {
  await connectToDatabase();
  const orgId = new Types.ObjectId(context.organizationId);
  const canFarms = hasPermission(context.permissions, "farms.view");
  const canCrops = hasPermission(context.permissions, "crops.view");
  const canCult = hasPermission(context.permissions, "cultivation.view");
  const canInv = hasPermission(context.permissions, "inventory.view");

  const [farms, plots, crops, cycles, categories] = await Promise.all([
    canFarms
      ? FarmModel.find({ organizationId: orgId, deletedAt: null })
          .select("name code")
          .sort({ name: 1 })
          .limit(200)
          .lean()
      : [],
    canFarms
      ? PlotModel.find({ organizationId: orgId, deletedAt: null })
          .select("name code farmId")
          .sort({ name: 1 })
          .limit(500)
          .lean()
      : [],
    canCrops
      ? CropModel.find({ organizationId: orgId, deletedAt: null })
          .select("name code")
          .sort({ name: 1 })
          .limit(200)
          .lean()
      : [],
    canCult
      ? CultivationCycleModel.find({ organizationId: orgId, deletedAt: null })
          .select("name code farmId cropId")
          .sort({ startDate: -1 })
          .limit(300)
          .lean()
      : [],
    canInv
      ? InventoryCategoryModel.distinct("itemGroup", {
          organizationId: orgId,
          deletedAt: null,
        })
      : [],
  ]);

  return {
    farms: farms.map((f) => ({ id: String(f._id), label: `${f.name} (${f.code})` })),
    plots: plots.map((p) => ({
      id: String(p._id),
      label: `${p.name} (${p.code})`,
      farmId: String(p.farmId),
    })),
    crops: crops.map((c) => ({ id: String(c._id), label: `${c.name} (${c.code})` })),
    cycles: cycles.map((c) => ({
      id: String(c._id),
      label: `${c.name} (${c.code})`,
      farmId: String(c.farmId),
      cropId: String(c.cropId),
    })),
    productCategories: (categories as string[]).filter(Boolean).sort(),
  };
}

export async function getAnalyticsDashboardSummary(
  context: TenantContext,
  rawFilters: Partial<AnalyticsFilterInput> = {}
): Promise<AnalyticsSummaryDTO> {
  assertTenantMatch(context, rawFilters.organizationId);
  await connectToDatabase();

  const orgId = new Types.ObjectId(context.organizationId);
  const dateRange = buildDateRange(rawFilters);
  const farmOid = rawFilters.farmId ? new Types.ObjectId(rawFilters.farmId) : null;
  const plotOid = rawFilters.plotId ? new Types.ObjectId(rawFilters.plotId) : null;
  const cropOid = rawFilters.cropId ? new Types.ObjectId(rawFilters.cropId) : null;
  const cycleOid = rawFilters.cultivationCycleId
    ? new Types.ObjectId(rawFilters.cultivationCycleId)
    : null;

  const perms = {
    farms: hasPermission(context.permissions, "farms.view"),
    crops: hasPermission(context.permissions, "crops.view"),
    cultivation: hasPermission(context.permissions, "cultivation.view"),
    tasks: hasPermission(context.permissions, "tasks.view"),
    employees: hasPermission(context.permissions, "employees.view"),
    inventory: hasPermission(context.permissions, "inventory.view"),
    purchasing: hasPermission(context.permissions, "purchasing.view"),
    harvest: hasPermission(context.permissions, "harvest.view"),
    sales: hasPermission(context.permissions, "sales.view"),
    finance: hasPermission(context.permissions, "finance.view"),
  };

  // Match builders
  const farmMatch: Record<string, unknown> = { organizationId: orgId, deletedAt: null };
  if (farmOid) farmMatch._id = farmOid;

  const plotMatch: Record<string, unknown> = { organizationId: orgId, deletedAt: null };
  if (farmOid) plotMatch.farmId = farmOid;
  if (plotOid) plotMatch._id = plotOid;

  const cycleMatch: Record<string, unknown> = { organizationId: orgId, deletedAt: null };
  if (farmOid) cycleMatch.farmId = farmOid;
  if (plotOid) cycleMatch.plotId = plotOid;
  if (cropOid) cycleMatch.cropId = cropOid;
  if (cycleOid) cycleMatch._id = cycleOid;

  const taskMatch: Record<string, unknown> = { organizationId: orgId, deletedAt: null };
  if (farmOid) taskMatch.farmId = farmOid;
  if (plotOid) taskMatch.plotId = plotOid;
  if (cycleOid) taskMatch.cultivationCycleId = cycleOid;
  if (dateRange) taskMatch.createdAt = dateRange;

  const harvestMatch: Record<string, unknown> = { organizationId: orgId, deletedAt: null };
  if (farmOid) harvestMatch.farmId = farmOid;
  if (plotOid) harvestMatch.plotId = plotOid;
  if (cropOid) harvestMatch.cropId = cropOid;
  if (cycleOid) harvestMatch.cultivationCycleId = cycleOid;
  if (dateRange) harvestMatch.harvestDate = dateRange;

  const invoiceMatch: Record<string, unknown> = {
    organizationId: orgId,
    deletedAt: null,
    status: { $nin: ["void", "cancelled"] },
  };
  if (dateRange) invoiceMatch.issueDate = dateRange;

  const poMatch: Record<string, unknown> = {
    organizationId: orgId,
    deletedAt: null,
    status: { $nin: ["draft", "cancelled", "rejected"] },
  };
  if (dateRange) poMatch.orderDate = dateRange;

  const wageMatch: Record<string, unknown> = {
    organizationId: orgId,
    deletedAt: null,
    status: { $in: ["approved", "paid"] },
  };
  if (farmOid) wageMatch.farmId = farmOid;
  if (plotOid) wageMatch.plotId = plotOid;
  if (cycleOid) wageMatch.cultivationCycleId = cycleOid;
  if (dateRange) wageMatch.periodStart = dateRange;

  const manualTxMatch: Record<string, unknown> = {
    organizationId: orgId,
    deletedAt: null,
    direction: "outflow",
    sourceType: { $in: ["manual", "other"] },
  };
  if (farmOid) manualTxMatch.farmId = farmOid;
  if (plotOid) manualTxMatch.plotId = plotOid;
  if (cycleOid) manualTxMatch.cultivationCycleId = cycleOid;
  if (dateRange) manualTxMatch.transactionDate = dateRange;

  const fuelMatch: Record<string, unknown> = { organizationId: orgId, deletedAt: null };
  if (dateRange) fuelMatch.filledAt = dateRange;

  const maintMatch: Record<string, unknown> = { organizationId: orgId, deletedAt: null };
  if (dateRange) maintMatch.scheduledDate = dateRange;

  const invTxMatch: Record<string, unknown> = {
    organizationId: orgId,
    deletedAt: null,
    quantityDelta: { $lt: 0 },
  };
  if (farmOid) invTxMatch.farmId = farmOid;
  if (plotOid) invTxMatch.plotId = plotOid;
  if (cycleOid) invTxMatch.cultivationCycleId = cycleOid;
  if (dateRange) invTxMatch.performedAt = dateRange;

  const [
    farmAgg,
    plotAgg,
    activeCyclesCount,
    activeCropsCount,
    employeesCount,
    taskStatsAgg,
    harvestSummaryAgg,
    invValAgg,
    salesAgg,
    monthlySalesAgg,
    poExpenseAgg,
    monthlyPoAgg,
    wageExpenseAgg,
    monthlyWageAgg,
    manualExpenseAgg,
    monthlyManualAgg,
    fuelCostAgg,
    monthlyFuelAgg,
    maintCostAgg,
    monthlyMaintAgg,
    arAgg,
    apAgg,
    cropProdAgg,
    harvestTrendAgg,
    plotProdAgg,
    invConsAgg,
    supplierPerfAgg,
    customerPerfAgg,
    warehousePerfAgg,
    labourAttAgg,
    labourWageAgg,
    labourTaskAgg,
    farmHarvestAgg,
    farmCyclesAgg,
    farmPlotsAgg,
    farmWagesAgg,
    farmManualTxAgg,
    cyclesList,
  ] = await Promise.all([
    perms.farms
      ? FarmModel.aggregate([
          { $match: farmMatch },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              totalAreaHa: { $sum: { $ifNull: ["$totalAreaHectares", 0] } },
            },
          },
        ])
      : [],
    perms.farms ? PlotModel.countDocuments(plotMatch) : 0,
    perms.cultivation
      ? CultivationCycleModel.countDocuments({
          ...cycleMatch,
          status: { $in: ["active", "harvest_ready"] },
        })
      : 0,
    perms.crops
      ? CropModel.countDocuments({
          organizationId: orgId,
          deletedAt: null,
          status: "active",
          ...(cropOid ? { _id: cropOid } : {}),
        })
      : 0,
    perms.employees
      ? EmployeeModel.countDocuments({
          organizationId: orgId,
          deletedAt: null,
          status: "active",
          ...(farmOid ? { assignedFarmId: farmOid } : {}),
        })
      : 0,
    perms.tasks
      ? FieldTaskModel.aggregate([
          { $match: taskMatch },
          {
            $group: {
              _id: null,
              pending: {
                $sum: {
                  $cond: [
                    {
                      $in: [
                        "$status",
                        ["draft", "pending", "assigned", "in_progress"],
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              completed: {
                $sum: {
                  $cond: [{ $in: ["$status", ["completed", "verified"]] }, 1, 0],
                },
              },
            },
          },
        ])
      : [],
    perms.harvest
      ? HarvestRecordModel.aggregate([
          { $match: harvestMatch },
          {
            $group: {
              _id: null,
              expectedKg: { $sum: { $ifNull: ["$expectedYieldKg", 0] } },
              actualKg: { $sum: { $ifNull: ["$actualYieldKg", 0] } },
              netKg: { $sum: { $ifNull: ["$netYieldKg", 0] } },
              lossKg: { $sum: { $ifNull: ["$lossQuantityKg", 0] } },
            },
          },
        ])
      : [],
    perms.inventory
      ? InventoryBatchModel.aggregate([
          {
            $match: {
              organizationId: orgId,
              deletedAt: null,
              quantityOnHand: { $gt: 0 },
            },
          },
          {
            $group: {
              _id: null,
              totalValue: {
                $sum: {
                  $multiply: [
                    { $ifNull: ["$quantityOnHand", 0] },
                    { $ifNull: ["$unitCost", 0] },
                  ],
                },
              },
            },
          },
        ])
      : [],
    perms.sales || perms.finance
      ? InvoiceModel.aggregate([
          { $match: invoiceMatch },
          {
            $group: {
              _id: null,
              totalSales: { $sum: { $ifNull: ["$totalAmount", 0] } },
              balanceDue: { $sum: { $ifNull: ["$balanceDue", 0] } },
            },
          },
        ])
      : [],
    perms.sales || perms.finance
      ? InvoiceModel.aggregate([
          { $match: invoiceMatch },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$issueDate" },
              },
              sales: { $sum: { $ifNull: ["$totalAmount", 0] } },
              invoiceCount: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ])
      : [],
    perms.finance || perms.purchasing
      ? PurchaseOrderModel.aggregate([
          { $match: poMatch },
          {
            $group: {
              _id: null,
              total: { $sum: { $ifNull: ["$totalAmount", 0] } },
            },
          },
        ])
      : [],
    perms.finance || perms.purchasing
      ? PurchaseOrderModel.aggregate([
          { $match: poMatch },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$orderDate" },
              },
              total: { $sum: { $ifNull: ["$totalAmount", 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ])
      : [],
    perms.finance || perms.employees
      ? WageRecordModel.aggregate([
          { $match: wageMatch },
          {
            $group: {
              _id: null,
              total: { $sum: { $ifNull: ["$totalGrossPay", 0] } },
            },
          },
        ])
      : [],
    perms.finance || perms.employees
      ? WageRecordModel.aggregate([
          { $match: wageMatch },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$periodStart" },
              },
              total: { $sum: { $ifNull: ["$totalGrossPay", 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ])
      : [],
    perms.finance
      ? FinancialTransactionModel.aggregate([
          { $match: manualTxMatch },
          {
            $group: {
              _id: null,
              total: { $sum: { $ifNull: ["$amount", 0] } },
            },
          },
        ])
      : [],
    perms.finance
      ? FinancialTransactionModel.aggregate([
          { $match: manualTxMatch },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$transactionDate" },
              },
              total: { $sum: { $ifNull: ["$amount", 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ])
      : [],
    perms.finance
      ? FuelRecordModel.aggregate([
          { $match: fuelMatch },
          {
            $group: {
              _id: null,
              total: { $sum: { $ifNull: ["$totalCost", 0] } },
            },
          },
        ])
      : [],
    perms.finance
      ? FuelRecordModel.aggregate([
          { $match: fuelMatch },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$filledAt" },
              },
              total: { $sum: { $ifNull: ["$totalCost", 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ])
      : [],
    perms.finance
      ? MaintenanceRecordModel.aggregate([
          { $match: maintMatch },
          {
            $group: {
              _id: null,
              total: {
                $sum: {
                  $ifNull: [
                    "$actualCost",
                    { $ifNull: ["$estimatedCost", 0] },
                  ],
                },
              },
            },
          },
        ])
      : [],
    perms.finance
      ? MaintenanceRecordModel.aggregate([
          { $match: maintMatch },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$scheduledDate" },
              },
              total: {
                $sum: {
                  $ifNull: [
                    "$actualCost",
                    { $ifNull: ["$estimatedCost", 0] },
                  ],
                },
              },
            },
          },
          { $sort: { _id: 1 } },
        ])
      : [],
    perms.sales || perms.finance
      ? CustomerModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          {
            $group: {
              _id: null,
              total: { $sum: { $ifNull: ["$outstandingBalance", 0] } },
            },
          },
        ])
      : [],
    perms.purchasing || perms.finance
      ? SupplierModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          {
            $group: {
              _id: null,
              total: { $sum: { $ifNull: ["$outstandingBalance", 0] } },
            },
          },
        ])
      : [],
    perms.harvest
      ? HarvestRecordModel.aggregate([
          { $match: harvestMatch },
          {
            $group: {
              _id: "$cropId",
              expectedYieldKg: { $sum: { $ifNull: ["$expectedYieldKg", 0] } },
              actualYieldKg: { $sum: { $ifNull: ["$actualYieldKg", 0] } },
              netYieldKg: { $sum: { $ifNull: ["$netYieldKg", 0] } },
              lossKg: { $sum: { $ifNull: ["$lossQuantityKg", 0] } },
              harvestCount: { $sum: 1 },
            },
          },
          { $sort: { actualYieldKg: -1 } },
        ])
      : [],
    perms.harvest
      ? HarvestRecordModel.aggregate([
          { $match: harvestMatch },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$harvestDate" },
              },
              expectedYieldKg: { $sum: { $ifNull: ["$expectedYieldKg", 0] } },
              actualYieldKg: { $sum: { $ifNull: ["$actualYieldKg", 0] } },
              netYieldKg: { $sum: { $ifNull: ["$netYieldKg", 0] } },
              lossKg: { $sum: { $ifNull: ["$lossQuantityKg", 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ])
      : [],
    perms.harvest && perms.farms
      ? HarvestRecordModel.aggregate([
          { $match: harvestMatch },
          {
            $group: {
              _id: "$plotId",
              harvestKg: { $sum: { $ifNull: ["$netYieldKg", 0] } },
              cycleIds: { $addToSet: "$cultivationCycleId" },
            },
          },
          { $sort: { harvestKg: -1 } },
        ])
      : [],
    perms.inventory
      ? InventoryTransactionModel.aggregate([
          { $match: invTxMatch },
          {
            $lookup: {
              from: "inventoryitems",
              localField: "itemId",
              foreignField: "_id",
              as: "item",
            },
          },
          { $unwind: { path: "$item", preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: "inventorycategories",
              localField: "item.categoryId",
              foreignField: "_id",
              as: "cat",
            },
          },
          { $unwind: { path: "$cat", preserveNullAndEmptyArrays: true } },
          ...(rawFilters.productCategory
            ? [
                {
                  $match: { "cat.itemGroup": rawFilters.productCategory },
                },
              ]
            : []),
          {
            $group: {
              _id: { $ifNull: ["$cat.itemGroup", "other"] },
              quantityConsumed: { $sum: { $abs: "$quantityDelta" } },
              totalValue: { $sum: { $abs: { $ifNull: ["$totalValue", 0] } } },
              transactionCount: { $sum: 1 },
            },
          },
          { $sort: { totalValue: -1 } },
        ])
      : [],
    perms.purchasing
      ? PurchaseOrderModel.aggregate([
          { $match: poMatch },
          {
            $group: {
              _id: "$supplierId",
              orderCount: { $sum: 1 },
              totalSpend: { $sum: { $ifNull: ["$totalAmount", 0] } },
              paidAmount: { $sum: { $ifNull: ["$paidAmount", 0] } },
            },
          },
          { $sort: { totalSpend: -1 } },
        ])
      : [],
    perms.sales
      ? InvoiceModel.aggregate([
          { $match: invoiceMatch },
          {
            $group: {
              _id: "$customerId",
              invoiceCount: { $sum: 1 },
              totalInvoiced: { $sum: { $ifNull: ["$totalAmount", 0] } },
              paidAmount: { $sum: { $ifNull: ["$paidAmount", 0] } },
            },
          },
          { $sort: { totalInvoiced: -1 } },
        ])
      : [],
    perms.inventory
      ? InventoryBatchModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          {
            $group: {
              _id: "$warehouseId",
              batchCount: { $sum: 1 },
              inventoryValue: {
                $sum: {
                  $multiply: [
                    { $max: [{ $ifNull: ["$quantityOnHand", 0] }, 0] },
                    { $ifNull: ["$unitCost", 0] },
                  ],
                },
              },
            },
          },
        ])
      : [],
    perms.employees
      ? AttendanceModel.aggregate([
          {
            $match: {
              organizationId: orgId,
              deletedAt: null,
              status: { $in: ["present", "late", "half_day"] },
              ...(dateRange ? { attendanceDate: dateRange } : {}),
            },
          },
          {
            $group: {
              _id: "$employeeId",
              daysWorked: { $sum: 1 },
              regularHours: { $sum: { $ifNull: ["$regularHours", 0] } },
              overtimeHours: { $sum: { $ifNull: ["$overtimeHours", 0] } },
            },
          },
        ])
      : [],
    perms.employees
      ? WageRecordModel.aggregate([
          { $match: wageMatch },
          {
            $group: {
              _id: "$employeeId",
              wageCost: { $sum: { $ifNull: ["$totalGrossPay", 0] } },
            },
          },
        ])
      : [],
    perms.tasks && perms.employees
      ? FieldTaskModel.aggregate([
          {
            $match: {
              ...taskMatch,
              status: { $in: ["completed", "verified"] },
              assigneeUserId: { $ne: null },
            },
          },
          {
            $group: {
              _id: "$assigneeUserId",
              completed: { $sum: 1 },
            },
          },
        ])
      : [],
    perms.harvest
      ? HarvestRecordModel.aggregate([
          { $match: harvestMatch },
          {
            $group: {
              _id: "$farmId",
              harvestKg: { $sum: { $ifNull: ["$netYieldKg", 0] } },
            },
          },
        ])
      : [],
    perms.cultivation
      ? CultivationCycleModel.aggregate([
          {
            $match: {
              ...cycleMatch,
              status: { $in: ["active", "harvest_ready"] },
            },
          },
          { $group: { _id: "$farmId", count: { $sum: 1 } } },
        ])
      : [],
    perms.farms
      ? PlotModel.aggregate([
          { $match: plotMatch },
          { $group: { _id: "$farmId", count: { $sum: 1 } } },
        ])
      : [],
    perms.finance || perms.employees
      ? WageRecordModel.aggregate([
          { $match: wageMatch },
          {
            $group: {
              _id: "$farmId",
              total: { $sum: { $ifNull: ["$totalGrossPay", 0] } },
            },
          },
        ])
      : [],
    perms.finance
      ? FinancialTransactionModel.aggregate([
          { $match: manualTxMatch },
          {
            $group: {
              _id: "$farmId",
              total: { $sum: { $ifNull: ["$amount", 0] } },
            },
          },
        ])
      : [],
    perms.cultivation && perms.finance
      ? CultivationCycleModel.find(cycleMatch)
          .select("name cropId cultivatedAreaHectares")
          .sort({ startDate: -1 })
          .limit(30)
          .lean()
      : [],
  ]);

  // Hydrate lookup names cleanly
  const [
    cropsDocs,
    farmsDocs,
    plotsDocs,
    suppliersDocs,
    customersDocs,
    warehousesDocs,
    storageCapAgg,
    employeesDocs,
  ] = await Promise.all([
    perms.crops || perms.harvest || perms.cultivation
      ? CropModel.find({ organizationId: orgId, deletedAt: null })
          .select("name")
          .lean()
      : [],
    perms.farms
      ? FarmModel.find(farmMatch).select("name totalAreaHectares").lean()
      : [],
    perms.farms
      ? PlotModel.find(plotMatch).select("name farmId areaHectares").lean()
      : [],
    perms.purchasing
      ? SupplierModel.find({ organizationId: orgId, deletedAt: null })
          .select("name category outstandingBalance")
          .lean()
      : [],
    perms.sales
      ? CustomerModel.find({ organizationId: orgId, deletedAt: null })
          .select("name category outstandingBalance")
          .lean()
      : [],
    perms.inventory
      ? WarehouseModel.find({ organizationId: orgId, deletedAt: null })
          .select("name")
          .lean()
      : [],
    perms.inventory
      ? StorageLocationModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          {
            $group: {
              _id: "$warehouseId",
              totalCapacityKg: { $sum: { $ifNull: ["$capacityKg", 0] } },
              currentOccupancyKg: {
                $sum: { $ifNull: ["$currentOccupancyKg", 0] },
              },
            },
          },
        ])
      : [],
    perms.employees
      ? EmployeeModel.find({ organizationId: orgId, deletedAt: null })
          .select("fullName department linkedMembershipId")
          .lean()
      : [],
  ]);

  const cropNameMap = new Map(cropsDocs.map((c) => [String(c._id), c.name]));
  const farmNameMap = new Map(farmsDocs.map((f) => [String(f._id), f.name]));

  // Expenses total (zero-duplication across PO + Wages + Fuel + Maintenance + Manual Outflows)
  const totalSalesRaw = salesAgg[0]?.totalSales ?? 0;
  const totalExpensesRaw =
    (poExpenseAgg[0]?.total ?? 0) +
    (wageExpenseAgg[0]?.total ?? 0) +
    (fuelCostAgg[0]?.total ?? 0) +
    (maintCostAgg[0]?.total ?? 0) +
    (manualExpenseAgg[0]?.total ?? 0);

  const arTotal = arAgg[0]?.total ?? 0;
  const apTotal = apAgg[0]?.total ?? 0;
  const profitabilityRaw = totalSalesRaw - totalExpensesRaw;
  const marginPct =
    totalSalesRaw > 0 ? (profitabilityRaw / totalSalesRaw) * 100 : 0;

  const kpis: AnalyticsKpis = {
    totalFarms: perms.farms ? (farmAgg[0]?.count ?? 0) : null,
    totalLandAreaHectares: perms.farms
      ? round2(farmAgg[0]?.totalAreaHa ?? 0)
      : null,
    totalPlots: perms.farms ? plotAgg : null,
    activeCultivationCycles: perms.cultivation ? activeCyclesCount : null,
    activeCrops: perms.crops ? activeCropsCount : null,
    totalEmployees: perms.employees ? employeesCount : null,
    pendingTasks: perms.tasks ? (taskStatsAgg[0]?.pending ?? 0) : null,
    completedTasks: perms.tasks ? (taskStatsAgg[0]?.completed ?? 0) : null,
    expectedProductionKg: perms.harvest
      ? round2(harvestSummaryAgg[0]?.expectedKg ?? 0)
      : null,
    actualProductionKg: perms.harvest
      ? round2(harvestSummaryAgg[0]?.actualKg ?? 0)
      : null,
    totalInventoryValue: perms.inventory
      ? round2(invValAgg[0]?.totalValue ?? 0)
      : null,
    totalExpenses: perms.finance ? round2(totalExpensesRaw) : null,
    totalSales: perms.sales || perms.finance ? round2(totalSalesRaw) : null,
    outstandingReceivables:
      perms.sales || perms.finance ? round2(arTotal) : null,
    outstandingPayables:
      perms.purchasing || perms.finance ? round2(apTotal) : null,
    outstandingPayments: perms.finance ? round2(arTotal + apTotal) : null,
    overallProfitability: perms.finance ? round2(profitabilityRaw) : null,
    profitMarginPercent: perms.finance ? round2(marginPct) : null,
  };

  // Monthly trends merged (all 5 expense sources reconciled with totalExpenses)
  const monthlyExpenseMap = new Map<string, number>();
  for (const row of [
    ...monthlyPoAgg,
    ...monthlyWageAgg,
    ...monthlyManualAgg,
    ...monthlyFuelAgg,
    ...monthlyMaintAgg,
  ]) {
    if (!row._id) continue;
    monthlyExpenseMap.set(
      row._id,
      round2((monthlyExpenseMap.get(row._id) ?? 0) + (row.total ?? 0))
    );
  }
  const monthlySalesMap = new Map(
    monthlySalesAgg.map((r) => [
      r._id as string,
      { sales: round2(r.sales ?? 0), invoiceCount: r.invoiceCount ?? 0 },
    ])
  );
  const allMonths = Array.from(
    new Set([...monthlySalesMap.keys(), ...monthlyExpenseMap.keys()])
  ).sort();

  const monthlySales = allMonths.map((m) => ({
    month: m,
    sales: monthlySalesMap.get(m)?.sales ?? 0,
    invoiceCount: monthlySalesMap.get(m)?.invoiceCount ?? 0,
  }));
  const monthlyExpenses = allMonths.map((m) => ({
    month: m,
    expenses: monthlyExpenseMap.get(m) ?? 0,
  }));
  const monthlyCashTrend = allMonths.map((m) => {
    const s = monthlySalesMap.get(m)?.sales ?? 0;
    const e = monthlyExpenseMap.get(m) ?? 0;
    return { month: m, sales: s, expenses: e, net: round2(s - e) };
  });

  // Cultivation profitability
  let cultivationProfitability: AnalyticsSummaryDTO["cultivationProfitability"] = [];
  if (perms.cultivation && perms.finance && cyclesList.length > 0) {
    const cycleIds = cyclesList.map((c) => c._id as Types.ObjectId);
    const [cycleInvCosts, cycleWageCosts, cycleBatches] = await Promise.all([
      InventoryTransactionModel.aggregate([
        {
          $match: {
            organizationId: orgId,
            deletedAt: null,
            cultivationCycleId: { $in: cycleIds },
            transactionType: "cultivation_consumption",
          },
        },
        {
          $group: {
            _id: "$cultivationCycleId",
            total: { $sum: { $abs: { $ifNull: ["$totalValue", 0] } } },
          },
        },
      ]),
      WageRecordModel.aggregate([
        {
          $match: {
            organizationId: orgId,
            deletedAt: null,
            cultivationCycleId: { $in: cycleIds },
            status: { $in: ["approved", "paid"] },
          },
        },
        {
          $group: {
            _id: "$cultivationCycleId",
            total: { $sum: { $ifNull: ["$totalGrossPay", 0] } },
          },
        },
      ]),
      HarvestBatchModel.find({
        organizationId: orgId,
        deletedAt: null,
        cultivationCycleId: { $in: cycleIds },
      })
        .select("_id cultivationCycleId")
        .lean(),
    ]);

    const batchIds = cycleBatches.map((b) => b._id as Types.ObjectId);
    const batchToCycle = new Map(
      cycleBatches.map((b) => [String(b._id), String(b.cultivationCycleId)])
    );
    const salesByCycle = new Map<string, number>();
    if (batchIds.length > 0) {
      const soldLines = await SalesOrderItemModel.aggregate([
        {
          $match: {
            organizationId: orgId,
            deletedAt: null,
            harvestBatchId: { $in: batchIds },
          },
        },
        {
          $group: {
            _id: "$harvestBatchId",
            revenue: { $sum: { $ifNull: ["$lineTotal", 0] } },
          },
        },
      ]);
      for (const l of soldLines) {
        const cId = batchToCycle.get(String(l._id));
        if (cId) salesByCycle.set(cId, (salesByCycle.get(cId) ?? 0) + (l.revenue ?? 0));
      }
    }

    const invCostMap = new Map(cycleInvCosts.map((r) => [String(r._id), r.total ?? 0]));
    const wageCostMap = new Map(cycleWageCosts.map((r) => [String(r._id), r.total ?? 0]));

    cultivationProfitability = cyclesList.map((c) => {
      const cid = String(c._id);
      const totalCost = round2((invCostMap.get(cid) ?? 0) + (wageCostMap.get(cid) ?? 0));
      const harvestRevenue = round2(salesByCycle.get(cid) ?? 0);
      const profit = round2(harvestRevenue - totalCost);
      return {
        cycleId: cid,
        cycleName: c.name,
        cropName: cropNameMap.get(String(c.cropId)) ?? "Crop",
        areaHa: round2(c.cultivatedAreaHectares ?? 0),
        totalCost,
        harvestRevenue,
        profit,
        marginPercent: harvestRevenue > 0 ? round2((profit / harvestRevenue) * 100) : 0,
      };
    });
  }

  // Farm performance
  const farmPlotMap = new Map(farmPlotsAgg.map((r) => [String(r._id), r.count ?? 0]));
  const farmCycleMap = new Map(farmCyclesAgg.map((r) => [String(r._id), r.count ?? 0]));
  const farmHarvestMap = new Map(
    farmHarvestAgg.map((r) => [String(r._id), r.harvestKg ?? 0])
  );
  const farmWageMap = new Map(farmWagesAgg.map((r) => [String(r._id), r.total ?? 0]));
  const farmManualMap = new Map(
    farmManualTxAgg.map((r) => [String(r._id), r.total ?? 0])
  );
  // Farm-level harvest-traced revenue (via HarvestBatch -> SalesOrderItem)
  const farmRevenueMap = new Map<string, number>();
  if (perms.farms && perms.harvest && (perms.sales || perms.finance) && farmsDocs.length > 0) {
    const farmBatches = await HarvestBatchModel.find({
      organizationId: orgId,
      deletedAt: null,
      farmId: { $in: farmsDocs.map((f) => f._id) },
    })
      .select("_id farmId")
      .lean();
    if (farmBatches.length > 0) {
      const batchToFarm = new Map(
        farmBatches.map((b) => [String(b._id), String(b.farmId)])
      );
      const farmSoldLines = await SalesOrderItemModel.aggregate([
        {
          $match: {
            organizationId: orgId,
            deletedAt: null,
            harvestBatchId: { $in: farmBatches.map((b) => b._id) },
          },
        },
        {
          $group: {
            _id: "$harvestBatchId",
            revenue: { $sum: { $ifNull: ["$lineTotal", 0] } },
          },
        },
      ]);
      for (const l of farmSoldLines) {
        const fid = batchToFarm.get(String(l._id));
        if (fid) {
          farmRevenueMap.set(fid, round2((farmRevenueMap.get(fid) ?? 0) + (l.revenue ?? 0)));
        }
      }
    }
  }

  const farmPerformance = farmsDocs.map((f) => {
    const fid = String(f._id);
    return {
      farmId: fid,
      farmName: f.name,
      areaHa: round2(f.totalAreaHectares ?? 0),
      plotCount: farmPlotMap.get(fid) ?? 0,
      activeCycles: farmCycleMap.get(fid) ?? 0,
      harvestKg: round2(farmHarvestMap.get(fid) ?? 0),
      expenses: round2((farmWageMap.get(fid) ?? 0) + (farmManualMap.get(fid) ?? 0)),
      revenue: round2(farmRevenueMap.get(fid) ?? 0),
    };
  });

  // Plot productivity
  const plotProdMap = new Map(
    plotProdAgg.map((r) => [
      String(r._id),
      {
        harvestKg: r.harvestKg ?? 0,
        cycleCount: Array.isArray(r.cycleIds) ? r.cycleIds.length : 0,
      },
    ])
  );
  const plotProductivity = plotsDocs.map((p) => {
    const pid = String(p._id);
    const stat = plotProdMap.get(pid) ?? { harvestKg: 0, cycleCount: 0 };
    const areaHa = round2(p.areaHectares ?? 0);
    return {
      plotId: pid,
      plotName: p.name,
      farmName: farmNameMap.get(String(p.farmId)) ?? "Farm",
      areaHa,
      harvestKg: round2(stat.harvestKg),
      yieldPerHa: areaHa > 0 ? round2(stat.harvestKg / areaHa) : 0,
      cycleCount: stat.cycleCount,
    };
  });

  // Supplier & Customer performance
  const supOrderMap = new Map(supplierPerfAgg.map((r) => [String(r._id), r]));
  const supplierPerformance = suppliersDocs
    .map((s) => {
      const sid = String(s._id);
      const agg = supOrderMap.get(sid);
      return {
        supplierId: sid,
        supplierName: s.name,
        category: s.category,
        orderCount: agg?.orderCount ?? 0,
        totalSpend: round2(agg?.totalSpend ?? 0),
        paidAmount: round2(agg?.paidAmount ?? 0),
        outstandingBalance: round2(s.outstandingBalance ?? 0),
      };
    })
    .sort((a, b) => b.totalSpend - a.totalSpend);

  const custInvMap = new Map(customerPerfAgg.map((r) => [String(r._id), r]));
  const customerPerformance = customersDocs
    .map((c) => {
      const cid = String(c._id);
      const agg = custInvMap.get(cid);
      return {
        customerId: cid,
        customerName: c.name,
        category: c.category,
        invoiceCount: agg?.invoiceCount ?? 0,
        totalInvoiced: round2(agg?.totalInvoiced ?? 0),
        paidAmount: round2(agg?.paidAmount ?? 0),
        outstandingBalance: round2(c.outstandingBalance ?? 0),
      };
    })
    .sort((a, b) => b.totalInvoiced - a.totalInvoiced);

  // Warehouse performance
  const whBatchMap = new Map(warehousePerfAgg.map((r) => [String(r._id), r]));
  const whCapMap = new Map(storageCapAgg.map((r) => [String(r._id), r]));
  const warehousePerformance = warehousesDocs.map((w) => {
    const wid = String(w._id);
    const b = whBatchMap.get(wid);
    const cap = whCapMap.get(wid);
    const totalCapacityKg = round2(cap?.totalCapacityKg ?? 0);
    const currentOccupancyKg = round2(cap?.currentOccupancyKg ?? 0);
    return {
      warehouseId: wid,
      warehouseName: w.name,
      batchCount: b?.batchCount ?? 0,
      inventoryValue: round2(b?.inventoryValue ?? 0),
      totalCapacityKg,
      currentOccupancyKg,
      utilizationPercent:
        totalCapacityKg > 0
          ? round2((currentOccupancyKg / totalCapacityKg) * 100)
          : 0,
    };
  });

  // Labour productivity (join Employee.linkedMembershipId -> Membership.userId -> completed tasks)
  const attMap = new Map(labourAttAgg.map((r) => [String(r._id), r]));
  const wageByEmpMap = new Map(labourWageAgg.map((r) => [String(r._id), r.wageCost ?? 0]));
  const taskByUserMap = new Map(
    labourTaskAgg.map((r) => [String(r._id), r.completed ?? 0])
  );
  const membershipIds = employeesDocs
    .map((e) => e.linkedMembershipId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const membershipToUserMap = new Map<string, string>();
  if (perms.employees && perms.tasks && membershipIds.length > 0) {
    const memberships = await MembershipModel.find({
      organizationId: orgId,
      deletedAt: null,
      _id: { $in: membershipIds },
    })
      .select("_id userId")
      .lean();
    for (const m of memberships) {
      membershipToUserMap.set(String(m._id), String(m.userId));
    }
  }
  const labourProductivity = employeesDocs.map((e) => {
    const eid = String(e._id);
    const att = attMap.get(eid);
    const linkedUserId = e.linkedMembershipId
      ? membershipToUserMap.get(String(e.linkedMembershipId))
      : undefined;
    return {
      employeeId: eid,
      employeeName: e.fullName,
      department: e.department,
      daysWorked: att?.daysWorked ?? 0,
      regularHours: round2(att?.regularHours ?? 0),
      overtimeHours: round2(att?.overtimeHours ?? 0),
      wageCost: round2(wageByEmpMap.get(eid) ?? 0),
      tasksCompleted: linkedUserId ? (taskByUserMap.get(linkedUserId) ?? 0) : 0,
    };
  });

  return {
    permissions: perms,
    kpis,
    cropProduction: cropProdAgg.map((r) => ({
      cropId: String(r._id),
      cropName: cropNameMap.get(String(r._id)) ?? "Crop",
      expectedYieldKg: round2(r.expectedYieldKg ?? 0),
      actualYieldKg: round2(r.actualYieldKg ?? 0),
      netYieldKg: round2(r.netYieldKg ?? 0),
      lossKg: round2(r.lossKg ?? 0),
      harvestCount: r.harvestCount ?? 0,
    })),
    farmPerformance,
    plotProductivity,
    cultivationProfitability,
    inventoryConsumption: invConsAgg.map((r) => ({
      categoryType: String(r._id ?? "other"),
      quantityConsumed: round2(r.quantityConsumed ?? 0),
      totalValue: round2(r.totalValue ?? 0),
      transactionCount: r.transactionCount ?? 0,
    })),
    labourProductivity,
    harvestComparison: harvestTrendAgg.map((r) => ({
      period: String(r._id),
      expectedYieldKg: round2(r.expectedYieldKg ?? 0),
      actualYieldKg: round2(r.actualYieldKg ?? 0),
      netYieldKg: round2(r.netYieldKg ?? 0),
      lossKg: round2(r.lossKg ?? 0),
    })),
    monthlySales,
    monthlyExpenses,
    monthlyCashTrend,
    supplierPerformance,
    customerPerformance,
    warehousePerformance,
    generatedAt: new Date().toISOString(),
  };
}

export function extractSectionTable(
  summary: AnalyticsSummaryDTO,
  section: AnalyticsSection
): { title: string; headers: string[]; rows: ExportCell[][] } {
  switch (section) {
    case "crop_production":
      return {
        title: "Crop-wise Production Report",
        headers: ["Crop", "Expected (kg)", "Actual (kg)", "Net (kg)", "Loss (kg)", "Harvests"],
        rows: summary.cropProduction.map((r) => [
          r.cropName,
          r.expectedYieldKg,
          r.actualYieldKg,
          r.netYieldKg,
          r.lossKg,
          r.harvestCount,
        ]),
      };
    case "farm_performance":
      return {
        title: "Farm-wise Performance Report",
        headers: ["Farm", "Area (ha)", "Plots", "Active Cycles", "Harvest (kg)", "Expenses ($)", "Revenue ($)"],
        rows: summary.farmPerformance.map((r) => [
          r.farmName,
          r.areaHa,
          r.plotCount,
          r.activeCycles,
          r.harvestKg,
          r.expenses,
          r.revenue,
        ]),
      };
    case "plot_productivity":
      return {
        title: "Plot-wise Productivity Report",
        headers: ["Plot", "Farm", "Area (ha)", "Harvest (kg)", "Yield/ha (kg)", "Cycles"],
        rows: summary.plotProductivity.map((r) => [
          r.plotName,
          r.farmName,
          r.areaHa,
          r.harvestKg,
          r.yieldPerHa,
          r.cycleCount,
        ]),
      };
    case "cultivation_profitability":
      return {
        title: "Cultivation Profitability Report",
        headers: ["Cycle", "Crop", "Area (ha)", "Total Cost ($)", "Revenue ($)", "Profit ($)", "Margin (%)"],
        rows: summary.cultivationProfitability.map((r) => [
          r.cycleName,
          r.cropName,
          r.areaHa,
          r.totalCost,
          r.harvestRevenue,
          r.profit,
          r.marginPercent,
        ]),
      };
    case "inventory_consumption":
      return {
        title: "Inventory Consumption Report",
        headers: ["Category", "Qty Consumed", "Total Value ($)", "Transactions"],
        rows: summary.inventoryConsumption.map((r) => [
          r.categoryType,
          r.quantityConsumed,
          r.totalValue,
          r.transactionCount,
        ]),
      };
    case "labour_productivity":
      return {
        title: "Labour Productivity Report",
        headers: ["Employee", "Department", "Days Worked", "Regular Hrs", "Overtime Hrs", "Wage Cost ($)", "Tasks Completed"],
        rows: summary.labourProductivity.map((r) => [
          r.employeeName,
          r.department,
          r.daysWorked,
          r.regularHours,
          r.overtimeHours,
          r.wageCost,
          r.tasksCompleted,
        ]),
      };
    case "harvest_comparison":
      return {
        title: "Harvest Comparison Report",
        headers: ["Period", "Expected (kg)", "Actual (kg)", "Net (kg)", "Loss (kg)"],
        rows: summary.harvestComparison.map((r) => [
          r.period,
          r.expectedYieldKg,
          r.actualYieldKg,
          r.netYieldKg,
          r.lossKg,
        ]),
      };
    case "monthly_sales":
      return {
        title: "Monthly Sales Report",
        headers: ["Month", "Sales ($)", "Invoices"],
        rows: summary.monthlySales.map((r) => [r.month, r.sales, r.invoiceCount]),
      };
    case "monthly_expenses":
      return {
        title: "Monthly Expenses Report",
        headers: ["Month", "Expenses ($)"],
        rows: summary.monthlyExpenses.map((r) => [r.month, r.expenses]),
      };
    case "supplier_performance":
      return {
        title: "Supplier Performance Report",
        headers: ["Supplier", "Category", "Orders", "Total Spend ($)", "Paid ($)", "Outstanding ($)"],
        rows: summary.supplierPerformance.map((r) => [
          r.supplierName,
          r.category,
          r.orderCount,
          r.totalSpend,
          r.paidAmount,
          r.outstandingBalance,
        ]),
      };
    case "customer_performance":
      return {
        title: "Customer Performance Report",
        headers: ["Customer", "Category", "Invoices", "Total Invoiced ($)", "Paid ($)", "Outstanding ($)"],
        rows: summary.customerPerformance.map((r) => [
          r.customerName,
          r.category,
          r.invoiceCount,
          r.totalInvoiced,
          r.paidAmount,
          r.outstandingBalance,
        ]),
      };
    case "warehouse_performance":
      return {
        title: "Warehouse Performance Report",
        headers: ["Warehouse", "Batches", "Inventory Value ($)", "Capacity (kg)", "Occupied (kg)", "Utilization (%)"],
        rows: summary.warehousePerformance.map((r) => [
          r.warehouseName,
          r.batchCount,
          r.inventoryValue,
          r.totalCapacityKg,
          r.currentOccupancyKg,
          r.utilizationPercent,
        ]),
      };
  }
}

export function paginateRows<T>(rows: T[], page: number, limit: number) {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * limit;
  return {
    items: rows.slice(start, start + limit),
    meta: { page: safePage, limit, total, totalPages },
  };
}

/**
 * Lightweight executive KPI snapshot for the main `/dashboard` page.
 * Runs only the minimal parallel count/sum aggregations needed for the top KPI cards,
 * avoiding full chart/report breakdown queries on every dashboard load.
 */
export async function getExecutiveKpiSnapshot(
  context: TenantContext
): Promise<Pick<
  AnalyticsKpis,
  | "totalFarms"
  | "totalLandAreaHectares"
  | "totalPlots"
  | "activeCultivationCycles"
  | "activeCrops"
  | "totalEmployees"
  | "expectedProductionKg"
  | "actualProductionKg"
  | "totalInventoryValue"
  | "totalSales"
  | "totalExpenses"
  | "overallProfitability"
>> {
  await connectToDatabase();
  const orgId = new Types.ObjectId(context.organizationId);

  const perms = {
    farms: hasPermission(context.permissions, "farms.view"),
    crops: hasPermission(context.permissions, "crops.view"),
    cultivation: hasPermission(context.permissions, "cultivation.view"),
    employees: hasPermission(context.permissions, "employees.view"),
    inventory: hasPermission(context.permissions, "inventory.view"),
    harvest: hasPermission(context.permissions, "harvest.view"),
    sales: hasPermission(context.permissions, "sales.view"),
    finance: hasPermission(context.permissions, "finance.view"),
  };

  const [
    farmAgg,
    plotCount,
    activeCyclesCount,
    activeCropsCount,
    employeesCount,
    harvestAgg,
    invValAgg,
    salesAgg,
    poAgg,
    wageAgg,
    fuelAgg,
    maintAgg,
    manualTxAgg,
  ] = await Promise.all([
    perms.farms
      ? FarmModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              totalAreaHa: { $sum: { $ifNull: ["$totalAreaHectares", 0] } },
            },
          },
        ])
      : [],
    perms.farms
      ? PlotModel.countDocuments({ organizationId: orgId, deletedAt: null })
      : 0,
    perms.cultivation
      ? CultivationCycleModel.countDocuments({
          organizationId: orgId,
          deletedAt: null,
          status: { $in: ["active", "harvest_ready"] },
        })
      : 0,
    perms.crops
      ? CropModel.countDocuments({
          organizationId: orgId,
          deletedAt: null,
          status: "active",
        })
      : 0,
    perms.employees
      ? EmployeeModel.countDocuments({
          organizationId: orgId,
          deletedAt: null,
          status: "active",
        })
      : 0,
    perms.harvest
      ? HarvestRecordModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          {
            $group: {
              _id: null,
              expectedKg: { $sum: { $ifNull: ["$expectedYieldKg", 0] } },
              actualKg: { $sum: { $ifNull: ["$actualYieldKg", 0] } },
            },
          },
        ])
      : [],
    perms.inventory
      ? InventoryBatchModel.aggregate([
          {
            $match: {
              organizationId: orgId,
              deletedAt: null,
              quantityOnHand: { $gt: 0 },
            },
          },
          {
            $group: {
              _id: null,
              totalValue: {
                $sum: {
                  $multiply: [
                    { $ifNull: ["$quantityOnHand", 0] },
                    { $ifNull: ["$unitCost", 0] },
                  ],
                },
              },
            },
          },
        ])
      : [],
    perms.sales || perms.finance
      ? InvoiceModel.aggregate([
          {
            $match: {
              organizationId: orgId,
              deletedAt: null,
              status: { $nin: ["void", "cancelled"] },
            },
          },
          {
            $group: {
              _id: null,
              totalSales: { $sum: { $ifNull: ["$totalAmount", 0] } },
            },
          },
        ])
      : [],
    perms.finance
      ? PurchaseOrderModel.aggregate([
          {
            $match: {
              organizationId: orgId,
              deletedAt: null,
              status: { $nin: ["draft", "cancelled", "rejected"] },
            },
          },
          { $group: { _id: null, total: { $sum: { $ifNull: ["$totalAmount", 0] } } } },
        ])
      : [],
    perms.finance
      ? WageRecordModel.aggregate([
          {
            $match: {
              organizationId: orgId,
              deletedAt: null,
              status: { $in: ["approved", "paid"] },
            },
          },
          { $group: { _id: null, total: { $sum: { $ifNull: ["$totalGrossPay", 0] } } } },
        ])
      : [],
    perms.finance
      ? FuelRecordModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          { $group: { _id: null, total: { $sum: { $ifNull: ["$totalCost", 0] } } } },
        ])
      : [],
    perms.finance
      ? MaintenanceRecordModel.aggregate([
          { $match: { organizationId: orgId, deletedAt: null } },
          {
            $group: {
              _id: null,
              total: {
                $sum: { $ifNull: ["$actualCost", { $ifNull: ["$estimatedCost", 0] }] },
              },
            },
          },
        ])
      : [],
    perms.finance
      ? FinancialTransactionModel.aggregate([
          {
            $match: {
              organizationId: orgId,
              deletedAt: null,
              direction: "outflow",
              sourceType: { $in: ["manual", "other"] },
            },
          },
          { $group: { _id: null, total: { $sum: { $ifNull: ["$amount", 0] } } } },
        ])
      : [],
  ]);

  const totalSalesRaw = salesAgg[0]?.totalSales ?? 0;
  const totalExpensesRaw =
    (poAgg[0]?.total ?? 0) +
    (wageAgg[0]?.total ?? 0) +
    (fuelAgg[0]?.total ?? 0) +
    (maintAgg[0]?.total ?? 0) +
    (manualTxAgg[0]?.total ?? 0);

  return {
    totalFarms: perms.farms ? (farmAgg[0]?.count ?? 0) : null,
    totalLandAreaHectares: perms.farms
      ? round2(farmAgg[0]?.totalAreaHa ?? 0)
      : null,
    totalPlots: perms.farms ? plotCount : null,
    activeCultivationCycles: perms.cultivation ? activeCyclesCount : null,
    activeCrops: perms.crops ? activeCropsCount : null,
    totalEmployees: perms.employees ? employeesCount : null,
    expectedProductionKg: perms.harvest
      ? round2(harvestAgg[0]?.expectedKg ?? 0)
      : null,
    actualProductionKg: perms.harvest
      ? round2(harvestAgg[0]?.actualKg ?? 0)
      : null,
    totalInventoryValue: perms.inventory
      ? round2(invValAgg[0]?.totalValue ?? 0)
      : null,
    totalSales: perms.sales || perms.finance ? round2(totalSalesRaw) : null,
    totalExpenses: perms.finance ? round2(totalExpensesRaw) : null,
    overallProfitability: perms.finance
      ? round2(totalSalesRaw - totalExpensesRaw)
      : null,
  };
}
