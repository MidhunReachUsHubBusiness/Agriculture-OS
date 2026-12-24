import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getHarvestDashboardStats } from "@/modules/harvest/services/harvest.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("harvest.view");
    const stats = await getHarvestDashboardStats(context);
    return apiOk(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
