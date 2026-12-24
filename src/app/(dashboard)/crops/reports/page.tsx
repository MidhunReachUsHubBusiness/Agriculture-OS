import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { CropReportsView } from "@/modules/crops/components/crop-reports-view";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import { listCrops } from "@/modules/crops/services/crop.service";
import {
  getCultivationDashboardStats,
  listCultivationCycles,
  type CultivationDashboardStats,
} from "@/modules/cultivation/services/cultivation.service";

export const dynamic = "force-dynamic";

export default async function CropReportsPage() {
  const access = await resolveCropPageContext("crops.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const canViewCultivation = hasPermission(
    access.context.permissions,
    "cultivation.view"
  );

  const [cropsRes, cyclesRes, rawStats] = await Promise.all([
    listCrops(access.context, { page: 1, limit: 100 }),
    canViewCultivation
      ? listCultivationCycles(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
    canViewCultivation
      ? getCultivationDashboardStats(access.context)
      : Promise.resolve(null),
  ]);

  const stats: CultivationDashboardStats = rawStats ?? {
    totalCrops: cropsRes.meta.totalItems,
    activeCrops: cropsRes.items.filter((c) => c.status === "active").length,
    totalVarieties: cropsRes.items.reduce((a, c) => a + c.varietyCount, 0),
    totalTemplates: cropsRes.items.reduce((a, c) => a + c.templateCount, 0),
    totalCycles: 0,
    activeCycles: 0,
    plannedCycles: 0,
    completedCycles: 0,
    totalCultivatedHectares: 0,
    totalActivities: 0,
    cyclesByStatus: [],
    areaByCrop: [],
    areaByCategory: [],
    activitiesByType: [],
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Crop & Cultivation Reports"
        description="Analyze crop footprint, lifecycle workflow adoption, activity distribution, and expected vs. actual yields."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Crop Catalogue", href: "/crops" },
          { label: "Reports" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/crops"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Crop Catalogue
            </Link>
            <Link
              href="/cultivation"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Cultivation Dashboard
            </Link>
          </div>
        }
      />

      <CropReportsView
        stats={stats}
        crops={cropsRes.items}
        cycles={cyclesRes.items}
      />
    </div>
  );
}
