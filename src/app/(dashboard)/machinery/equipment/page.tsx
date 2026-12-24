import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { EquipmentRegistryView } from "@/modules/machinery/components/equipment-registry-view";
import {
  listEquipment,
  listEquipmentAllocations,
} from "@/modules/machinery/services/machinery.service";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";
import { listEmployees } from "@/modules/workforce/services/workforce.service";

export const dynamic = "force-dynamic";

export default async function EquipmentRegistryPage() {
  const guard = await resolveOperationsPageContext("machinery.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/machinery"
      />
    );
  }

  const [eqRes, allocRes, farmsRes, cyclesRes, empRes] = await Promise.all([
    listEquipment(guard.context, { limit: 100 }),
    listEquipmentAllocations(guard.context, { limit: 100 }),
    listFarms(guard.context, { limit: 100 }),
    listCultivationCycles(guard.context, { limit: 100 }),
    hasPermission(guard.context.permissions, "employees.view")
      ? listEmployees(guard.context, { limit: 100 })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tractors, Equipment & Allocations"
        description="Register agricultural machinery, assign field allocations to farms and cycles, and log operating hours."
        breadcrumbs={[
          { label: "Machinery", href: "/machinery" },
          { label: "Equipment" },
        ]}
      />
      <EquipmentRegistryView
        initialEquipment={eqRes.items}
        initialAllocations={allocRes.items}
        farms={farmsRes.items.map((f) => ({ id: f.id, name: f.name }))}
        cycles={cyclesRes.items.map((c) => ({ id: c.id, name: c.name }))}
        employees={empRes.items.map((e) => ({ id: e.id, fullName: e.fullName }))}
        canManage={hasPermission(guard.context.permissions, "machinery.manage")}
      />
    </div>
  );
}
