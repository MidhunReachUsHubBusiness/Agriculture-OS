import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { GoodsReceiptsView } from "@/modules/purchasing/components/goods-receipts-view";
import {
  listGoodsReceipts,
  listPurchaseOrders,
} from "@/modules/purchasing/services/purchasing.service";

export const dynamic = "force-dynamic";

export default async function GoodsReceiptsPage() {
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

  const [receiptsRes, openOrdersRes] = await Promise.all([
    listGoodsReceipts(access.context, { page: 1, limit: 20 }),
    listPurchaseOrders(access.context, { page: 1, limit: 50 }),
  ]);

  const receivableOrders = openOrdersRes.items.filter(
    (o) =>
      o.status === "ordered" ||
      o.status === "approved" ||
      o.status === "partially_received"
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goods Receipts (GRN)"
        description="Batch-tracked warehouse receiving records automatically synced into inventory stock balances."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Goods Receipts" },
        ]}
        actions={
          <Link
            href="/purchasing/orders"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Purchase Orders
          </Link>
        }
      />

      <GoodsReceiptsView
        initialItems={receiptsRes.items}
        initialMeta={receiptsRes.meta}
        receivableOrders={receivableOrders}
        canManage={hasPermission(access.context.permissions, "purchasing.manage")}
      />
    </div>
  );
}
