import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpDown,
  Clock,
  DollarSign,
  Package,
  ShoppingCart,
  Warehouse,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import {
  MovementsByTypeChart,
  ValuationByGroupChart,
  ValuationByWarehouseChart,
} from "@/modules/inventory/components/inventory-analytics-charts";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { getInventoryDashboardStats } from "@/modules/inventory/services/inventory.service";

export const dynamic = "force-dynamic";

export default async function InventoryDashboardPage() {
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

  const stats = await getInventoryDashboardStats(access.context);
  const canPurchase = hasPermission(
    access.context.permissions,
    "purchasing.view"
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Procurement Dashboard"
        description="Real-time stock valuation, batch expiry alerts, warehouse distribution, low-stock reorder triggers, and purchasing payables."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory Dashboard" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/inventory/items"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Package className="size-4" />
              Item Catalogue
            </Link>
            <Link
              href="/inventory/stock"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ArrowUpDown className="size-4" />
              Stock Overview
            </Link>
            <Link
              href="/inventory/reports/low-stock"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Low-Stock ({stats.lowStockCount})
            </Link>
            <Link
              href="/inventory/reports/expiry"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Expiry Risk ({stats.expiredBatchCount + stats.expiringSoonCount})
            </Link>
            {canPurchase && (
              <Link
                href="/purchasing/orders"
                className={buttonVariants({ size: "sm" })}
              >
                <ShoppingCart className="size-4" />
                Purchase Orders
              </Link>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Inventory Valuation"
          value={`$${stats.totalValuation.toLocaleString()}`}
          subtitle={`${stats.totalItems} SKUs (${stats.activeItems} active) · ${stats.activeBatches} batches`}
          badge="Valuation"
          icon={DollarSign}
        />
        <StatCard
          title="Low-Stock Alerts"
          value={stats.lowStockCount}
          subtitle="SKUs at or below min threshold"
          badge="Reorder"
          icon={AlertTriangle}
        />
        <StatCard
          title="Expiring & Expired"
          value={stats.expiredBatchCount + stats.expiringSoonCount}
          subtitle={`${stats.expiredBatchCount} expired · ${stats.expiringSoonCount} within 60d`}
          badge="Shelf Life"
          icon={Clock}
        />
        <StatCard
          title="Warehouses & Payables"
          value={stats.totalWarehouses}
          subtitle={`${stats.openPurchaseOrders} open POs · $${stats.totalSupplierPayables.toLocaleString()} AP`}
          badge="Supply"
          icon={Warehouse}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ValuationByGroupChart data={stats.valuationByGroup} />
        <ValuationByWarehouseChart data={stats.valuationByWarehouse} />
      </div>

      <MovementsByTypeChart data={stats.recentMovementsByType} />
    </div>
  );
}
