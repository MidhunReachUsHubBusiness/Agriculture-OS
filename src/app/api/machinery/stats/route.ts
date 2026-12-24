import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getMachineryDashboardStats } from "@/modules/machinery/services/machinery.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("machinery.view");
    const stats = await getMachineryDashboardStats(context);
    return apiOk(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
