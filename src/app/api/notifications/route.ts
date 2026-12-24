import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { createNotificationPayloadSchema } from "@/modules/notifications/schemas/notifications.schema";
import {
  dispatchNotification,
  listUserNotifications,
} from "@/modules/notifications/services/notification.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext();
    const unreadOnly = request.nextUrl.searchParams.get("unreadOnly") === "true";
    const category = request.nextUrl.searchParams.get("category") ?? undefined;
    const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "50");
    const result = await listUserNotifications(context, {
      unreadOnly,
      category,
      limit: Number.isFinite(limitParam) ? limitParam : 50,
    });
    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("organization.manage");
    const parsed = createNotificationPayloadSchema.parse(await request.json());
    const result = await dispatchNotification({
      organizationId: context.organizationId,
      recipientUserId: parsed.recipientUserId ?? context.userId,
      category: parsed.category,
      priority: parsed.priority,
      title: parsed.title,
      message: parsed.message,
      actionUrl: parsed.actionUrl,
      channels: parsed.channels,
      dedupeKey: parsed.dedupeKey,
      actorUserId: context.userId,
    });
    return apiCreated(result);
  } catch (error) {
    return handleApiError(error);
  }
}
