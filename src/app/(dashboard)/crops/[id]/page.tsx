import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { CropDetailView } from "@/modules/crops/components/crop-detail-view";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import {
  getCropById,
  listCropVarieties,
  listLifecycleTemplates,
} from "@/modules/crops/services/crop.service";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";

export const dynamic = "force-dynamic";

export default async function CropDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  const { id } = await params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  let crop;
  try {
    crop = await getCropById(access.context, parsedId.data);
  } catch {
    notFound();
  }

  const [varietiesRes, templates, cyclesRes] = await Promise.all([
    listCropVarieties(access.context, { cropId: crop.id, limit: 100 }),
    listLifecycleTemplates(access.context, crop.id),
    hasPermission(access.context.permissions, "cultivation.view")
      ? listCultivationCycles(access.context, { cropId: crop.id, limit: 20 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={crop.name}
        description={`Code: ${crop.code}${crop.scientificName ? ` · ${crop.scientificName}` : ""} · Status: ${crop.status}`}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Crop Catalogue", href: "/crops" },
          { label: crop.name },
        ]}
      />

      <CropDetailView
        crop={crop}
        varieties={varietiesRes.items}
        templates={templates}
        recentCycles={cyclesRes.items}
        canUpdate={hasPermission(access.context.permissions, "crops.update")}
        canDelete={hasPermission(access.context.permissions, "crops.delete")}
        canCreateVarietiesOrTemplates={hasPermission(
          access.context.permissions,
          "crops.create"
        )}
        canPlanCultivation={hasPermission(
          access.context.permissions,
          "cultivation.manage"
        )}
      />
    </div>
  );
}
