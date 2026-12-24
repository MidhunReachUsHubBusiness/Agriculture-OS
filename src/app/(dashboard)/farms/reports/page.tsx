import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { FarmReportsView } from "@/modules/farms/components/farm-reports-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import {
  getFarmDashboardStats,
  listFarms,
} from "@/modules/farms/services/farm.service";

export const dynamic = "force-dynamic";

export default async function FarmReportsPage() {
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

  const [stats, farmsRes] = await Promise.all([
    getFarmDashboardStats(access.context),
    listFarms(access.context, { page: 1, limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farm & Land Reports"
        description="Land capacity utilization, soil classification distribution, tenure analytics, and CSV export."
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Reports" },
        ]}
      />
      <FarmReportsView stats={stats} farms={farmsRes.items} />
    </div>
  );
}
