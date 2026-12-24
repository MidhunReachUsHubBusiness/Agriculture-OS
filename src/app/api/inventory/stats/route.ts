import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getInventoryDashboardStats } from "@/modules/inventory/services/inventory.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("inventory.view");
    const stats = await getInventoryDashboardStats(context);
    return apiOk(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
