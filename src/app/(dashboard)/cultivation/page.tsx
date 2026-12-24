import Link from "next/link";
import { Activity, Calendar, Layers, Plus, Sprout } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import { listCrops } from "@/modules/crops/services/crop.service";
import {
  AreaByCropChart,
  CycleStatusChart,
} from "@/modules/cultivation/components/cultivation-analytics-charts";
import { CultivationDashboardView } from "@/modules/cultivation/components/cultivation-dashboard-view";
import {
  getCultivationDashboardStats,
  listCultivationCycles,
} from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";

export const dynamic = "force-dynamic";

export default async function CultivationDashboardPage() {
  const access = await resolveCropPageContext("cultivation.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const [stats, cyclesRes, farmsRes, cropsRes] = await Promise.all([
    getCultivationDashboardStats(access.context),
    listCultivationCycles(access.context, { page: 1, limit: 20 }),
    hasPermission(access.context.permissions, "farms.view")
      ? listFarms(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
    hasPermission(access.context.permissions, "crops.view")
      ? listCrops(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  const canManage = hasPermission(
    access.context.permissions,
    "cultivation.manage"
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cultivation Dashboard"
        description="Monitor active plantings, lifecycle stage progression, plot capacity allocation, and field operations."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Cultivation Dashboard" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/cultivation/activities"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Activity className="size-4" />
              Activity History
            </Link>
            <Link
              href="/crops/reports"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Crop Reports
            </Link>
            {canManage && (
              <Link
                href="/cultivation/new"
                className={buttonVariants({ size: "sm" })}
              >
                <Plus className="size-4" />
                Plan Cultivation
              </Link>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Cultivation Cycles"
          value={stats.totalCycles}
          subtitle={`${stats.activeCycles} active · ${stats.plannedCycles} planned`}
          badge="Season Plan"
          icon={Calendar}
        />
        <StatCard
          title="Cultivated Footprint"
          value={`${stats.totalCultivatedHectares} ha`}
          subtitle={`${stats.completedCycles} harvested/completed cycles`}
          icon={Layers}
        />
        <StatCard
          title="Crop Portfolio"
          value={stats.activeCrops}
          subtitle={`${stats.totalVarieties} varieties · ${stats.totalTemplates} templates`}
          icon={Sprout}
        />
        <StatCard
          title="Field Activities"
          value={stats.totalActivities}
          subtitle="Planting, inputs, irrigation & scouting"
          icon={Activity}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AreaByCropChart data={stats.areaByCrop} />
        <CycleStatusChart data={stats.cyclesByStatus} />
      </div>

      <CultivationDashboardView
        initialItems={cyclesRes.items}
        initialMeta={cyclesRes.meta}
        farms={farmsRes.items}
        crops={cropsRes.items}
        canManage={canManage}
      />
    </div>
  );
}
