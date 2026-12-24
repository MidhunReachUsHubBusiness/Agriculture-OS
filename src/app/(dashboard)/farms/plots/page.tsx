import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { PlotListingView } from "@/modules/farms/components/plot-listing-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listFarmOptions } from "@/modules/farms/services/farm.service";
import { listPlotDirectory } from "@/modules/farms/services/plot.service";

export const metadata: Metadata = {
  title: "Land Plots Directory",
  description:
    "Search and manage land plots, farm allocations, soil types, and irrigation status in AgriCore ERP.",
};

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

  const [plotsRes, farms] = await Promise.all([
    listPlotDirectory(access.context, { page: 1, limit: 20 }),
    listFarmOptions(access.context),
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
        farms={farms}
        canCreate={hasPermission(access.context.permissions, "farms.create")}
      />
    </div>
  );
}
