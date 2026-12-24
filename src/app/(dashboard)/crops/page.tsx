import Link from "next/link";
import { BarChart3, Sprout } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { CropCatalogueView } from "@/modules/crops/components/crop-catalogue-view";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import { listCrops } from "@/modules/crops/services/crop.service";

export const dynamic = "force-dynamic";

export default async function CropCataloguePage() {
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

  const result = await listCrops(access.context, { page: 1, limit: 20 });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Crop Catalogue"
        description="Manage registered crops, agronomic baselines, soil suitability, varieties, and configurable lifecycle templates."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Crop Catalogue" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/crops/varieties"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Sprout className="size-4" />
              Crop Varieties
            </Link>
            <Link
              href="/crops/reports"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <BarChart3 className="size-4" />
              Crop Reports
            </Link>
          </div>
        }
      />

      <CropCatalogueView
        initialItems={result.items}
        initialMeta={result.meta}
        canCreate={hasPermission(access.context.permissions, "crops.create")}
      />
    </div>
  );
}
