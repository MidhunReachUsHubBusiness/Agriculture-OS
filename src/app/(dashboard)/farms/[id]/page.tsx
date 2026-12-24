import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { FarmDetailView } from "@/modules/farms/components/farm-detail-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { getFarmById } from "@/modules/farms/services/farm.service";
import { listLandDocuments } from "@/modules/farms/services/land-document.service";
import { listPlots } from "@/modules/farms/services/plot.service";
import { listSoilRecords } from "@/modules/farms/services/soil-record.service";
import { listWaterSources } from "@/modules/farms/services/water-source.service";
import { listOrganizationMembers } from "@/modules/organizations/services/membership.service";

export const dynamic = "force-dynamic";

export default async function FarmDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await resolveFarmPageContext("farms.view");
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

  let farm;
  try {
    farm = await getFarmById(access.context, parsedId.data);
  } catch {
    notFound();
  }

  const [plotsRes, soilRes, waterRes, docsRes, membersRes] = await Promise.all([
    listPlots(access.context, { farmId: farm.id, limit: 100 }),
    listSoilRecords(access.context, { farmId: farm.id, limit: 50 }),
    listWaterSources(access.context, { farmId: farm.id, limit: 50 }),
    listLandDocuments(access.context, { farmId: farm.id, limit: 50 }),
    hasPermission(access.context.permissions, "users.view")
      ? listOrganizationMembers(access.context, { limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={farm.name}
        description={`Code: ${farm.code} · Status: ${farm.status}`}
        badge={farm.status}
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Farms", href: "/farms/list" },
          { label: farm.name },
        ]}
      />
      <FarmDetailView
        farm={farm}
        plots={plotsRes.items}
        soilRecords={soilRes.items}
        waterSources={waterRes.items}
        documents={docsRes.items}
        managers={membersRes.items}
        canCreate={hasPermission(access.context.permissions, "farms.create")}
        canUpdate={hasPermission(access.context.permissions, "farms.update")}
        canDelete={hasPermission(access.context.permissions, "farms.delete")}
      />
    </div>
  );
}
