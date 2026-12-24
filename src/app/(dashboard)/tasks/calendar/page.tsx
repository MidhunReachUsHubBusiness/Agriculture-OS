import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { listFarms } from "@/modules/farms/services/farm.service";
import { TaskCalendarView } from "@/modules/tasks/components/task-calendar-view";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import {
  listTasks,
  listTaskTeamMembers,
} from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function TaskCalendarPage() {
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

  const [tasksRes, farmsRes, teamMembers] = await Promise.all([
    listTasks(access.context, { page: 1, limit: 100, sortBy: "dueDate" }),
    hasPermission(access.context.permissions, "farms.view")
      ? listFarms(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
    listTaskTeamMembers(access.context),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Field Operations Calendar"
        description="Monthly schedule and deadline overview across farms, field workers, and crop operations."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "Task Calendar" },
        ]}
        actions={
          <Link
            href="/tasks/list"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            List View
          </Link>
        }
      />

      <TaskCalendarView
        tasks={tasksRes.items}
        farms={farmsRes.items}
        teamMembers={teamMembers}
        canCreate={hasPermission(access.context.permissions, "tasks.create")}
      />
    </div>
  );
}
