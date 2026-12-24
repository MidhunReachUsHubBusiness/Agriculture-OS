import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { PurchaseOrderDetailView } from "@/modules/purchasing/components/purchase-order-detail-view";
import {
  getPurchaseOrderById,
  listGoodsReceipts,
} from "@/modules/purchasing/services/purchasing.service";

export const dynamic = "force-dynamic";

export default async function PurchaseOrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await resolveInventoryPageContext("purchasing.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/purchasing/orders"
      />
    );
  }

  const { id } = await params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  let order;
  try {
    order = await getPurchaseOrderById(access.context, parsedId.data);
  } catch {
    notFound();
  }

  const receiptsRes = await listGoodsReceipts(access.context, {
    purchaseOrderId: order.id,
    page: 1,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Order ${order.orderNumber}`}
        description={`Supplier: ${order.supplierName} · Delivering to ${order.warehouseName}`}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Purchase Orders", href: "/purchasing/orders" },
          { label: order.orderNumber },
        ]}
      />

      <PurchaseOrderDetailView
        order={order}
        receipts={receiptsRes.items}
        canManage={hasPermission(access.context.permissions, "purchasing.manage")}
      />
    </div>
  );
}
