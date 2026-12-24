import Link from "next/link";
import {
  Droplets,
  FlaskConical,
  Layers,
  MapPin,
  Plus,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import {
  FarmCapacityChart,
  PlotStatusChart,
} from "@/modules/farms/components/farm-analytics-charts";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { getFarmDashboardStats } from "@/modules/farms/services/farm.service";

export const dynamic = "force-dynamic";

export default async function FarmDashboardPage() {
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

  const stats = await getFarmDashboardStats(access.context);
  const canCreate = hasPermission(access.context.permissions, "farms.create");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farm & Land Dashboard"
        description="Overview of registered estates, plot allocations, soil tests, and water infrastructure."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Farm Dashboard" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/farms/list"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View All Farms
            </Link>
            <Link
              href="/farms/plots"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View Plots
            </Link>
            {canCreate && (
              <Link
                href="/farms/new"
                className={buttonVariants({ size: "sm" })}
              >
                <Plus className="size-4" />
                Register Farm
              </Link>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Registered Farms"
          value={stats.totalFarms}
          subtitle={`${stats.activeFarms} active · ${stats.totalFarmHectares} ha total`}
          badge="Estates"
          icon={MapPin}
        />
        <StatCard
          title="Land Plots"
          value={stats.totalPlots}
          subtitle={`${stats.allocatedPlotHectares} ha allocated (${stats.utilizationPercent}%)`}
          badge="Subdivision"
          icon={Layers}
        />
        <StatCard
          title="Soil Records"
          value={stats.soilTestsCount}
          subtitle="Laboratory soil fertility tests logged"
          badge="Soil"
          icon={FlaskConical}
        />
        <StatCard
          title="Water Sources"
          value={stats.waterSourcesCount}
          subtitle={`${stats.operationalWaterSourcesCount} operational · ${stats.documentsCount} docs`}
          badge="Irrigation"
          icon={Droplets}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <FarmCapacityChart data={stats.farmCapacityComparison} />
        <PlotStatusChart data={stats.plotStatusBreakdown} />
      </div>
    </div>
  );
}
