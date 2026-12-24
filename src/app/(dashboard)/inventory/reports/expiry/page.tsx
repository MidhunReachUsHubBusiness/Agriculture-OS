import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { ExpiryReportView } from "@/modules/inventory/components/inventory-reports-view";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { listInventoryBatches } from "@/modules/inventory/services/inventory.service";

export const dynamic = "force-dynamic";

export default async function ExpiryReportsPage() {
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

  const expiringRes = await listInventoryBatches(access.context, {
    page: 1,
    limit: 100,
    expiringWithinDays: 365,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch Expiry & Shelf-Life Report"
        description="Track expired and approaching-expiry lots of seeds, agrochemicals, fertilizers, and harvested produce."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory", href: "/inventory" },
          { label: "Expiry Report" },
        ]}
        actions={
          <Link
            href="/inventory/stock"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Stock Overview
          </Link>
        }
      />

      <ExpiryReportView expiringBatches={expiringRes.items} />
    </div>
  );
}
