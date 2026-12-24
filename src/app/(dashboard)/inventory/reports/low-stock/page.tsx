import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { LowStockReportView } from "@/modules/inventory/components/inventory-reports-view";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { listInventoryItems } from "@/modules/inventory/services/inventory.service";

export const dynamic = "force-dynamic";

export default async function LowStockReportsPage() {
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

  const lowStockRes = await listInventoryItems(access.context, {
    page: 1,
    limit: 100,
    lowStockOnly: true,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Low-Stock & Reorder Report"
        description="Monitor items below configured minimum thresholds and trigger purchase orders directly."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Low-Stock Report" },
        ]}
        actions={
          <Link
            href="/inventory/items"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Item Catalogue
          </Link>
        }
      />

      <LowStockReportView
        lowStockItems={lowStockRes.items}
        canPurchase={hasPermission(
          access.context.permissions,
          "purchasing.manage"
        )}
      />
    </div>
  );
}
