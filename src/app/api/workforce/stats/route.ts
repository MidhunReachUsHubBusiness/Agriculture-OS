import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getWorkforceDashboardStats } from "@/modules/workforce/services/workforce.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("employees.view");
    const stats = await getWorkforceDashboardStats(context);
    return apiOk(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
