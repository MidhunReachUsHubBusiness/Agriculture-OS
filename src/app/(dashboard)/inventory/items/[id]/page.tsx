import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { InventoryItemDetailView } from "@/modules/inventory/components/inventory-item-detail-view";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import {
  getInventoryItemById,
  listInventoryBatches,
  listInventoryCategories,
  listInventoryTransactions,
} from "@/modules/inventory/services/inventory.service";
import { listSuppliers } from "@/modules/purchasing/services/purchasing.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function InventoryItemDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  const { id } = await params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  let item;
  try {
    item = await getInventoryItemById(access.context, parsedId.data);
  } catch {
    notFound();
  }

  const [batchesRes, movementsRes, categories, whRes, supRes] =
    await Promise.all([
      listInventoryBatches(access.context, {
        itemId: item.id,
        page: 1,
        limit: 50,
      }),
      listInventoryTransactions(access.context, {
        itemId: item.id,
        page: 1,
        limit: 30,
      }),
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
        title={item.name}
        description={`SKU: ${item.sku} · ${item.categoryName}`}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Items", href: "/inventory/items" },
          { label: item.sku },
        ]}
      />

      <InventoryItemDetailView
        item={item}
        batches={batchesRes.items}
        movements={movementsRes.items}
        categories={categories}
        warehouses={whRes.items}
        suppliers={supRes.items}
        canManage={hasPermission(access.context.permissions, "inventory.manage")}
        canPurchase={hasPermission(
          access.context.permissions,
          "purchasing.manage"
        )}
      />
    </div>
  );
}
