import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { HarvestPlanningView } from "@/modules/harvest/components/harvest-planning-view";
import { resolveHarvestPageContext } from "@/modules/harvest/services/harvest-page-guard";
import {
  listHarvestPlans,
  listProductGrades,
} from "@/modules/harvest/services/harvest.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function HarvestPlansPage() {
  const guard = await resolveHarvestPageContext("harvest.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/harvest"
      />
    );
  }

  const [plansRes, grades, cyclesRes, whRes] = await Promise.all([
    listHarvestPlans(guard.context, { limit: 100 }),
    listProductGrades(guard.context),
    listCultivationCycles(guard.context, { limit: 100 }),
    hasPermission(guard.context.permissions, "warehouses.view")
      ? listWarehouses(guard.context, { limit: 50 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Harvest Planning, Scheduling & Product Grades"
        description="Schedule upcoming harvest windows by cultivation cycle, estimate crew and labour costs, and maintain product quality grades."
        breadcrumbs={[
          { label: "Harvest", href: "/harvest" },
          { label: "Plans & Grades" },
        ]}
      />
      <HarvestPlanningView
        initialPlans={plansRes.items}
        initialGrades={grades}
        cycles={cyclesRes.items.map((c) => ({ id: c.id, name: c.name }))}
        warehouses={whRes.items.map((w) => ({ id: w.id, name: w.name }))}
        canManage={hasPermission(guard.context.permissions, "harvest.manage")}
      />
    </div>
  );
}
