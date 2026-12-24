import Link from "next/link";
import { Fuel, Gauge, Tractor, Wrench } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { MachineryAnalyticsCharts } from "@/modules/machinery/components/machinery-analytics-charts";
import { getMachineryDashboardStats } from "@/modules/machinery/services/machinery.service";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";

export const dynamic = "force-dynamic";

export default async function MachineryDashboardPage() {
  const guard = await resolveOperationsPageContext("machinery.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const stats = await getMachineryDashboardStats(guard.context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machinery & Fleet Dashboard"
        description="Track tractors, equipment allocations, operating hours, fuel consumption, and preventive maintenance."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Machinery" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/machinery/fuel"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Fuel Logs
            </Link>
            <Link
              href="/machinery/maintenance"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Maintenance & Repairs
            </Link>
            <Link
              href="/machinery/equipment"
              className={buttonVariants({ size: "sm" })}
            >
              Equipment & Allocations
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Fleet Units"
          value={stats.totalEquipment}
          subtitle={`${stats.availableCount} available · ${stats.allocatedCount} allocated`}
          icon={Tractor}
        />
        <StatCard
          title="Total Meter Hours"
          value={`${stats.totalOperatingHours.toLocaleString()}h`}
          subtitle={`${stats.serviceDueCount} unit(s) due for service`}
          icon={Gauge}
        />
        <StatCard
          title="Fuel Consumption"
          value={`${stats.totalFuelLiters.toLocaleString()} L`}
          subtitle={`$${stats.totalFuelCost.toLocaleString()} total fuel spend`}
          icon={Fuel}
        />
        <StatCard
          title="Maintenance Spend"
          value={`$${stats.totalMaintenanceCost.toLocaleString()}`}
          subtitle={`${stats.maintenanceCount} unit(s) in workshop`}
          icon={Wrench}
        />
      </div>

      <MachineryAnalyticsCharts stats={stats} />
    </div>
  );
}
