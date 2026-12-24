import Link from "next/link";
import { Clock, DollarSign, UserCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { WorkforceAnalyticsCharts } from "@/modules/workforce/components/workforce-analytics-charts";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";
import { getWorkforceDashboardStats } from "@/modules/workforce/services/workforce.service";

export const dynamic = "force-dynamic";

export default async function WorkforceDashboardPage() {
  const guard = await resolveOperationsPageContext("employees.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const stats = await getWorkforceDashboardStats(guard.context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workforce & Labour Dashboard"
        description="Employee directory, daily attendance, leave approvals, and farm/cultivation labour costing."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Workforce" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/workforce/attendance"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Attendance & Leaves
            </Link>
            <Link
              href="/workforce/labour"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Labour & Wages
            </Link>
            <Link
              href="/workforce/employees"
              className={buttonVariants({ size: "sm" })}
            >
              Employee Directory
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Workforce"
          value={stats.activeEmployees}
          subtitle={`${stats.dailyWageWorkers} daily wage · ${stats.monthlyEmployees} monthly`}
          icon={Users}
        />
        <StatCard
          title="Present Today"
          value={stats.todayAttendanceCount}
          subtitle={`${stats.todayOvertimeHours}h overtime logged today`}
          icon={UserCheck}
        />
        <StatCard
          title="Pending Leaves"
          value={stats.pendingLeavesCount}
          subtitle="Requests awaiting review"
          icon={Clock}
        />
        <StatCard
          title="Total Labour Spend"
          value={`$${stats.totalLabourSpend.toLocaleString()}`}
          subtitle={`$${stats.paidLabourSpend.toLocaleString()} disbursed`}
          icon={DollarSign}
        />
      </div>

      <WorkforceAnalyticsCharts stats={stats} />
    </div>
  );
}
