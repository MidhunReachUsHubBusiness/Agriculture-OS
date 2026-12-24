import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listInventoryItems } from "@/modules/inventory/services/inventory.service";
import { MaintenanceView } from "@/modules/machinery/components/maintenance-view";
import {
  listEquipment,
  listMaintenanceRecords,
} from "@/modules/machinery/services/machinery.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const guard = await resolveOperationsPageContext("machinery.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/machinery"
      />
    );
  }

  const [maintRes, eqRes, partsRes, whRes] = await Promise.all([
    listMaintenanceRecords(guard.context, { limit: 100 }),
    listEquipment(guard.context, { limit: 100 }),
    hasPermission(guard.context.permissions, "inventory.view")
      ? listInventoryItems(guard.context, { limit: 100 })
      : Promise.resolve({ items: [] }),
    hasPermission(guard.context.permissions, "warehouses.view")
      ? listWarehouses(guard.context, { limit: 50 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance Scheduling, Repairs & Spare Parts"
        description="Schedule preventive servicing, log breakdown repairs, deduct spare parts from inventory, and track maintenance history."
        breadcrumbs={[
          { label: "Machinery", href: "/machinery" },
          { label: "Maintenance" },
        ]}
      />
      <MaintenanceView
        initialRecords={maintRes.items}
        equipment={eqRes.items}
        inventoryParts={partsRes.items.map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          standardUnitCost: p.standardUnitCost,
        }))}
        warehouses={whRes.items.map((w) => ({ id: w.id, name: w.name }))}
        canManage={hasPermission(guard.context.permissions, "machinery.manage")}
      />
    </div>
  );
}
