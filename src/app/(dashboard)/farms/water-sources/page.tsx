import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { WaterSourcesView } from "@/modules/farms/components/water-sources-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listWaterSources } from "@/modules/farms/services/water-source.service";

export const dynamic = "force-dynamic";

export default async function WaterSourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ farmId?: string }>;
}) {
  const access = await resolveFarmPageContext("farms.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/farms"
      />
    );
  }

  const { farmId } = await searchParams;
  const [sourcesRes, farmsRes] = await Promise.all([
    listWaterSources(access.context, { farmId, page: 1, limit: 20 }),
    listFarms(access.context, { page: 1, limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Water Sources & Infrastructure"
        description="Manage borewells, canals, reservoirs, flow capacities, salinity, and water permits."
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Water Sources" },
        ]}
      />
      <WaterSourcesView
        initialItems={sourcesRes.items}
        initialMeta={sourcesRes.meta}
        farms={farmsRes.items}
        initialFarmFilter={farmId}
        canCreate={hasPermission(access.context.permissions, "farms.create")}
        canUpdate={hasPermission(access.context.permissions, "farms.update")}
        canDelete={hasPermission(access.context.permissions, "farms.delete")}
      />
    </div>
  );
}
