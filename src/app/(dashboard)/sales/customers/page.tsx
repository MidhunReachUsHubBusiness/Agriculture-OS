import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { CustomersView } from "@/modules/sales/components/customers-view";
import { resolveSalesPageContext } from "@/modules/sales/services/sales-page-guard";
import { listCustomers } from "@/modules/sales/services/sales.service";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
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

  const customers = await listCustomers(guard.context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Directory"
        description="Manage customer profiles, billing/delivery addresses, credit limits, and outstanding balances."
        breadcrumbs={[
          { label: "Sales", href: "/sales" },
          { label: "Customers" },
        ]}
      />
      <CustomersView
        initialCustomers={customers}
        canManage={hasPermission(guard.context.permissions, "sales.manage")}
      />
    </div>
  );
}
