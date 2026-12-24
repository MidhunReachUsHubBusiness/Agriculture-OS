import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listPlots } from "@/modules/farms/services/plot.service";
import { LabourWagesView } from "@/modules/workforce/components/labour-wages-view";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";
import {
  getWorkforceDashboardStats,
  listEmployees,
  listWageRecords,
} from "@/modules/workforce/services/workforce.service";

export const dynamic = "force-dynamic";

export default async function LabourWagesPage() {
  const guard = await resolveOperationsPageContext("employees.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/workforce"
      />
    );
  }

  const [wagesRes, stats, empRes, farmsRes, plotsRes, cyclesRes] =
    await Promise.all([
      listWageRecords(guard.context, { limit: 100 }),
      getWorkforceDashboardStats(guard.context),
      listEmployees(guard.context, { limit: 100 }),
      listFarms(guard.context, { limit: 100 }),
      listPlots(guard.context, { limit: 100 }),
      listCultivationCycles(guard.context, { limit: 100 }),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Labour Assignment, Wages & Cost Allocation"
        description="Assign daily wage and monthly workers to farms, plots, and cultivation cycles, calculate wages, and track labour costs."
        breadcrumbs={[
          { label: "Workforce", href: "/workforce" },
          { label: "Labour & Wages" },
        ]}
      />
      <LabourWagesView
        initialWages={wagesRes.items}
        stats={stats}
        employees={empRes.items}
        farms={farmsRes.items.map((f) => ({ id: f.id, name: f.name }))}
        plots={plotsRes.items.map((p) => ({
          id: p.id,
          name: p.name,
          farmId: p.farmId,
        }))}
        cycles={cyclesRes.items.map((c) => ({ id: c.id, name: c.name }))}
        canManage={hasPermission(guard.context.permissions, "employees.manage")}
      />
    </div>
  );
}
