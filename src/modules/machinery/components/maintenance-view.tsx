"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import {
  formatMachineryLabel,
  MAINTENANCE_TYPES,
} from "../constants/machinery.constants";
import type {
  EquipmentDTO,
  MaintenanceRecordDTO,
} from "../services/machinery.service";

export function MaintenanceView({
  initialRecords,
  equipment,
  inventoryParts,
  warehouses,
  canManage,
}: {
  initialRecords: MaintenanceRecordDTO[];
  equipment: EquipmentDTO[];
  inventoryParts: { id: string; name: string; sku: string; standardUnitCost: number }[];
  warehouses: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [records, setRecords] = useState(initialRecords);
  const [openCreate, setOpenCreate] = useState(false);
  const [completeTarget, setCompleteTarget] =
    useState<MaintenanceRecordDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [form, setForm] = useState({
    recordNumber: "",
    equipmentId: equipment[0]?.id ?? "",
    maintenanceType: "preventive",
    initialStatus: "scheduled",
    scheduledDate: todayStr,
    laborCost: "0",
    performedBy: "",
    issueDescription: "",
    partItemId: "",
    partWarehouseId: warehouses[0]?.id ?? "",
    partQty: "1",
  });

  const [compForm, setCompForm] = useState({
    meterHoursAtService: "",
    nextServiceDueHours: "",
    laborCost: "0",
    workPerformed: "",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const selectedPart = inventoryParts.find((p) => p.id === form.partItemId);
      const partsUsed = selectedPart
        ? [
            {
              inventoryItemId: selectedPart.id,
              warehouseId: form.partWarehouseId || null,
              partName: selectedPart.name,
              quantity: Number(form.partQty),
              unitCost: selectedPart.standardUnitCost,
            },
          ]
        : [];

      const { data: created } = await apiFetch<MaintenanceRecordDTO>(
        "/api/machinery/maintenance",
        {
          method: "POST",
          body: JSON.stringify({
            recordNumber: form.recordNumber,
            equipmentId: form.equipmentId,
            maintenanceType: form.maintenanceType,
            initialStatus: form.initialStatus,
            scheduledDate: form.scheduledDate,
            laborCost: Number(form.laborCost),
            performedBy: form.performedBy || null,
            issueDescription: form.issueDescription,
            partsUsed,
          }),
        }
      );
      setRecords((prev) => [created, ...prev]);
      setOpenCreate(false);
      setForm({ ...form, recordNumber: "", issueDescription: "", partItemId: "" });
      toast.success(`Maintenance ${created.recordNumber} created`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save maintenance");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault();
    if (!completeTarget) return;
    setSubmitting(true);
    try {
      const { data: updated } = await apiFetch<MaintenanceRecordDTO>(
        `/api/machinery/maintenance/${completeTarget.id}/complete`,
        {
          method: "POST",
          body: JSON.stringify({
            meterHoursAtService: compForm.meterHoursAtService
              ? Number(compForm.meterHoursAtService)
              : null,
            nextServiceDueHours: compForm.nextServiceDueHours
              ? Number(compForm.nextServiceDueHours)
              : null,
            laborCost: Number(compForm.laborCost),
            workPerformed: compForm.workPerformed,
          }),
        }
      );
      setRecords((prev) =>
        prev.map((r) => (r.id === completeTarget.id ? updated : r))
      );
      setCompleteTarget(null);
      toast.success(`Completed ${updated.recordNumber}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Completion failed");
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
            onClick={() => setOpenCreate(true)}
          >
            <Plus className="size-4" />
            Schedule Maintenance / Log Repair
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Record & Equipment</th>
                  <th className="px-4 py-3">Type & Date</th>
                  <th className="px-4 py-3">Issue / Scope & Parts</th>
                  <th className="px-4 py-3">Cost (Labor / Parts)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      <Wrench className="mx-auto mb-2 size-6 opacity-40" />
                      No maintenance records logged.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{r.recordNumber}</div>
                        <div className="text-xs text-muted-foreground">
                          {r.equipmentName}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{formatMachineryLabel(r.maintenanceType)}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(r.scheduledDate).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{r.issueDescription}</div>
                        {r.partsUsed.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Parts:{" "}
                            {r.partsUsed
                              .map((p) => `${p.partName} (${p.quantity})`)
                              .join(", ")}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">
                          ${r.totalCost.toFixed(2)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          L: ${r.laborCost.toFixed(0)} · P: $
                          {r.partsCost.toFixed(0)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            r.status === "completed" ? "default" : "secondary"
                          }
                        >
                          {formatMachineryLabel(r.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage &&
                          (r.status === "scheduled" ||
                            r.status === "in_progress") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setCompleteTarget(r);
                                setCompForm({
                                  meterHoursAtService: String(
                                    r.meterHoursAtService ?? ""
                                  ),
                                  nextServiceDueHours: "",
                                  laborCost: "0",
                                  workPerformed: "",
                                });
                              }}
                            >
                              <CheckCircle2 className="size-3.5" />
                              Complete
                            </Button>
                          )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Schedule Maintenance or Log Repair</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Record Number *</Label>
                <Input
                  required
                  placeholder="MNT-2026-01"
                  value={form.recordNumber}
                  onChange={(e) =>
                    setForm({ ...form, recordNumber: e.target.value })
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
                      {eq.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Maintenance Type</Label>
                <select
                  value={form.maintenanceType}
                  onChange={(e) =>
                    setForm({ ...form, maintenanceType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {MAINTENANCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatMachineryLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Scheduled Date *</Label>
                <Input
                  type="date"
                  required
                  value={form.scheduledDate}
                  onChange={(e) =>
                    setForm({ ...form, scheduledDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={form.initialStatus}
                  onChange={(e) =>
                    setForm({ ...form, initialStatus: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Labor Cost ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.laborCost}
                  onChange={(e) =>
                    setForm({ ...form, laborCost: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Issue / Service Scope *</Label>
              <Input
                required
                placeholder="500-hour oil filter & hydraulic seal replacement"
                value={form.issueDescription}
                onChange={(e) =>
                  setForm({ ...form, issueDescription: e.target.value })
                }
              />
            </div>
            {inventoryParts.length > 0 && warehouses.length > 0 && (
              <div className="grid gap-2 rounded-md border bg-muted/20 p-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">
                    Spare Part from Inventory (Optional)
                  </Label>
                  <select
                    value={form.partItemId}
                    onChange={(e) =>
                      setForm({ ...form, partItemId: e.target.value })
                    }
                    className="h-9 w-full rounded-md border bg-background px-2 text-xs"
                  >
                    <option value="">No inventory part deduction</option>
                    {inventoryParts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Part Qty</Label>
                  <Input
                    type="number"
                    min="1"
                    value={form.partQty}
                    onChange={(e) =>
                      setForm({ ...form, partQty: e.target.value })
                    }
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenCreate(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Maintenance"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(completeTarget)}
        onOpenChange={(open) => {
          if (!open) setCompleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Complete Maintenance — {completeTarget?.recordNumber}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleComplete} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Service Hours</Label>
                <Input
                  type="number"
                  value={compForm.meterHoursAtService}
                  onChange={(e) =>
                    setCompForm({
                      ...compForm,
                      meterHoursAtService: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Next Due Hours</Label>
                <Input
                  type="number"
                  value={compForm.nextServiceDueHours}
                  onChange={(e) =>
                    setCompForm({
                      ...compForm,
                      nextServiceDueHours: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Extra Labor ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={compForm.laborCost}
                  onChange={(e) =>
                    setCompForm({ ...compForm, laborCost: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Work Performed *</Label>
              <Input
                required
                placeholder="Replaced filters, topped off hydraulic fluid, pressure tested."
                value={compForm.workPerformed}
                onChange={(e) =>
                  setCompForm({ ...compForm, workPerformed: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompleteTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Mark Completed
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
