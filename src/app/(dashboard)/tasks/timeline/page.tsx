import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { TaskTimelineView } from "@/modules/tasks/components/task-timeline-view";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import { listTaskHistory } from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function TaskActivityTimelinePage() {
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

  const historyRes = await listTaskHistory(access.context, {
    page: 1,
    limit: 25,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Field Operations Activity Timeline"
        description="Immutable audit log of task creations, reassignments, worker status changes, verifications, problem reports, and cultivation syncs."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "Activity Timeline" },
        ]}
        actions={
          <Link
            href="/tasks/activities"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Field Activity Records
          </Link>
        }
      />

      <TaskTimelineView
        initialItems={historyRes.items}
        initialMeta={historyRes.meta}
      />
    </div>
  );
}
