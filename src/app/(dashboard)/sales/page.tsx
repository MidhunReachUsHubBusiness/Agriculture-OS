import Link from "next/link";
import { DollarSign, ShoppingCart, Truck, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { SalesAnalyticsCharts } from "@/modules/sales/components/sales-analytics-charts";
import { resolveSalesPageContext } from "@/modules/sales/services/sales-page-guard";
import { getSalesDashboardStats } from "@/modules/sales/services/sales.service";

export const dynamic = "force-dynamic";

export default async function SalesDashboardPage() {
  const guard = await resolveSalesPageContext("sales.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const stats = await getSalesDashboardStats(guard.context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Distribution Dashboard"
        description="Manage customers, custom price lists, quotations, batch-traceable sales orders, deliveries, invoices, and receivables."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Sales" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/sales/customers"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Customers
            </Link>
            <Link
              href="/sales/products"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Products & Pricing
            </Link>
            <Link
              href="/sales/deliveries"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Deliveries & Billing
            </Link>
            <Link
              href="/sales/orders"
              className={buttonVariants({ size: "sm" })}
            >
              Orders & Quotes
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Sales Revenue"
          value={`$${stats.totalSalesRevenue.toLocaleString()}`}
          subtitle={`${stats.totalOrders} orders (${stats.pendingApprovalOrders} pending)`}
          icon={ShoppingCart}
        />
        <StatCard
          title="Receivables Outstanding"
          value={`$${stats.totalOutstandingReceivables.toLocaleString()}`}
          subtitle={`$${stats.totalCollected.toLocaleString()} collected`}
          icon={DollarSign}
        />
        <StatCard
          title="Customers"
          value={stats.totalCustomers}
          subtitle={`$${stats.totalReturnsAmount.toLocaleString()} total returns`}
          icon={Users}
        />
        <StatCard
          title="Active Deliveries"
          value={stats.activeDeliveries}
          subtitle={`$${stats.totalInvoiced.toLocaleString()} invoiced`}
          icon={Truck}
        />
      </div>

      <SalesAnalyticsCharts stats={stats} />
    </div>
  );
}
