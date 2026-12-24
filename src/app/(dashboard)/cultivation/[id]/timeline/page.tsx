import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { objectIdSchema } from "@/lib/validations/common";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import { CultivationTimelineView } from "@/modules/cultivation/components/cultivation-timeline-view";
import {
  getCultivationCycleById,
  listCultivationStages,
} from "@/modules/cultivation/services/cultivation.service";

export const dynamic = "force-dynamic";

export default async function CultivationTimelinePage({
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

  const stages = await listCultivationStages(access.context, cycle.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Lifecycle Timeline — ${cycle.name}`}
        description={`Track agronomic stages, checklists, actual transition dates, and stage-specific field activities for ${cycle.cropName}.`}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Cultivation", href: "/cultivation" },
          { label: cycle.name, href: `/cultivation/${cycle.id}` },
          { label: "Lifecycle Timeline" },
        ]}
      />

      <CultivationTimelineView
        cycle={cycle}
        stages={stages}
        canManage={hasPermission(
          access.context.permissions,
          "cultivation.manage"
        )}
      />
    </div>
  );
}
