import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { CropVarietiesView } from "@/modules/crops/components/crop-varieties-view";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import {
  listCrops,
  listCropVarieties,
} from "@/modules/crops/services/crop.service";

export const dynamic = "force-dynamic";

export default async function CropVarietiesPage() {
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

  const [varietiesRes, cropsRes] = await Promise.all([
    listCropVarieties(access.context, { page: 1, limit: 20 }),
    listCrops(access.context, { page: 1, limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Crop Varieties"
        description="Manage cultivar maturity days, yield benchmarks, seed rates, disease resistance, and quality traits."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Crop Catalogue", href: "/crops" },
          { label: "Varieties" },
        ]}
      />

      <CropVarietiesView
        initialItems={varietiesRes.items}
        initialMeta={varietiesRes.meta}
        crops={cropsRes.items}
        canCreate={hasPermission(access.context.permissions, "crops.create")}
        canUpdate={hasPermission(access.context.permissions, "crops.update")}
        canDelete={hasPermission(access.context.permissions, "crops.delete")}
      />
    </div>
  );
}
