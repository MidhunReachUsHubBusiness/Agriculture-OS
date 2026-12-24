import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PlotForm } from "@/modules/farms/components/plot-form";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listFarms } from "@/modules/farms/services/farm.service";

export const dynamic = "force-dynamic";

export default async function CreatePlotPage({
  searchParams,
}: {
  searchParams: Promise<{ farmId?: string }>;
}) {
  const access = await resolveFarmPageContext("farms.create");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/farms/plots"
      />
    );
  }

  const { farmId } = await searchParams;
  const farmsRes = await listFarms(access.context, { page: 1, limit: 100 });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Register Land Plot"
        description="Subdivide a farm into a measurable plot with soil type, irrigation, boundaries, and lease terms."
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Plots", href: "/farms/plots" },
          { label: "New Plot" },
        ]}
      />
      {farmsRes.items.length === 0 ? (
        <EmptyState
          title="Register a farm before adding plots"
          description="Every plot must belong to a parent farm. Create your first farm estate first."
          actionLabel="Register Farm"
          actionHref="/farms/new"
        />
      ) : (
        <PlotForm
          mode="create"
          farms={farmsRes.items}
          defaultFarmId={farmId}
        />
      )}
    </div>
  );
}
