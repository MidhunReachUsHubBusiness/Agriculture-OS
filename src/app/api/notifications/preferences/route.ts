import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { updatePreferencesPayloadSchema } from "@/modules/notifications/schemas/notifications.schema";
import {
  getUserNotificationPreferences,
  updateUserNotificationPreferences,
} from "@/modules/notifications/services/notification.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext();
    return apiOk(
      await getUserNotificationPreferences(
        context.organizationId,
        context.userId
      )
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const context = await requireOrganizationContext();
    const parsed = updatePreferencesPayloadSchema.parse(await request.json());
    return apiOk(await updateUserNotificationPreferences(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
