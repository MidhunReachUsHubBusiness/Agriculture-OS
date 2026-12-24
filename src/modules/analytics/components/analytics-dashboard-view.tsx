"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Building2,
  CheckSquare,
  Clock,
  DollarSign,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Layers,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  Sprout,
  TrendingUp,
  Users,
  Wallet,
  Wheat,
} from "lucide-react";
import { toast } from "sonner";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";
import type { AnalyticsSection } from "../schemas/analytics.schema";
import type {
  AnalyticsFilterOptions,
  AnalyticsSummaryDTO,
} from "../services/analytics.service";

const CHART_COLORS = [
  "#166534",
  "#15803d",
  "#22c55e",
  "#84cc16",
  "#0f766e",
  "#d97706",
];

const SECTION_LABELS: Array<{ id: AnalyticsSection; label: string }> = [
  { id: "crop_production", label: "Crop Production" },
  { id: "farm_performance", label: "Farm Performance" },
  { id: "plot_productivity", label: "Plot Productivity" },
  { id: "cultivation_profitability", label: "Cultivation Profitability" },
  { id: "inventory_consumption", label: "Inventory Consumption" },
  { id: "labour_productivity", label: "Labour Productivity" },
  { id: "harvest_comparison", label: "Harvest Comparison" },
  { id: "monthly_sales", label: "Monthly Sales" },
  { id: "monthly_expenses", label: "Monthly Expenses" },
  { id: "supplier_performance", label: "Supplier Performance" },
  { id: "customer_performance", label: "Customer Performance" },
  { id: "warehouse_performance", label: "Warehouse Performance" },
];

function fmtCurrency(v: number | null): string {
  if (v === null) return "Restricted";
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtNumber(v: number | null, suffix = ""): string {
  if (v === null) return "Restricted";
  return `${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}${suffix}`;
}

interface ReportTablePayload {
  title: string;
  section: AnalyticsSection;
  headers: string[];
  rows: Array<Array<string | number | boolean | null>>;
}

interface ReportMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function AnalyticsDashboardView({
  initialSummary,
  options,
}: {
  initialSummary: AnalyticsSummaryDTO;
  options: AnalyticsFilterOptions;
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [loading, setLoading] = useState(false);

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [farmId, setFarmId] = useState("all");
  const [plotId, setPlotId] = useState("all");
  const [cropId, setCropId] = useState("all");
  const [cycleId, setCycleId] = useState("all");
  const [productCategory, setProductCategory] = useState("all");

  const [activeSection, setActiveSection] =
    useState<AnalyticsSection>("crop_production");
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<ReportTablePayload | null>(() => ({
    title: "Crop-wise Production Report",
    section: "crop_production",
    headers: ["Crop", "Expected (kg)", "Actual (kg)", "Net (kg)", "Loss (kg)", "Harvests"],
    rows: initialSummary.cropProduction.slice(0, 10).map((r) => [
      r.cropName,
      r.expectedYieldKg,
      r.actualYieldKg,
      r.netYieldKg,
      r.lossKg,
      r.harvestCount,
    ]),
  }));
  const [reportMeta, setReportMeta] = useState<ReportMeta>(() => ({
    page: 1,
    limit: 10,
    total: initialSummary.cropProduction.length,
    totalPages: Math.max(1, Math.ceil(initialSummary.cropProduction.length / 10)),
  }));
  const [loadingReport, setLoadingReport] = useState(false);

  function buildQueryParams(overrides?: Record<string, string | number>) {
    const params = new URLSearchParams();
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (farmId !== "all") params.set("farmId", farmId);
    if (plotId !== "all") params.set("plotId", plotId);
    if (cropId !== "all") params.set("cropId", cropId);
    if (cycleId !== "all") params.set("cultivationCycleId", cycleId);
    if (productCategory !== "all") params.set("productCategory", productCategory);
    if (overrides) {
      for (const [k, v] of Object.entries(overrides)) {
        params.set(k, String(v));
      }
    }
    return params.toString();
  }

  async function applyFilters() {
    setLoading(true);
    try {
      const qs = buildQueryParams();
      const { data } = await apiFetch<{ summary: AnalyticsSummaryDTO }>(
        `/api/analytics?${qs}`
      );
      setSummary(data.summary);
      await loadReportSection(activeSection, 1);
      toast.success("Analytics refreshed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to refresh analytics");
    } finally {
      setLoading(false);
    }
  }

  function resetFilters() {
    setDateFrom("");
    setDateTo("");
    setFarmId("all");
    setPlotId("all");
    setCropId("all");
    setCycleId("all");
    setProductCategory("all");
  }

  async function loadReportSection(section: AnalyticsSection, page = 1) {
    setActiveSection(section);
    setLoadingReport(true);
    setReportError(null);
    try {
      const qs = buildQueryParams({ section, page, limit: 10 });
      const res = await apiFetch<ReportTablePayload>(`/api/analytics/report?${qs}`);
      setReportData(res.data);
      const m = res.meta as Partial<ReportMeta> | undefined;
      if (m) {
        setReportMeta({
          page: m.page ?? 1,
          limit: m.limit ?? 10,
          total: m.total ?? 0,
          totalPages: m.totalPages ?? 1,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load report";
      setReportError(msg);
      toast.error(msg);
    } finally {
      setLoadingReport(false);
    }
  }

  function handleExport(format: "csv" | "excel" | "pdf") {
    const qs = buildQueryParams({ section: activeSection, format });
    window.open(`/api/analytics/export?${qs}`, "_blank", "noopener,noreferrer");
  }

  const availablePlots =
    farmId === "all"
      ? options.plots
      : options.plots.filter((p) => p.farmId === farmId);

  const { kpis } = summary;

  return (
    <div className="space-y-6">
      {/* Filter & Export Bar (hidden on print) */}
      <Card className="print:hidden">
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Filter className="size-4 text-primary" />
              Dashboard Filters
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => handleExport("csv")}>
                <Download className="size-3.5" />
                CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport("excel")}>
                <FileSpreadsheet className="size-3.5" />
                Excel (.xls)
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport("pdf")}>
                <FileText className="size-3.5" />
                PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="size-3.5" />
                Print Report
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                From Date
              </label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                To Date
              </label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                Farm
              </label>
              <select
                value={farmId}
                onChange={(e) => {
                  setFarmId(e.target.value);
                  setPlotId("all");
                }}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="all">All Farms</option>
                {options.farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                Plot
              </label>
              <select
                value={plotId}
                onChange={(e) => setPlotId(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="all">All Plots</option>
                {availablePlots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                Crop
              </label>
              <select
                value={cropId}
                onChange={(e) => setCropId(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="all">All Crops</option>
                {options.crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                Cultivation Cycle
              </label>
              <select
                value={cycleId}
                onChange={(e) => setCycleId(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="all">All Cycles</option>
                {options.cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                Product Category
              </label>
              <select
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="all">All Categories</option>
                {options.productCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <Button size="sm" onClick={applyFilters} disabled={loading} className="flex-1">
                {loading && <RefreshCw className="size-3.5 animate-spin" />}
                Apply Filters
              </Button>
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                Reset
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 15 Executive KPI Cards */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Executive KPIs
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard
            title="Total Farms"
            value={fmtNumber(kpis.totalFarms)}
            subtitle="Registered farm entities"
            icon={Building2}
          />
          <StatCard
            title="Total Land Area"
            value={fmtNumber(kpis.totalLandAreaHectares, " ha")}
            subtitle="Combined farm capacity"
            icon={MapPin}
          />
          <StatCard
            title="Total Plots"
            value={fmtNumber(kpis.totalPlots)}
            subtitle="Tracked land plots"
            icon={Layers}
          />
          <StatCard
            title="Active Cycles"
            value={fmtNumber(kpis.activeCultivationCycles)}
            subtitle="Active / harvest ready"
            icon={Sprout}
          />
          <StatCard
            title="Active Crops"
            value={fmtNumber(kpis.activeCrops)}
            subtitle="Crop master catalogue"
            icon={Wheat}
          />
          <StatCard
            title="Total Employees"
            value={fmtNumber(kpis.totalEmployees)}
            subtitle="Active workforce"
            icon={Users}
          />
          <StatCard
            title="Pending Tasks"
            value={fmtNumber(kpis.pendingTasks)}
            subtitle="Draft to in-progress"
            icon={Clock}
          />
          <StatCard
            title="Completed Tasks"
            value={fmtNumber(kpis.completedTasks)}
            subtitle="Completed & verified"
            icon={CheckSquare}
          />
          <StatCard
            title="Expected Production"
            value={fmtNumber(kpis.expectedProductionKg, " kg")}
            subtitle="Planned harvest output"
            icon={Wheat}
          />
          <StatCard
            title="Actual Production"
            value={fmtNumber(kpis.actualProductionKg, " kg")}
            subtitle="Recorded harvest yield"
            icon={TrendingUp}
          />
          <StatCard
            title="Inventory Value"
            value={fmtCurrency(kpis.totalInventoryValue)}
            subtitle="On-hand batch valuation"
            icon={Package}
          />
          <StatCard
            title="Total Expenses"
            value={fmtCurrency(kpis.totalExpenses)}
            subtitle="PO + wages + ops + manual"
            icon={Wallet}
          />
          <StatCard
            title="Total Sales"
            value={fmtCurrency(kpis.totalSales)}
            subtitle="Non-void invoiced sales"
            icon={DollarSign}
          />
          <StatCard
            title="Outstanding Payments"
            value={fmtCurrency(kpis.outstandingPayments)}
            subtitle={
              kpis.outstandingReceivables !== null && kpis.outstandingPayables !== null
                ? `AR ${fmtCurrency(kpis.outstandingReceivables)} | AP ${fmtCurrency(kpis.outstandingPayables)}`
                : "Permission restricted"
            }
            icon={Clock}
          />
          <StatCard
            title="Overall Profitability"
            value={fmtCurrency(kpis.overallProfitability)}
            subtitle={
              kpis.profitMarginPercent !== null
                ? `Margin: ${kpis.profitMarginPercent.toFixed(1)}%`
                : "Permission restricted"
            }
            icon={TrendingUp}
          />
        </div>
      </section>

      {/* Primary Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Monthly Sales vs Expenses
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {summary.monthlyCashTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No financial trend records for the selected filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={summary.monthlyCashTrend}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="sales"
                    name="Sales ($)"
                    stroke="#166534"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses ($)"
                    stroke="#b45309"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net ($)"
                    stroke="#0f766e"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Crop-wise Production (Expected vs Actual kg)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {summary.cropProduction.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No harvest production records match the selected filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.cropProduction}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                  <XAxis dataKey="cropName" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="expectedYieldKg"
                    name="Expected (kg)"
                    fill="#86efac"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="actualYieldKg"
                    name="Actual (kg)"
                    fill="#166534"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Farm-wise Harvest Output (kg)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {summary.farmPerformance.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No farm performance data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.farmPerformance}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                  <XAxis dataKey="farmName" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar
                    dataKey="harvestKg"
                    name="Net Harvest (kg)"
                    fill="#15803d"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Inventory Consumption by Category ($)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {summary.inventoryConsumption.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No inventory consumption transactions recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.inventoryConsumption}
                    dataKey="totalValue"
                    nameKey="categoryType"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label
                  >
                    {summary.inventoryConsumption.map((entry, idx) => (
                      <Cell
                        key={entry.categoryType}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Paginated Detailed Reports Section */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">
              Detailed Analytical Reports (Paginated)
            </CardTitle>
            <Badge variant="outline">
              Last generated: {new Date(summary.generatedAt).toLocaleString()}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-1.5 print:hidden">
            {SECTION_LABELS.map((sec) => (
              <Button
                key={sec.id}
                size="sm"
                variant={activeSection === sec.id ? "default" : "outline"}
                onClick={() => loadReportSection(sec.id, 1)}
              >
                {sec.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {reportError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {reportError}
            </div>
          )}
          {loadingReport ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Loading report rows...
            </div>
          ) : !reportData ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Select any report tab above to load paginated records from MongoDB aggregations.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{reportData.title}</h3>
                <span className="text-xs text-muted-foreground">
                  {reportMeta.total} total row(s)
                </span>
              </div>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      {reportData.headers.map((h) => (
                        <th key={h} className="px-4 py-2.5">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {reportData.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={reportData.headers.length}
                          className="px-4 py-8 text-center text-muted-foreground"
                        >
                          No records match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      reportData.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-muted/30">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-4 py-2.5">
                              {cell === null || cell === undefined
                                ? "-"
                                : typeof cell === "number"
                                ? cell.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                  })
                                : String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between print:hidden">
                <span className="text-xs text-muted-foreground">
                  Page {reportMeta.page} of {reportMeta.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={reportMeta.page <= 1}
                    onClick={() =>
                      loadReportSection(activeSection, reportMeta.page - 1)
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={reportMeta.page >= reportMeta.totalPages}
                    onClick={() =>
                      loadReportSection(activeSection, reportMeta.page + 1)
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
