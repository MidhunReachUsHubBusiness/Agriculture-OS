import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { FarmListingView } from "@/modules/farms/components/farm-listing-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listFarms } from "@/modules/farms/services/farm.service";

export const dynamic = "force-dynamic";

export default async function FarmListingPage() {
  const access = await resolveFarmPageContext("farms.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const result = await listFarms(access.context, { page: 1, limit: 20 });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farms Directory"
        description="Search, filter, and manage all registered farms within your organization."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Farms" },
        ]}
      />
      <FarmListingView
        initialItems={result.items}
        initialMeta={result.meta}
        canCreate={hasPermission(access.context.permissions, "farms.create")}
      />
    </div>
  );
}
