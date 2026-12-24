import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { DeliveriesBillingView } from "@/modules/sales/components/deliveries-billing-view";
import { resolveSalesPageContext } from "@/modules/sales/services/sales-page-guard";
import {
  listDeliveries,
  listInvoices,
  listPayments,
  listSalesOrders,
  listSalesReturns,
} from "@/modules/sales/services/sales.service";

export const dynamic = "force-dynamic";

export default async function DeliveriesBillingPage() {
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

  const [deliveries, invoices, payments, returns, orders] = await Promise.all([
    listDeliveries(guard.context),
    listInvoices(guard.context),
    listPayments(guard.context),
    listSalesReturns(guard.context),
    listSalesOrders(guard.context),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deliveries, Dispatch, Invoicing & Payments"
        description="Dispatch orders with atomic warehouse stock deduction, confirm deliveries, issue invoices, and record customer payments."
        breadcrumbs={[
          { label: "Sales", href: "/sales" },
          { label: "Deliveries & Billing" },
        ]}
      />
      <DeliveriesBillingView
        initialDeliveries={deliveries}
        initialInvoices={invoices}
        initialPayments={payments}
        initialReturns={returns}
        orders={orders}
        canManage={hasPermission(guard.context.permissions, "sales.manage")}
      />
    </div>
  );
}
