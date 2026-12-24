import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listFarms } from "@/modules/farms/services/farm.service";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { WarehousesView } from "@/modules/warehouses/components/warehouses-view";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function WarehouseManagementPage() {
  const access = await resolveInventoryPageContext("warehouses.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const [whRes, farmsRes] = await Promise.all([
    listWarehouses(access.context, { page: 1, limit: 100 }),
    hasPermission(access.context.permissions, "farms.view")
      ? listFarms(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warehouse & Storage Facilities"
        description="Manage main depots, cold-chain rooms, chemical bunkers, silos, and farm-linked field stores."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Warehouses" },
        ]}
      />

      <WarehousesView
        warehouses={whRes.items}
        farms={farmsRes.items}
        canManage={hasPermission(access.context.permissions, "warehouses.manage")}
      />
    </div>
  );
}
