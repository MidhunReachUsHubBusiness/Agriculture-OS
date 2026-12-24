import Link from "next/link";
import { CalendarDays, ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { MyTasksView } from "@/modules/tasks/components/my-tasks-view";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import { listTasks } from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function MyTasksPage() {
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

  const tasksRes = await listTasks(access.context, {
    page: 1,
    limit: 100,
    scope: "my",
    sortBy: "dueDate",
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Field Tasks"
        description="Execute assigned tasks, upload photographic proof or documents, report problems, and submit completed work for verification."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "My Tasks" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tasks/calendar"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <CalendarDays className="size-4" />
              Calendar
            </Link>
            <Link
              href="/tasks/list"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ClipboardList className="size-4" />
              All Tasks
            </Link>
          </div>
        }
      />

      <MyTasksView
        tasks={tasksRes.items}
        canUpdate={hasPermission(access.context.permissions, "tasks.update")}
      />
    </div>
  );
}
