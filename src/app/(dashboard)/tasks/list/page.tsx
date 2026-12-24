import Link from "next/link";
import { CalendarDays, UserCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { listFarms } from "@/modules/farms/services/farm.service";
import { TaskListingView } from "@/modules/tasks/components/task-listing-view";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import {
  listTasks,
  listTaskTeamMembers,
} from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function TaskListingPage() {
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
    listTasks(access.context, { page: 1, limit: 20, sortBy: "dueDate" }),
    hasPermission(access.context.permissions, "farms.view")
      ? listFarms(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
    listTaskTeamMembers(access.context),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Task Listing"
        description="Search, filter, prioritize, and inspect all field work orders across farms, plots, and cultivation cycles."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "Task Listing" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tasks/my"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <UserCheck className="size-4" />
              My Tasks
            </Link>
            <Link
              href="/tasks/calendar"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <CalendarDays className="size-4" />
              Task Calendar
            </Link>
          </div>
        }
      />

      <TaskListingView
        initialItems={tasksRes.items}
        initialMeta={tasksRes.meta}
        farms={farmsRes.items}
        teamMembers={teamMembers}
        canCreate={hasPermission(access.context.permissions, "tasks.create")}
      />
    </div>
  );
}
