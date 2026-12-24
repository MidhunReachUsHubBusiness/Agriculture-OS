import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import {
  listCrops,
  listCropVarieties,
  listLifecycleTemplates,
} from "@/modules/crops/services/crop.service";
import { CreateCultivationForm } from "@/modules/cultivation/components/create-cultivation-form";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listPlots } from "@/modules/farms/services/plot.service";
import { listOrganizationMembers } from "@/modules/organizations/services/membership.service";

export const dynamic = "force-dynamic";

export default async function CreateCultivationCyclePage({
  searchParams,
}: {
  searchParams: Promise<{
    farmId?: string;
    plotId?: string;
    cropId?: string;
  }>;
}) {
  const access = await resolveCropPageContext("cultivation.manage");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/cultivation"
      />
    );
  }

  if (
    !hasPermission(access.context.permissions, "farms.view") ||
    !hasPermission(access.context.permissions, "crops.view")
  ) {
    return (
      <ErrorState
        title="Permission Required"
        description="Planning a cultivation cycle requires farms.view and crops.view access in addition to cultivation.manage."
        backHref="/cultivation"
      />
    );
  }

  const sp = await searchParams;

  const [farmsRes, plotsRes, cropsRes, varietiesRes, templates, membersRes] =
    await Promise.all([
      listFarms(access.context, { page: 1, limit: 100 }),
      listPlots(access.context, { page: 1, limit: 200 }),
      listCrops(access.context, { page: 1, limit: 100 }),
      listCropVarieties(access.context, { page: 1, limit: 200 }),
      listLifecycleTemplates(access.context),
      hasPermission(access.context.permissions, "users.view")
        ? listOrganizationMembers(access.context, { limit: 100 })
        : Promise.resolve({ items: [] }),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Plan Cultivation Cycle"
        description="Assign a crop, variety, and configurable lifecycle template to a farm plot."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Cultivation", href: "/cultivation" },
          { label: "New Cultivation Cycle" },
        ]}
      />

      {farmsRes.items.length === 0 ||
      plotsRes.items.length === 0 ||
      cropsRes.items.length === 0 ? (
        <div className="space-y-3">
          <EmptyState
            title="Prerequisites needed before scheduling"
            description="Ensure you have at least one registered farm, one land plot, and one crop in the Crop Catalogue."
            actionLabel="Manage Crop Catalogue"
            actionHref="/crops"
          />
          <div className="flex justify-center">
            <Link
              href="/farms"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Manage Farms & Plots
            </Link>
          </div>
        </div>
      ) : (
        <CreateCultivationForm
          farms={farmsRes.items}
          plots={plotsRes.items}
          crops={cropsRes.items}
          varieties={varietiesRes.items}
          templates={templates}
          managers={membersRes.items}
          defaultFarmId={sp.farmId}
          defaultPlotId={sp.plotId}
          defaultCropId={sp.cropId}
        />
      )}
    </div>
  );
}
