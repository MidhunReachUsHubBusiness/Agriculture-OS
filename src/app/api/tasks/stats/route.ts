import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getTaskDashboardStats } from "@/modules/tasks/services/task.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("tasks.view");
    const stats = await getTaskDashboardStats(context);
    return apiOk(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
