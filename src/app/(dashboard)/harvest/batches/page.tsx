import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { HarvestBatchesView } from "@/modules/harvest/components/harvest-batches-view";
import { resolveHarvestPageContext } from "@/modules/harvest/services/harvest-page-guard";
import { listHarvestBatches } from "@/modules/harvest/services/harvest.service";
import { listInventoryItems } from "@/modules/inventory/services/inventory.service";
import { listStorageLocations } from "@/modules/warehouses/services/storage-location.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function HarvestBatchesPage() {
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

  const [batchesRes, whRes, locations, itemsRes] = await Promise.all([
    listHarvestBatches(guard.context, { limit: 100 }),
    hasPermission(guard.context.permissions, "warehouses.view")
      ? listWarehouses(guard.context, { limit: 50 })
      : Promise.resolve({ items: [] }),
    hasPermission(guard.context.permissions, "warehouses.view")
      ? listStorageLocations(guard.context)
      : Promise.resolve([]),
    hasPermission(guard.context.permissions, "inventory.view")
      ? listInventoryItems(guard.context, { limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Traceable Harvest Batches & Warehouse Receiving"
        description="Maintain farm-to-warehouse lineage, receive batches into storage locations with atomic inventory transactions, and prepare dispatches."
        breadcrumbs={[
          { label: "Harvest", href: "/harvest" },
          { label: "Traceable Batches" },
        ]}
      />
      <HarvestBatchesView
        initialBatches={batchesRes.items}
        warehouses={whRes.items.map((w) => ({ id: w.id, name: w.name }))}
        storageLocations={locations}
        inventoryItems={itemsRes.items.map((i) => ({
          id: i.id,
          name: i.name,
          sku: i.sku,
        }))}
        canManage={hasPermission(guard.context.permissions, "harvest.manage")}
      />
    </div>
  );
}
