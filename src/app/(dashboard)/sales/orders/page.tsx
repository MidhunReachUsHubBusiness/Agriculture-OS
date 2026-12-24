import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listHarvestBatches } from "@/modules/harvest/services/harvest.service";
import { OrdersQuotesView } from "@/modules/sales/components/orders-quotes-view";
import { resolveSalesPageContext } from "@/modules/sales/services/sales-page-guard";
import {
  listCustomers,
  listProducts,
  listQuotations,
  listSalesOrders,
} from "@/modules/sales/services/sales.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function SalesOrdersPage() {
  const guard = await resolveSalesPageContext("sales.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/sales"
      />
    );
  }

  const [orders, quotes, customers, products, whRes, batchesRes] =
    await Promise.all([
      listSalesOrders(guard.context),
      listQuotations(guard.context),
      listCustomers(guard.context),
      listProducts(guard.context),
      hasPermission(guard.context.permissions, "warehouses.view")
        ? listWarehouses(guard.context, { limit: 50 })
        : Promise.resolve({ items: [] }),
      hasPermission(guard.context.permissions, "harvest.view")
        ? listHarvestBatches(guard.context, { limit: 100 })
        : Promise.resolve({ items: [] }),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quotations & Sales Orders"
        description="Create quotes, approve orders with harvest batch traceability, and hold inventory until dispatch confirmation."
        breadcrumbs={[
          { label: "Sales", href: "/sales" },
          { label: "Orders & Quotes" },
        ]}
      />
      <OrdersQuotesView
        initialOrders={orders}
        initialQuotes={quotes}
        customers={customers}
        products={products}
        warehouses={whRes.items.map((w) => ({ id: w.id, name: w.name }))}
        harvestBatches={batchesRes.items
          .filter((b) => b.status !== "quarantined")
          .map((b) => ({ id: b.id, batchCode: b.batchCode, cropName: b.cropName }))}
        canManage={hasPermission(guard.context.permissions, "sales.manage")}
      />
    </div>
  );
}
