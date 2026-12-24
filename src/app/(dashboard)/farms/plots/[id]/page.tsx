import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { PlotDetailView } from "@/modules/farms/components/plot-detail-view";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listLandDocuments } from "@/modules/farms/services/land-document.service";
import { getPlotById } from "@/modules/farms/services/plot.service";
import { listSoilRecords } from "@/modules/farms/services/soil-record.service";

export const dynamic = "force-dynamic";

export default async function PlotDetailsPage({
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
        backHref="/farms/plots"
      />
    );
  }

  const { id } = await params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  let plot;
  try {
    plot = await getPlotById(access.context, parsedId.data);
  } catch {
    notFound();
  }

  const [farmsRes, soilRes, docsRes] = await Promise.all([
    listFarms(access.context, { page: 1, limit: 100 }),
    listSoilRecords(access.context, { plotId: plot.id, limit: 50 }),
    listLandDocuments(access.context, { plotId: plot.id, limit: 50 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={plot.name}
        description={`Code: ${plot.code} · Farm: ${plot.farmName}`}
        badge={plot.status}
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Plots", href: "/farms/plots" },
          { label: plot.name },
        ]}
      />
      <PlotDetailView
        plot={plot}
        farms={farmsRes.items}
        soilRecords={soilRes.items}
        documents={docsRes.items}
        canUpdate={hasPermission(access.context.permissions, "farms.update")}
        canDelete={hasPermission(access.context.permissions, "farms.delete")}
      />
    </div>
  );
}
