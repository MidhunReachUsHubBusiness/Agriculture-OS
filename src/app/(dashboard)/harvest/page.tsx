import Link from "next/link";
import {
  AlertTriangle,
  Box,
  Calendar,
  DollarSign,
  Wheat,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { HarvestAnalyticsCharts } from "@/modules/harvest/components/harvest-analytics-charts";
import { resolveHarvestPageContext } from "@/modules/harvest/services/harvest-page-guard";
import { getHarvestDashboardStats } from "@/modules/harvest/services/harvest.service";

export const dynamic = "force-dynamic";

export default async function HarvestDashboardPage() {
  const guard = await resolveHarvestPageContext("harvest.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const stats = await getHarvestDashboardStats(guard.context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Harvest & Post-Harvest Dashboard"
        description="End-to-end production tracking, batch traceability from plot to warehouse, quality inspections, and wastage analytics."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Harvest" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/harvest/plans"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Plans & Grades
            </Link>
            <Link
              href="/harvest/records"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Harvest Records
            </Link>
            <Link
              href="/harvest/quality"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Quality & Storage
            </Link>
            <Link
              href="/harvest/batches"
              className={buttonVariants({ size: "sm" })}
            >
              Traceable Batches
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Net Harvest Yield"
          value={`${stats.totalNetYieldKg.toLocaleString()} kg`}
          subtitle={`${stats.totalHarvestLossKg.toLocaleString()} kg field loss`}
          icon={Wheat}
        />
        <StatCard
          title="In-Storage Batches"
          value={`${stats.inStorageQuantityKg.toLocaleString()} kg`}
          subtitle={`${stats.pendingIntakeBatches} pending intake · ${stats.quarantinedBatches} quarantined`}
          icon={Box}
        />
        <StatCard
          title="Post-Harvest Wastage"
          value={`${stats.totalPostHarvestWastageKg.toLocaleString()} kg`}
          subtitle={`Est. $${stats.totalWastageValue.toLocaleString()} loss`}
          icon={AlertTriangle}
        />
        <StatCard
          title="Harvest Labour Cost"
          value={`$${stats.totalLabourCost.toLocaleString()}`}
          subtitle={`${stats.scheduledPlans} scheduled plan(s)`}
          icon={DollarSign}
        />
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Calendar className="size-3.5" />
          Total Plans: {stats.totalPlans}
        </span>
        <span>Total Harvest Records: {stats.totalHarvestRecords}</span>
        <span>Expected Yield: {stats.totalExpectedYieldKg.toLocaleString()} kg</span>
        <span>Actual Yield: {stats.totalActualYieldKg.toLocaleString()} kg</span>
      </div>

      <HarvestAnalyticsCharts stats={stats} />
    </div>
  );
}
