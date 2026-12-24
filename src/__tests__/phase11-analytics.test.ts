import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));

import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import { ForbiddenError } from "@/lib/utils/errors";
import {
  extractSectionTable,
  getAnalyticsDashboardSummary,
  paginateRows,
} from "@/modules/analytics/services/analytics.service";
import {
  buildCsvReport,
  buildExcelXmlReport,
  buildPdfReport,
} from "@/modules/analytics/utils/export";
import { CropModel } from "@/modules/crops/models/crop.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { FinancialTransactionModel } from "@/modules/finance/models/financial-transaction.model";
import { HarvestBatchModel } from "@/modules/harvest/models/harvest-batch.model";
import { HarvestRecordModel } from "@/modules/harvest/models/harvest-record.model";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryTransactionModel } from "@/modules/inventory/models/inventory-transaction.model";
import { FuelRecordModel } from "@/modules/machinery/models/fuel-record.model";
import { MaintenanceRecordModel } from "@/modules/machinery/models/maintenance-record.model";
import { PurchaseOrderModel } from "@/modules/purchasing/models/purchase-order.model";
import { SupplierModel } from "@/modules/purchasing/models/supplier.model";
import { CustomerModel } from "@/modules/sales/models/customer.model";
import { InvoiceModel } from "@/modules/sales/models/invoice.model";
import { FieldTaskModel } from "@/modules/tasks/models/field-task.model";
import { StorageLocationModel } from "@/modules/warehouses/models/storage-location.model";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import { AttendanceModel } from "@/modules/workforce/models/attendance.model";
import { EmployeeModel } from "@/modules/workforce/models/employee.model";
import { WageRecordModel } from "@/modules/workforce/models/wage-record.model";

function makeQueryMock<T>(value: T) {
  const query = {
    select: () => query,
    sort: () => query,
    skip: () => query,
    limit: () => query,
    lean: async () => value,
  };
  return query;
}

const ORG_ID = new Types.ObjectId().toHexString();
const OTHER_ORG_ID = new Types.ObjectId().toHexString();
const USER_ID = new Types.ObjectId().toHexString();

const ownerContext: TenantContext = {
  userId: USER_ID,
  organizationId: ORG_ID,
  roleId: new Types.ObjectId().toHexString(),
  roleName: "Organization Owner",
  permissions: [
    "farms.view",
    "crops.view",
    "cultivation.view",
    "tasks.view",
    "employees.view",
    "inventory.view",
    "purchasing.view",
    "harvest.view",
    "sales.view",
    "finance.view",
  ],
};

const workerContext: TenantContext = {
  userId: USER_ID,
  organizationId: ORG_ID,
  roleId: new Types.ObjectId().toHexString(),
  roleName: "Field Worker",
  permissions: ["tasks.view"],
};

describe("Phase 11 — Agriculture ERP Dashboard & Analytics", () => {
  beforeEach(() => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue(
      {} as Awaited<ReturnType<typeof dbModule.connectToDatabase>>
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("Export utilities", () => {
    it("generates RFC-4180 CSV with UTF-8 BOM and proper escaping", () => {
      const csv = buildCsvReport(
        ["Crop", "Notes"],
        [["Wheat, Hard", 'Grade "A"']]
      );
      expect(csv.startsWith("\uFEFF")).toBe(true);
      expect(csv).toContain('"Wheat, Hard"');
      expect(csv).toContain('"Grade ""A"""');
    });

    it("generates multi-sheet Excel SpreadsheetML XML", () => {
      const xml = buildExcelXmlReport("Test Report", [
        {
          name: "KPIs",
          headers: ["Metric", "Value"],
          rows: [["Total Sales", 12500.5]],
        },
        {
          name: "Crop/Prod: 2026",
          headers: ["Crop", "Yield"],
          rows: [["Rice", 4000]],
        },
      ]);
      expect(xml).toContain("<Workbook");
      expect(xml).toContain('ss:Name="KPIs"');
      expect(xml).toContain('ss:Type="Number">12500.5</Data>');
      expect(xml).toContain('ss:Name="Crop Prod  2026"');
    });

    it("generates valid binary PDF 1.4 buffer with header, table, and EOF", () => {
      const buf = buildPdfReport({
        title: "AgriCore ERP Report",
        subtitle: "Date Range: All",
        kpis: [{ label: "Sales", value: "$10,000" }],
        headers: ["Crop", "Actual (kg)"],
        rows: [
          ["Wheat", 5200],
          ["Corn", 3100],
        ],
      });
      const content = buf.toString("utf8");
      expect(content.startsWith("%PDF-1.4")).toBe(true);
      expect(content).toContain("AgriCore ERP Report");
      expect(content).toContain("Wheat");
      expect(content).toContain("%%EOF");
    });
  });

  describe("Tenant isolation & permission masking", () => {
    it("rejects mismatched organizationId query parameters", async () => {
      await expect(
        getAnalyticsDashboardSummary(ownerContext, {
          organizationId: OTHER_ORG_ID,
          page: 1,
          limit: 10,
        })
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("masks financial, sales, farm, and inventory KPIs for users without those permissions", async () => {
      vi.spyOn(FieldTaskModel, "aggregate").mockResolvedValue([
        { pending: 4, completed: 9 },
      ]);

      const summary = await getAnalyticsDashboardSummary(workerContext, {
        page: 1,
        limit: 10,
      });

      expect(summary.kpis.pendingTasks).toBe(4);
      expect(summary.kpis.completedTasks).toBe(9);
      expect(summary.kpis.totalSales).toBeNull();
      expect(summary.kpis.totalExpenses).toBeNull();
      expect(summary.kpis.overallProfitability).toBeNull();
      expect(summary.kpis.totalFarms).toBeNull();
      expect(summary.kpis.totalInventoryValue).toBeNull();
      expect(summary.supplierPerformance).toEqual([]);
      expect(summary.customerPerformance).toEqual([]);
    });
  });

  describe("Aggregations, profitability & pagination", () => {
    it("computes exact KPIs, profitability margin, warehouse utilization, and pagination", async () => {
      const farmId = new Types.ObjectId();
      const whId = new Types.ObjectId();
      const cropId = new Types.ObjectId();

      vi.spyOn(FarmModel, "aggregate").mockResolvedValue([
        { count: 2, totalAreaHa: 150.5 },
      ]);
      vi.spyOn(FarmModel, "find").mockReturnValue(
        makeQueryMock([{ _id: farmId, name: "North Farm", totalAreaHectares: 150.5 }]) as never
      );
      vi.spyOn(PlotModel, "countDocuments").mockResolvedValue(6);
      vi.spyOn(PlotModel, "aggregate").mockResolvedValue([{ _id: farmId, count: 6 }]);
      vi.spyOn(PlotModel, "find").mockReturnValue(makeQueryMock([]) as never);
      vi.spyOn(CultivationCycleModel, "countDocuments").mockResolvedValue(3);
      vi.spyOn(CultivationCycleModel, "aggregate").mockResolvedValue([
        { _id: farmId, count: 3 },
      ]);
      vi.spyOn(CultivationCycleModel, "find").mockReturnValue(makeQueryMock([]) as never);
      vi.spyOn(CropModel, "countDocuments").mockResolvedValue(4);
      vi.spyOn(CropModel, "find").mockReturnValue(
        makeQueryMock([{ _id: cropId, name: "Wheat" }]) as never
      );
      vi.spyOn(EmployeeModel, "countDocuments").mockResolvedValue(18);
      vi.spyOn(EmployeeModel, "find").mockReturnValue(makeQueryMock([]) as never);
      vi.spyOn(FieldTaskModel, "aggregate").mockResolvedValue([
        { pending: 5, completed: 20 },
      ]);
      vi.spyOn(HarvestRecordModel, "aggregate")
        .mockResolvedValueOnce([{ expectedKg: 10000, actualKg: 9500, netKg: 9200, lossKg: 300 }])
        .mockResolvedValueOnce([{ _id: cropId, expectedYieldKg: 10000, actualYieldKg: 9500, netYieldKg: 9200, lossKg: 300, harvestCount: 2 }])
        .mockResolvedValueOnce([{ _id: "2026-11", expectedYieldKg: 10000, actualYieldKg: 9500, netYieldKg: 9200, lossKg: 300 }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ _id: farmId, harvestKg: 9200 }]);
      vi.spyOn(InventoryBatchModel, "aggregate")
        .mockResolvedValueOnce([{ totalValue: 25000 }])
        .mockResolvedValueOnce([{ _id: whId, batchCount: 4, inventoryValue: 25000 }]);
      vi.spyOn(InvoiceModel, "aggregate")
        .mockResolvedValueOnce([{ totalSales: 50000, balanceDue: 8000 }])
        .mockResolvedValueOnce([{ _id: "2026-11", sales: 50000, invoiceCount: 5 }])
        .mockResolvedValueOnce([]);
      vi.spyOn(PurchaseOrderModel, "aggregate")
        .mockResolvedValueOnce([{ total: 12000 }])
        .mockResolvedValueOnce([{ _id: "2026-11", total: 12000 }])
        .mockResolvedValueOnce([]);
      vi.spyOn(WageRecordModel, "aggregate")
        .mockResolvedValueOnce([{ total: 8000 }])
        .mockResolvedValueOnce([{ _id: "2026-11", total: 8000 }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      vi.spyOn(FinancialTransactionModel, "aggregate")
        .mockResolvedValueOnce([{ total: 2000 }])
        .mockResolvedValueOnce([{ _id: "2026-11", total: 2000 }])
        .mockResolvedValueOnce([]);
      vi.spyOn(FuelRecordModel, "aggregate")
        .mockResolvedValueOnce([{ total: 1500 }])
        .mockResolvedValueOnce([{ _id: "2026-11", total: 1500 }]);
      vi.spyOn(MaintenanceRecordModel, "aggregate")
        .mockResolvedValueOnce([{ total: 500 }])
        .mockResolvedValueOnce([{ _id: "2026-11", total: 500 }]);
      vi.spyOn(CustomerModel, "aggregate").mockResolvedValue([{ total: 8000 }]);
      vi.spyOn(CustomerModel, "find").mockReturnValue(makeQueryMock([]) as never);
      vi.spyOn(SupplierModel, "aggregate").mockResolvedValue([{ total: 3000 }]);
      vi.spyOn(SupplierModel, "find").mockReturnValue(makeQueryMock([]) as never);
      vi.spyOn(InventoryTransactionModel, "aggregate").mockResolvedValue([]);
      vi.spyOn(AttendanceModel, "aggregate").mockResolvedValue([]);
      vi.spyOn(HarvestBatchModel, "find").mockReturnValue(makeQueryMock([]) as never);
      vi.spyOn(WarehouseModel, "find").mockReturnValue(
        makeQueryMock([{ _id: whId, name: "Main Silo" }]) as never
      );
      vi.spyOn(StorageLocationModel, "aggregate").mockResolvedValue([
        { _id: whId, totalCapacityKg: 20000, currentOccupancyKg: 10000 },
      ]);

      const summary = await getAnalyticsDashboardSummary(ownerContext, {
        page: 1,
        limit: 10,
      });

      // Sales 50000 - Expenses (12000 + 8000 + 2000 + 1500 + 500 = 24000) = 26000
      expect(summary.kpis.totalSales).toBe(50000);
      expect(summary.kpis.totalExpenses).toBe(24000);
      expect(summary.kpis.overallProfitability).toBe(26000);
      expect(summary.kpis.profitMarginPercent).toBe(52);
      expect(summary.kpis.outstandingPayments).toBe(11000);
      expect(summary.monthlyExpenses).toEqual([{ month: "2026-11", expenses: 24000 }]);
      expect(summary.warehousePerformance[0]?.utilizationPercent).toBe(50);

      const table = extractSectionTable(summary, "crop_production");
      expect(table.rows).toHaveLength(1);
      expect(table.rows[0]?.[0]).toBe("Wheat");

      const paged = paginateRows([1, 2, 3, 4, 5], 2, 2);
      expect(paged.items).toEqual([3, 4]);
      expect(paged.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
    });
  });
});
