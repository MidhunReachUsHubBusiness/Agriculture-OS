import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { NotificationsCenterView } from "@/modules/notifications/components/notifications-center-view";
import {
  getUserNotificationPreferences,
  listUserNotifications,
} from "@/modules/notifications/services/notification.service";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  const context = await requireOrganizationContext();
  const [list, preferences] = await Promise.all([
    listUserNotifications(context, { limit: 100 }),
    getUserNotificationPreferences(context.organizationId, context.userId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        description="In-app alerts, delivery tracking, and per-user notification channel preferences."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Notifications" },
        ]}
      />
      <NotificationsCenterView
        initialItems={list.items}
        initialUnreadCount={list.unreadCount}
        initialPreferences={preferences}
      />
    </div>
  );
}
