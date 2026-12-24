import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getFarmDashboardStats } from "@/modules/farms/services/farm.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("farms.view");
    const stats = await getFarmDashboardStats(context);
    return apiOk(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
