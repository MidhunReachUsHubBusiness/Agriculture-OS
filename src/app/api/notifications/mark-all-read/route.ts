import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { markAllNotificationsRead } from "@/modules/notifications/services/notification.service";

export async function POST() {
  try {
    const context = await requireOrganizationContext();
    return apiOk(await markAllNotificationsRead(context));
  } catch (error) {
    return handleApiError(error);
  }
}
