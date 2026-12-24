import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { StockMovementsView } from "@/modules/inventory/components/stock-movements-view";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import {
  listInventoryItems,
  listInventoryTransactions,
} from "@/modules/inventory/services/inventory.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function StockMovementsPage() {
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

  const [txRes, itemsRes, whRes] = await Promise.all([
    listInventoryTransactions(access.context, { page: 1, limit: 25 }),
    listInventoryItems(access.context, { page: 1, limit: 100 }),
    hasPermission(access.context.permissions, "warehouses.view")
      ? listWarehouses(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Movement History"
        description="Immutable transaction ledger across stock-ins, stock-outs, adjustments, transfers, goods receipts, returns, and cultivation input consumption."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Stock Movements" },
        ]}
        actions={
          <Link
            href="/inventory/stock"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Stock Overview
          </Link>
        }
      />

      <StockMovementsView
        initialItems={txRes.items}
        initialMeta={txRes.meta}
        items={itemsRes.items}
        warehouses={whRes.items}
      />
    </div>
  );
}
