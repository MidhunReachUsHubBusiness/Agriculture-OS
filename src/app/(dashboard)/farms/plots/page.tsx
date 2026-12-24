import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { PlotListingView } from "@/modules/farms/components/plot-listing-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listPlots } from "@/modules/farms/services/plot.service";

export const dynamic = "force-dynamic";

export default async function PlotListingPage() {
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

  const [plotsRes, farmsRes] = await Promise.all([
    listPlots(access.context, { page: 1, limit: 20 }),
    listFarms(access.context, { page: 1, limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Land Plots Directory"
        description="View, filter, and inspect land plots across all farms in your organization."
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Plots" },
        ]}
      />
      <PlotListingView
        initialItems={plotsRes.items}
        initialMeta={plotsRes.meta}
        farms={farmsRes.items}
        canCreate={hasPermission(access.context.permissions, "farms.create")}
      />
    </div>
  );
}
