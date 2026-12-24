import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listPlots } from "@/modules/farms/services/plot.service";
import { TaskDetailView } from "@/modules/tasks/components/task-detail-view";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import {
  getTaskById,
  listTaskHistory,
  listTaskTeamMembers,
} from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function TaskDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await resolveTaskPageContext("tasks.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/tasks"
      />
    );
  }

  const { id } = await params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  let task;
  try {
    task = await getTaskById(access.context, parsedId.data);
  } catch {
    notFound();
  }

  const canViewFarms = hasPermission(access.context.permissions, "farms.view");
  const canViewCultivation = hasPermission(
    access.context.permissions,
    "cultivation.view"
  );

  const [historyRes, farmsRes, plotsRes, cyclesRes, teamMembers] =
    await Promise.all([
      listTaskHistory(access.context, { taskId: task.id, page: 1, limit: 50 }),
      canViewFarms
        ? listFarms(access.context, { page: 1, limit: 100 })
        : Promise.resolve({ items: [] }),
      canViewFarms
        ? listPlots(access.context, { page: 1, limit: 200 })
        : Promise.resolve({ items: [] }),
      canViewCultivation
        ? listCultivationCycles(access.context, { page: 1, limit: 100 })
        : Promise.resolve({ items: [] }),
      listTaskTeamMembers(access.context),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={task.title}
        description={`Task Code: ${task.code} · Due ${task.dueDate.slice(0, 10)}`}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "Task Listing", href: "/tasks/list" },
          { label: task.code },
        ]}
      />

      <TaskDetailView
        task={task}
        history={historyRes.items}
        farms={farmsRes.items}
        plots={plotsRes.items}
        cycles={cyclesRes.items}
        teamMembers={teamMembers}
        currentUserId={access.context.userId}
        canEditDefinition={
          hasPermission(access.context.permissions, "tasks.create") ||
          hasPermission(access.context.permissions, "tasks.assign")
        }
        canAssign={hasPermission(access.context.permissions, "tasks.assign")}
        canUpdateExecution={hasPermission(
          access.context.permissions,
          "tasks.update"
        )}
        canVerify={hasPermission(access.context.permissions, "tasks.verify")}
        canDelete={hasPermission(access.context.permissions, "tasks.delete")}
      />
    </div>
  );
}
