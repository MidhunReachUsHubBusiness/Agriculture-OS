import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMachineryLabel } from "../constants/machinery.constants";
import type {
  EquipmentAllocationDTO,
  EquipmentDTO,
  FuelRecordDTO,
  MaintenanceRecordDTO,
} from "../services/machinery.service";

export function EquipmentDetailView({
  equipment,
  allocations,
  maintenance,
  fuelRecords,
}: {
  equipment: EquipmentDTO;
  allocations: EquipmentAllocationDTO[];
  maintenance: MaintenanceRecordDTO[];
  fuelRecords: FuelRecordDTO[];
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">Status</div>
            <div className="mt-1">
              <Badge>{formatMachineryLabel(equipment.status)}</Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">
              Current Meter Hours
            </div>
            <div className="mt-1 text-xl font-bold">
              {equipment.currentMeterHours} hrs
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">
              Next Service Due
            </div>
            <div className="mt-1 text-xl font-bold">
              {equipment.nextServiceDueHours != null
                ? `${equipment.nextServiceDueHours} hrs`
                : "Not set"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">Assigned Farm</div>
            <div className="mt-1 text-sm font-medium">
              {equipment.assignedFarmName ?? "Shared Org Fleet"}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Allocation History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {allocations.length === 0 ? (
              <p className="text-muted-foreground">No allocations yet.</p>
            ) : (
              allocations.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between border-b pb-2 last:border-0"
                >
                  <div>
                    <div className="font-medium">
                      {a.allocationCode} · {a.farmName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {a.taskDescription}
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline">
                      {formatMachineryLabel(a.status)}
                    </Badge>
                    <div className="text-xs text-muted-foreground">
                      {a.operatingHoursLogged}h logged
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Maintenance & Repair History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {maintenance.length === 0 ? (
              <p className="text-muted-foreground">
                No maintenance records yet.
              </p>
            ) : (
              maintenance.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between border-b pb-2 last:border-0"
                >
                  <div>
                    <div className="font-medium">
                      {m.recordNumber} ·{" "}
                      {formatMachineryLabel(m.maintenanceType)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {m.issueDescription}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">
                      ${m.totalCost.toFixed(2)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatMachineryLabel(m.status)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fuel Consumption History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {fuelRecords.length === 0 ? (
            <p className="text-muted-foreground">No fuel logs yet.</p>
          ) : (
            fuelRecords.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between border-b pb-2 last:border-0"
              >
                <div>
                  <div className="font-medium">
                    {f.fuelCode} · {f.quantityLiters} L
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Meter: {f.meterHoursAtFill}h
                    {f.fuelEfficiencyLitersPerHour != null
                      ? ` · ${f.fuelEfficiencyLitersPerHour} L/hr`
                      : ""}
                  </div>
                </div>
                <div className="font-semibold">${f.totalCost.toFixed(2)}</div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
