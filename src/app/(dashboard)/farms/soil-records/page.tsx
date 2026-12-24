import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { SoilRecordsView } from "@/modules/farms/components/soil-records-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listPlots } from "@/modules/farms/services/plot.service";
import { listSoilRecords } from "@/modules/farms/services/soil-record.service";

export const dynamic = "force-dynamic";

export default async function SoilRecordsPage({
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
  const [recordsRes, farmsRes, plotsRes] = await Promise.all([
    listSoilRecords(access.context, { farmId, page: 1, limit: 20 }),
    listFarms(access.context, { page: 1, limit: 100 }),
    listPlots(access.context, { page: 1, limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Soil Testing & Fertility Records"
        description="Track soil pH, organic matter, NPK nutrients, CEC, and agronomic recommendations."
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Soil Records" },
        ]}
      />
      <SoilRecordsView
        initialItems={recordsRes.items}
        initialMeta={recordsRes.meta}
        farms={farmsRes.items}
        plots={plotsRes.items}
        initialFarmFilter={farmId}
        canCreate={hasPermission(access.context.permissions, "farms.create")}
        canDelete={hasPermission(access.context.permissions, "farms.delete")}
      />
    </div>
  );
}
