import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { AnalyticsSkeleton } from "@/components/shared/loading-state";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { AnalyticsDashboardView } from "@/modules/analytics/components/analytics-dashboard-view";
import {
  getAnalyticsDashboardSummary,
  getAnalyticsFilterOptions,
} from "@/modules/analytics/services/analytics.service";

export const dynamic = "force-dynamic";

async function AnalyticsContent() {
  const context = await requireOrganizationContext();
  const [summary, options] = await Promise.all([
    getAnalyticsDashboardSummary(context, { page: 1, limit: 10 }),
    getAnalyticsFilterOptions(context),
  ]);

  return <AnalyticsDashboardView initialSummary={summary} options={options} />;
}

export default async function AnalyticsPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Analytics & Reporting"
        description="Permission-aware, MongoDB-aggregated operational and financial analytics with CSV, Excel, PDF, and print exports."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Analytics & Reports" },
        ]}
      />
      <Suspense fallback={<AnalyticsSkeleton />}>
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}
