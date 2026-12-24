import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { EquipmentDetailView } from "@/modules/machinery/components/equipment-detail-view";
import {
  getEquipmentById,
  listEquipmentAllocations,
  listFuelRecords,
  listMaintenanceRecords,
} from "@/modules/machinery/services/machinery.service";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";

export const dynamic = "force-dynamic";

export default async function EquipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const guard = await resolveOperationsPageContext("machinery.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/machinery/equipment"
      />
    );
  }

  const { id } = await params;
  const [equipment, allocRes, maintRes, fuelRes] = await Promise.all([
    getEquipmentById(guard.context, id),
    listEquipmentAllocations(guard.context, { equipmentId: id, limit: 50 }),
    listMaintenanceRecords(guard.context, { equipmentId: id, limit: 50 }),
    listFuelRecords(guard.context, { equipmentId: id, limit: 50 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={equipment.name}
        description={`${equipment.equipmentCode}${equipment.make ? ` · ${equipment.make}` : ""}${equipment.modelName ? ` ${equipment.modelName}` : ""}`}
        breadcrumbs={[
          { label: "Machinery", href: "/machinery" },
          { label: "Equipment", href: "/machinery/equipment" },
          { label: equipment.equipmentCode },
        ]}
        actions={
          <Link
            href="/machinery/equipment"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="size-4" />
            Back to Equipment
          </Link>
        }
      />
      <EquipmentDetailView
        equipment={equipment}
        allocations={allocRes.items}
        maintenance={maintRes.items}
        fuelRecords={fuelRes.items}
      />
    </div>
  );
}
