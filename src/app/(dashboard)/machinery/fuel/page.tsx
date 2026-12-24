import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { FuelRecordsView } from "@/modules/machinery/components/fuel-records-view";
import {
  listEquipment,
  listFuelRecords,
} from "@/modules/machinery/services/machinery.service";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";

export const dynamic = "force-dynamic";

export default async function FuelPage() {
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

  const [fuelRes, eqRes, farmsRes, cyclesRes] = await Promise.all([
    listFuelRecords(guard.context, { limit: 100 }),
    listEquipment(guard.context, { limit: 100 }),
    listFarms(guard.context, { limit: 100 }),
    listCultivationCycles(guard.context, { limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fuel Consumption & Efficiency Logs"
        description="Monitor diesel/petrol fills, meter-hour efficiency (L/hr), and fuel costs across farms and cultivation cycles."
        breadcrumbs={[
          { label: "Machinery", href: "/machinery" },
          { label: "Fuel Logs" },
        ]}
      />
      <FuelRecordsView
        initialFuel={fuelRes.items}
        equipment={eqRes.items}
        farms={farmsRes.items.map((f) => ({ id: f.id, name: f.name }))}
        cycles={cyclesRes.items.map((c) => ({ id: c.id, name: c.name }))}
        canManage={hasPermission(guard.context.permissions, "machinery.manage")}
      />
    </div>
  );
}
