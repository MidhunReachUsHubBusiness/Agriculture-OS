import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { analyticsFilterSchema } from "@/modules/analytics/schemas/analytics.schema";
import {
  getAnalyticsDashboardSummary,
  getAnalyticsFilterOptions,
} from "@/modules/analytics/services/analytics.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext();
    const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
    const filters = analyticsFilterSchema.parse(rawParams);
    const [summary, options] = await Promise.all([
      getAnalyticsDashboardSummary(context, filters),
      getAnalyticsFilterOptions(context),
    ]);
    return apiOk({ summary, options });
  } catch (error) {
    return handleApiError(error);
  }
}
