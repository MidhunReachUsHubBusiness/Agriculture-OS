import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getCultivationDashboardStats } from "@/modules/cultivation/services/cultivation.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("cultivation.view");
    const stats = await getCultivationDashboardStats(context);
    return apiOk(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
