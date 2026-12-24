"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fuel, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/utils/api-client";
import type { EquipmentDTO, FuelRecordDTO } from "../services/machinery.service";

export function FuelRecordsView({
  initialFuel,
  equipment,
  farms,
  cycles,
  canManage,
}: {
  initialFuel: FuelRecordDTO[];
  equipment: EquipmentDTO[];
  farms: { id: string; name: string }[];
  cycles: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [records, setRecords] = useState(initialFuel);
  const [openModal, setOpenModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [form, setForm] = useState({
    fuelCode: "",
    equipmentId: equipment[0]?.id ?? "",
    farmId: "",
    cultivationCycleId: "",
    fueledAt: todayStr,
    quantityLiters: "60",
    unitCost: "1.45",
    meterHoursAtFill: String(equipment[0]?.currentMeterHours ?? 0),
    supplierOrStation: "",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<FuelRecordDTO>(
        "/api/machinery/fuel",
        {
        method: "POST",
        body: JSON.stringify({
          ...form,
          farmId: form.farmId || null,
          cultivationCycleId: form.cultivationCycleId || null,
          quantityLiters: Number(form.quantityLiters),
          unitCost: Number(form.unitCost),
          meterHoursAtFill: Number(form.meterHoursAtFill),
          supplierOrStation: form.supplierOrStation || null,
        }),
      });
      setRecords((prev) => [created, ...prev]);
      setOpenModal(false);
      setForm({ ...form, fuelCode: "" });
      toast.success(`Fuel log ${created.fuelCode} recorded`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to record fuel");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {canManage && (
          <Button
            size="sm"
            disabled={equipment.length === 0}
            onClick={() => setOpenModal(true)}
          >
            <Plus className="size-4" />
            Log Fuel Fill
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Code & Date</th>
                  <th className="px-4 py-3">Equipment</th>
                  <th className="px-4 py-3">Farm / Cycle</th>
                  <th className="px-4 py-3">Quantity & Meter</th>
                  <th className="px-4 py-3">Efficiency</th>
                  <th className="px-4 py-3 text-right">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      <Fuel className="mx-auto mb-2 size-6 opacity-40" />
                      No fuel consumption logs yet.
                    </td>
                  </tr>
                ) : (
                  records.map((f) => (
                    <tr key={f.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{f.fuelCode}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(f.fueledAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{f.equipmentName}</div>
                        <div className="text-xs text-muted-foreground">
                          {f.supplierOrStation ?? "On-farm tank"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div>{f.farmName ?? "—"}</div>
                        {f.cycleName && <div>Cycle: {f.cycleName}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {f.quantityLiters} L @ ${f.unitCost.toFixed(2)}/L
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Meter: {f.meterHoursAtFill}h
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {f.fuelEfficiencyLitersPerHour != null
                          ? `${f.fuelEfficiencyLitersPerHour} L/hr`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        ${f.totalCost.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Fuel Consumption</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Fuel Code *</Label>
                <Input
                  required
                  placeholder="FUEL-2026-01"
                  value={form.fuelCode}
                  onChange={(e) =>
                    setForm({ ...form, fuelCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Equipment *</Label>
                <select
                  value={form.equipmentId}
                  onChange={(e) =>
                    setForm({ ...form, equipmentId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {equipment.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.name} ({eq.currentMeterHours}h)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Date *</Label>
                <Input
                  type="date"
                  required
                  value={form.fueledAt}
                  onChange={(e) =>
                    setForm({ ...form, fueledAt: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Meter Hours at Fill *</Label>
                <Input
                  type="number"
                  step="0.1"
                  required
                  value={form.meterHoursAtFill}
                  onChange={(e) =>
                    setForm({ ...form, meterHoursAtFill: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Liters *</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={form.quantityLiters}
                  onChange={(e) =>
                    setForm({ ...form, quantityLiters: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Unit Cost ($/L) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.unitCost}
                  onChange={(e) =>
                    setForm({ ...form, unitCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Farm</Label>
                <select
                  value={form.farmId}
                  onChange={(e) => setForm({ ...form, farmId: e.target.value })}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">None</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Cultivation Cycle</Label>
                <select
                  value={form.cultivationCycleId}
                  onChange={(e) =>
                    setForm({ ...form, cultivationCycleId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">None</option>
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Station / Bulk Tank</Label>
              <Input
                placeholder="Estate Diesel Skid Tank #1"
                value={form.supplierOrStation}
                onChange={(e) =>
                  setForm({ ...form, supplierOrStation: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Save Fuel Log
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
