import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { InventoryItemsView } from "@/modules/inventory/components/inventory-items-view";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import {
  listInventoryCategories,
  listInventoryItems,
} from "@/modules/inventory/services/inventory.service";
import { listSuppliers } from "@/modules/purchasing/services/purchasing.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function InventoryItemsPage() {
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

  const [itemsRes, categories, whRes, supRes] = await Promise.all([
    listInventoryItems(access.context, { page: 1, limit: 20 }),
    listInventoryCategories(access.context),
    hasPermission(access.context.permissions, "warehouses.view")
      ? listWarehouses(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
    hasPermission(access.context.permissions, "purchasing.view")
      ? listSuppliers(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Item Catalogue"
        description="Register SKUs across seeds, fertilizers, pesticides, chemicals, tools, spare parts, packaging, and harvested produce."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Item Listing" },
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

      <InventoryItemsView
        initialItems={itemsRes.items}
        initialMeta={itemsRes.meta}
        categories={categories}
        warehouses={whRes.items}
        suppliers={supRes.items}
        canManage={hasPermission(access.context.permissions, "inventory.manage")}
      />
    </div>
  );
}
