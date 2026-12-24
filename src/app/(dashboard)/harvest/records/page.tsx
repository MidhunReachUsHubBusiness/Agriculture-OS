import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { HarvestRecordsView } from "@/modules/harvest/components/harvest-records-view";
import { resolveHarvestPageContext } from "@/modules/harvest/services/harvest-page-guard";
import {
  listHarvestPlans,
  listHarvestRecords,
  listProductGrades,
} from "@/modules/harvest/services/harvest.service";

export const dynamic = "force-dynamic";

export default async function HarvestRecordsPage() {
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

  const [recordsRes, plansRes, cyclesRes, grades] = await Promise.all([
    listHarvestRecords(guard.context, { limit: 100 }),
    listHarvestPlans(guard.context, { limit: 100 }),
    listCultivationCycles(guard.context, { limit: 100 }),
    listProductGrades(guard.context),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Harvest Records & Production Logging"
        description="Capture expected vs. actual yields, field harvest losses, quality grades, and labour costs — automatically generating traceable batches."
        breadcrumbs={[
          { label: "Harvest", href: "/harvest" },
          { label: "Harvest Records" },
        ]}
      />
      <HarvestRecordsView
        initialRecords={recordsRes.items}
        plans={plansRes.items}
        cycles={cyclesRes.items.map((c) => ({ id: c.id, name: c.name }))}
        grades={grades}
        canManage={hasPermission(guard.context.permissions, "harvest.manage")}
      />
    </div>
  );
}
