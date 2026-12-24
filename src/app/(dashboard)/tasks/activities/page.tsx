import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationActivities } from "@/modules/cultivation/services/cultivation.service";
import { FieldActivityRecordsView } from "@/modules/tasks/components/field-activity-records-view";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import { listTasks } from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function FieldActivityRecordsPage() {
  const access = await resolveTaskPageContext("tasks.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const canViewCultivation = hasPermission(
    access.context.permissions,
    "cultivation.view"
  );

  const [completedRes, verifiedRes, activitiesRes] = await Promise.all([
    listTasks(access.context, { page: 1, limit: 50, status: "completed" }),
    listTasks(access.context, { page: 1, limit: 50, status: "verified" }),
    canViewCultivation
      ? listCultivationActivities(access.context, { page: 1, limit: 50 })
      : Promise.resolve({ items: [] }),
  ]);

  const combinedTasks = [...verifiedRes.items, ...completedRes.items].sort(
    (a, b) =>
      (b.completedAt ?? b.dueDate).localeCompare(a.completedAt ?? a.dueDate)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Field Activity Records"
        description="Unified operational record of completed task reports, worker field evidence, and synced cultivation activities."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "Field Activity Records" },
        ]}
        actions={
          <Link
            href="/tasks/timeline"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View Audit Timeline
          </Link>
        }
      />

      <FieldActivityRecordsView
        completedOrVerifiedTasks={combinedTasks}
        cultivationActivities={activitiesRes.items}
      />
    </div>
  );
}
