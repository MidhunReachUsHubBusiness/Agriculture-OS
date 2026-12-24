import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { StockOverviewView } from "@/modules/inventory/components/stock-overview-view";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import {
  listInventoryBatches,
  listInventoryItems,
} from "@/modules/inventory/services/inventory.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function StockOverviewPage() {
  const access = await resolveInventoryPageContext("inventory.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const [batchesRes, itemsRes, whRes] = await Promise.all([
    listInventoryBatches(access.context, { page: 1, limit: 25 }),
    listInventoryItems(access.context, { page: 1, limit: 100 }),
    hasPermission(access.context.permissions, "warehouses.view")
      ? listWarehouses(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Overview & Batch Allocation"
        description="Inspect live inventory quantities by warehouse and batch, post stock-in/out adjustments, and execute inter-warehouse transfers."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Stock Overview" },
        ]}
        actions={
          <Link
            href="/inventory/movements"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Movement History
          </Link>
        }
      />

      <StockOverviewView
        initialBatches={batchesRes.items}
        initialMeta={batchesRes.meta}
        items={itemsRes.items}
        warehouses={whRes.items}
        canManage={hasPermission(access.context.permissions, "inventory.manage")}
      />
    </div>
  );
}
