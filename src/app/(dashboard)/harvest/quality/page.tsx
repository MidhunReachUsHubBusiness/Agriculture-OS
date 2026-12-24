import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { QualityWastageView } from "@/modules/harvest/components/quality-wastage-view";
import { resolveHarvestPageContext } from "@/modules/harvest/services/harvest-page-guard";
import {
  listHarvestBatches,
  listProductGrades,
  listQualityInspections,
  listWastageRecords,
} from "@/modules/harvest/services/harvest.service";
import { listStorageLocations } from "@/modules/warehouses/services/storage-location.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function HarvestQualityWastagePage() {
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

  const [inspections, wastage, batchesRes, grades, whRes, locations] =
    await Promise.all([
      listQualityInspections(guard.context),
      listWastageRecords(guard.context),
      listHarvestBatches(guard.context, { limit: 100 }),
      listProductGrades(guard.context),
      hasPermission(guard.context.permissions, "warehouses.view")
        ? listWarehouses(guard.context, { limit: 50 })
        : Promise.resolve({ items: [] }),
      hasPermission(guard.context.permissions, "warehouses.view")
        ? listStorageLocations(guard.context)
        : Promise.resolve([]),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quality Inspections, Spoilage & Storage Locations"
        description="Inspect stored harvest batches, log post-harvest wastage with automatic inventory deductions, and configure warehouse storage zones."
        breadcrumbs={[
          { label: "Harvest", href: "/harvest" },
          { label: "Quality & Storage" },
        ]}
      />
      <QualityWastageView
        initialInspections={inspections}
        initialWastage={wastage}
        initialLocations={locations}
        batches={batchesRes.items}
        grades={grades}
        warehouses={whRes.items.map((w) => ({ id: w.id, name: w.name }))}
        canManage={hasPermission(guard.context.permissions, "harvest.manage")}
        canManageWarehouses={hasPermission(
          guard.context.permissions,
          "warehouses.manage"
        )}
      />
    </div>
  );
}
