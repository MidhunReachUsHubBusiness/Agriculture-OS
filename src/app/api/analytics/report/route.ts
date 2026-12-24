import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { analyticsReportQuerySchema } from "@/modules/analytics/schemas/analytics.schema";
import {
  extractSectionTable,
  getAnalyticsDashboardSummary,
  paginateRows,
} from "@/modules/analytics/services/analytics.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext();
    const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = analyticsReportQuerySchema.parse(rawParams);
    const summary = await getAnalyticsDashboardSummary(context, parsed);
    const table = extractSectionTable(summary, parsed.section);
    const paged = paginateRows(table.rows, parsed.page, parsed.limit);

    return apiOk(
      {
        title: table.title,
        section: parsed.section,
        headers: table.headers,
        rows: paged.items,
      },
      200,
      paged.meta
    );
  } catch (error) {
    return handleApiError(error);
  }
}
