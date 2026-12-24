import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { resolveInventoryPageContext } from "@/modules/inventory/services/inventory-page-guard";
import { SuppliersView } from "@/modules/purchasing/components/suppliers-view";
import { listSuppliers } from "@/modules/purchasing/services/purchasing.service";

export const dynamic = "force-dynamic";

export default async function SuppliersManagementPage() {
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

  const supRes = await listSuppliers(access.context, { page: 1, limit: 20 });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supplier Directory & Payables"
        description="Manage seed, fertilizer, agrochemical, machinery part, and packaging vendors alongside purchase history and balances."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Inventory & Procurement", href: "/inventory" },
          { label: "Suppliers" },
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

      <SuppliersView
        initialItems={supRes.items}
        initialMeta={supRes.meta}
        canManage={hasPermission(access.context.permissions, "purchasing.manage")}
      />
    </div>
  );
}
