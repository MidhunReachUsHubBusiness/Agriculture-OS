import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listInventoryItems } from "@/modules/inventory/services/inventory.service";
import { ProductsPricingView } from "@/modules/sales/components/products-pricing-view";
import { resolveSalesPageContext } from "@/modules/sales/services/sales-page-guard";
import {
  listCustomers,
  listPriceLists,
  listProducts,
} from "@/modules/sales/services/sales.service";

export const dynamic = "force-dynamic";

export default async function ProductsPricingPage() {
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

  const [products, priceLists, customers, invRes] = await Promise.all([
    listProducts(guard.context),
    listPriceLists(guard.context),
    listCustomers(guard.context),
    hasPermission(guard.context.permissions, "inventory.view")
      ? listInventoryItems(guard.context, { limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Catalogue & Custom Pricing"
        description="Configure saleable produce products, tax rates, batch traceability rules, and customer-specific price lists."
        breadcrumbs={[
          { label: "Sales", href: "/sales" },
          { label: "Products & Pricing" },
        ]}
      />
      <ProductsPricingView
        initialProducts={products}
        initialPriceLists={priceLists}
        customers={customers}
        inventoryItems={invRes.items.map((i) => ({
          id: i.id,
          name: i.name,
          sku: i.sku,
        }))}
        canManage={hasPermission(guard.context.permissions, "sales.manage")}
      />
    </div>
  );
}
