import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { markNotificationRead } from "@/modules/notifications/services/notification.service";

export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext();
    const { id } = await params;
    return apiOk(await markNotificationRead(context, objectIdSchema.parse(id)));
  } catch (error) {
    return handleApiError(error);
  }
}
