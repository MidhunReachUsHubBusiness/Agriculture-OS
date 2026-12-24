import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { listInventoryItems } from "@/modules/inventory/services/inventory.service";
import { PurchaseOrdersView } from "@/modules/purchasing/components/purchase-orders-view";
import {
  listPurchaseOrders,
  listSuppliers,
} from "@/modules/purchasing/services/purchasing.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function PurchaseOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ itemId?: string; supplierId?: string }>;
}) {
  const access = await resolveInventoryPageContext("purchasing.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const sp = await searchParams;
  const [ordersRes, supRes, whRes, itemsRes] = await Promise.all([
    listPurchaseOrders(access.context, {
      page: 1,
      limit: 20,
      supplierId: sp.supplierId,
    }),
    listSuppliers(access.context, { page: 1, limit: 100 }),
    hasPermission(access.context.permissions, "warehouses.view")
      ? listWarehouses(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
    hasPermission(access.context.permissions, "inventory.view")
      ? listInventoryItems(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Requisitions & Orders"
        description="Raise purchase requisitions, approve purchase orders, receive goods into warehouses, invoice, pay, and handle returns."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Purchase Orders" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/purchasing/receipts"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Goods Receipts
            </Link>
            <Link
              href="/purchasing/suppliers"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Suppliers
            </Link>
          </div>
        }
      />

      <PurchaseOrdersView
        initialItems={ordersRes.items}
        initialMeta={ordersRes.meta}
        suppliers={supRes.items}
        warehouses={whRes.items}
        inventoryItems={itemsRes.items}
        canManage={hasPermission(access.context.permissions, "purchasing.manage")}
        defaultItemId={sp.itemId}
        defaultSupplierFilter={sp.supplierId}
      />
    </div>
  );
}
