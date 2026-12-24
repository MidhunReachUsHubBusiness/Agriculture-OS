import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listPlots } from "@/modules/farms/services/plot.service";
import { TaskForm } from "@/modules/tasks/components/task-form";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import { listTaskTeamMembers } from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function CreateTaskPage({
  searchParams,
}: {
  searchParams: Promise<{
    farmId?: string;
    plotId?: string;
    cultivationCycleId?: string;
  }>;
}) {
  const access = await resolveTaskPageContext("tasks.create");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/tasks"
      />
    );
  }

  const sp = await searchParams;
  const canViewFarms = hasPermission(access.context.permissions, "farms.view");
  const canViewCultivation = hasPermission(
    access.context.permissions,
    "cultivation.view"
  );

  const [farmsRes, plotsRes, cyclesRes, teamMembers] = await Promise.all([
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
        title="Create Field Operational Task"
        description="Schedule a field work order linked to farms, plots, cultivation cycles, checklists, and team assignees."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard", href: "/tasks" },
          { label: "Create Task" },
        ]}
      />

      <TaskForm
        mode="create"
        farms={farmsRes.items}
        plots={plotsRes.items}
        cycles={cyclesRes.items}
        teamMembers={teamMembers}
        canAssign={hasPermission(access.context.permissions, "tasks.assign")}
        defaultFarmId={sp.farmId}
        defaultPlotId={sp.plotId}
        defaultCycleId={sp.cultivationCycleId}
      />
    </div>
  );
}
