import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { TeamTasksView } from "@/modules/tasks/components/team-tasks-view";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import {
  getTaskDashboardStats,
  listTasks,
  listTaskTeamMembers,
} from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function TeamTaskManagementPage() {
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

  const canAssign = hasPermission(access.context.permissions, "tasks.assign");
  const canVerify = hasPermission(access.context.permissions, "tasks.verify");

  if (!canAssign && !canVerify) {
    return (
      <ErrorState
        title="Permission Required"
        description="Team task management requires tasks.assign or tasks.verify permission."
        backHref="/tasks/my"
      />
    );
  }

  const [tasksRes, stats, teamMembers] = await Promise.all([
    listTasks(access.context, { page: 1, limit: 100, sortBy: "dueDate" }),
    getTaskDashboardStats(access.context),
    listTaskTeamMembers(access.context),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Task Management & Supervisor Review"
        description="Assign pending field work, review completed submissions, approve or reject work, and monitor worker productivity."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "Team Management" },
        ]}
        actions={
          hasPermission(access.context.permissions, "tasks.create") ? (
            <Link href="/tasks/new" className={buttonVariants({ size: "sm" })}>
              <Plus className="size-4" />
              Create & Assign Task
            </Link>
          ) : undefined
        }
      />

      <TeamTasksView
        tasks={tasksRes.items}
        stats={stats}
        teamMembers={teamMembers}
        canAssign={canAssign}
        canVerify={canVerify}
      />
    </div>
  );
}
