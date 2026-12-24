import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import { CultivationDetailView } from "@/modules/cultivation/components/cultivation-detail-view";
import {
  getCultivationCycleById,
  listCultivationActivities,
  listCultivationStages,
} from "@/modules/cultivation/services/cultivation.service";
import { listInventoryItems } from "@/modules/inventory/services/inventory.service";
import { listOrganizationMembers } from "@/modules/organizations/services/membership.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function CultivationDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await resolveCropPageContext("cultivation.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/cultivation"
      />
    );
  }

  const { id } = await params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  let cycle;
  try {
    cycle = await getCultivationCycleById(access.context, parsedId.data);
  } catch {
    notFound();
  }

  const [stages, activitiesRes, membersRes, invRes, whRes] = await Promise.all([
    listCultivationStages(access.context, cycle.id),
    listCultivationActivities(access.context, {
      cultivationCycleId: cycle.id,
      page: 1,
      limit: 20,
    }),
    hasPermission(access.context.permissions, "users.view")
      ? listOrganizationMembers(access.context, { limit: 100 })
      : Promise.resolve({ items: [] }),
    hasPermission(access.context.permissions, "inventory.view")
      ? listInventoryItems(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
    hasPermission(access.context.permissions, "warehouses.view")
      ? listWarehouses(access.context, { page: 1, limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={cycle.name}
        description={`Code: ${cycle.code} · ${cycle.cropName} on ${cycle.farmName} / ${cycle.plotName}`}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Cultivation", href: "/cultivation" },
          { label: cycle.name },
        ]}
      />

      <CultivationDetailView
        cycle={cycle}
        stages={stages}
        initialActivities={activitiesRes}
        managers={membersRes.items}
        inventoryItems={invRes.items}
        warehouses={whRes.items}
        canManage={hasPermission(
          access.context.permissions,
          "cultivation.manage"
        )}
      />
    </div>
  );
}
