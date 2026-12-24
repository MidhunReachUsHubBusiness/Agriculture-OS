import { NextRequest, NextResponse } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { handleApiError } from "@/lib/utils/api-response";
import {
  ANALYTICS_SECTIONS,
  analyticsExportQuerySchema,
} from "@/modules/analytics/schemas/analytics.schema";
import {
  extractSectionTable,
  getAnalyticsDashboardSummary,
} from "@/modules/analytics/services/analytics.service";
import {
  buildCsvReport,
  buildExcelXmlReport,
  buildPdfReport,
} from "@/modules/analytics/utils/export";

function fmtMoney(v: number | null): string {
  if (v === null) return "Restricted";
  return `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext();
    const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = analyticsExportQuerySchema.parse(rawParams);
    const summary = await getAnalyticsDashboardSummary(context, parsed);
    const table = extractSectionTable(summary, parsed.section);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const safeBase = `agricore-${parsed.section}-${dateStamp}`;

    if (parsed.format === "csv") {
      const csv = buildCsvReport(table.headers, table.rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeBase}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (parsed.format === "excel") {
      const sheets = [
        {
          name: "Executive KPIs",
          headers: ["Metric", "Value"],
          rows: [
            ["Total Farms", summary.kpis.totalFarms ?? "Restricted"],
            ["Total Land Area (ha)", summary.kpis.totalLandAreaHectares ?? "Restricted"],
            ["Total Plots", summary.kpis.totalPlots ?? "Restricted"],
            ["Active Cultivation Cycles", summary.kpis.activeCultivationCycles ?? "Restricted"],
            ["Active Crops", summary.kpis.activeCrops ?? "Restricted"],
            ["Total Employees", summary.kpis.totalEmployees ?? "Restricted"],
            ["Pending Tasks", summary.kpis.pendingTasks ?? "Restricted"],
            ["Completed Tasks", summary.kpis.completedTasks ?? "Restricted"],
            ["Expected Production (kg)", summary.kpis.expectedProductionKg ?? "Restricted"],
            ["Actual Production (kg)", summary.kpis.actualProductionKg ?? "Restricted"],
            ["Total Inventory Value", summary.kpis.totalInventoryValue ?? "Restricted"],
            ["Total Expenses", summary.kpis.totalExpenses ?? "Restricted"],
            ["Total Sales", summary.kpis.totalSales ?? "Restricted"],
            ["Outstanding Payments", summary.kpis.outstandingPayments ?? "Restricted"],
            ["Overall Profitability", summary.kpis.overallProfitability ?? "Restricted"],
          ],
        },
        ...ANALYTICS_SECTIONS.map((sec) => {
          const t = extractSectionTable(summary, sec);
          return {
            name: t.title.replace(/ Report$/, ""),
            headers: t.headers,
            rows: t.rows,
          };
        }),
      ];

      const xml = buildExcelXmlReport(`AgriCore ERP Analytics (${dateStamp})`, sheets);
      return new NextResponse(xml, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.ms-excel; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeBase}.xls"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const pdfBuffer = buildPdfReport({
      title: `AgriCore ERP — ${table.title}`,
      subtitle: `Generated ${dateStamp} | Date Range: ${parsed.dateFrom ?? "All"} to ${parsed.dateTo ?? "Present"}`,
      kpis: [
        { label: "Total Sales", value: fmtMoney(summary.kpis.totalSales) },
        { label: "Total Expenses", value: fmtMoney(summary.kpis.totalExpenses) },
        { label: "Profitability", value: fmtMoney(summary.kpis.overallProfitability) },
        {
          label: "Actual Production",
          value:
            summary.kpis.actualProductionKg !== null
              ? `${summary.kpis.actualProductionKg.toLocaleString()} kg`
              : "Restricted",
        },
        {
          label: "Inventory Value",
          value: fmtMoney(summary.kpis.totalInventoryValue),
        },
      ],
      headers: table.headers,
      rows: table.rows,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeBase}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
