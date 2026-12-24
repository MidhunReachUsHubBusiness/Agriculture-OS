"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, Plus, Search, Tractor, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  formatMachineryLabel,
  FUEL_TYPES,
} from "../constants/machinery.constants";
import type {
  EquipmentAllocationDTO,
  EquipmentDTO,
} from "../services/machinery.service";

export function EquipmentRegistryView({
  initialEquipment,
  initialAllocations,
  farms,
  cycles,
  employees,
  canManage,
}: {
  initialEquipment: EquipmentDTO[];
  initialAllocations: EquipmentAllocationDTO[];
  farms: { id: string; name: string }[];
  cycles: { id: string; name: string }[];
  employees: { id: string; fullName: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [equipment, setEquipment] = useState(initialEquipment);
  const [allocations, setAllocations] = useState(initialAllocations);
  const [search, setSearch] = useState("");
  const [openCreate, setOpenCreate] = useState(false);
  const [openAlloc, setOpenAlloc] = useState(false);
  const [completeTarget, setCompleteTarget] =
    useState<EquipmentAllocationDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [eqForm, setEqForm] = useState({
    equipmentCode: "",
    name: "",
    category: "tractor",
    make: "",
    modelName: "",
    registrationNumber: "",
    fuelType: "diesel",
    assignedFarmId: "",
    status: "available",
    currentMeterHours: "0",
    nextServiceDueHours: "",
  });

  const [allocForm, setAllocForm] = useState({
    allocationCode: "",
    equipmentId: "",
    farmId: farms[0]?.id ?? "",
    cultivationCycleId: "",
    operatorEmployeeId: "",
    taskDescription: "",
    allocatedFrom: todayStr,
    startMeterHours: "0",
  });

  const [endMeterHours, setEndMeterHours] = useState("");

  const filtered = equipment.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.equipmentCode.toLowerCase().includes(q) ||
      (item.registrationNumber ?? "").toLowerCase().includes(q)
    );
  });

  const availableEquipment = equipment.filter((e) => e.status === "available");

  async function handleCreateEquipment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<EquipmentDTO>(
        "/api/machinery/equipment",
        {
        method: "POST",
        body: JSON.stringify({
          ...eqForm,
          assignedFarmId: eqForm.assignedFarmId || null,
          currentMeterHours: Number(eqForm.currentMeterHours),
          nextServiceDueHours: eqForm.nextServiceDueHours
            ? Number(eqForm.nextServiceDueHours)
            : null,
        }),
      });
      setEquipment((prev) => [created, ...prev]);
      setOpenCreate(false);
      setEqForm({ ...eqForm, equipmentCode: "", name: "", registrationNumber: "" });
      toast.success(`Registered ${created.name}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register equipment");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateAllocation(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<EquipmentAllocationDTO>(
        "/api/machinery/allocations",
        {
          method: "POST",
          body: JSON.stringify({
            ...allocForm,
            cultivationCycleId: allocForm.cultivationCycleId || null,
            operatorEmployeeId: allocForm.operatorEmployeeId || null,
            startMeterHours: Number(allocForm.startMeterHours),
          }),
        }
      );
      setAllocations((prev) => [created, ...prev]);
      setEquipment((prev) =>
        prev.map((eq) =>
          eq.id === created.equipmentId ? { ...eq, status: "allocated" } : eq
        )
      );
      setOpenAlloc(false);
      toast.success(`Allocated ${created.equipmentName}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Allocation failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!completeTarget) return;
    setSubmitting(true);
    try {
      const { data: updated } = await apiFetch<EquipmentAllocationDTO>(
        `/api/machinery/allocations/${completeTarget.id}/complete`,
        {
          method: "POST",
          body: JSON.stringify({
            endMeterHours: Number(endMeterHours),
          }),
        }
      );
      setAllocations((prev) =>
        prev.map((a) => (a.id === completeTarget.id ? updated : a))
      );
      setEquipment((prev) =>
        prev.map((eq) =>
          eq.id === updated.equipmentId
            ? {
                ...eq,
                status: "available",
                currentMeterHours: Math.max(
                  eq.currentMeterHours,
                  updated.endMeterHours ?? eq.currentMeterHours
                ),
              }
            : eq
        )
      );
      setCompleteTarget(null);
      toast.success(
        `Returned ${updated.equipmentName} (${updated.operatingHoursLogged}h logged)`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Completion failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(eq: EquipmentDTO) {
    try {
      await apiFetch(`/api/machinery/equipment/${eq.id}`, {
        method: "DELETE",
      });
      setEquipment((prev) => prev.filter((item) => item.id !== eq.id));
      toast.success(`Retired ${eq.name}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tractor, code, plate..."
            className="pl-8"
          />
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={availableEquipment.length === 0 || farms.length === 0}
              onClick={() => {
                const first = availableEquipment[0];
                setAllocForm({
                  ...allocForm,
                  equipmentId: first?.id ?? "",
                  startMeterHours: String(first?.currentMeterHours ?? 0),
                });
                setOpenAlloc(true);
              }}
            >
              <Plus className="size-4" />
              Allocate Equipment
            </Button>
            <Button size="sm" onClick={() => setOpenCreate(true)}>
              <Plus className="size-4" />
              Register Tractor / Equipment
            </Button>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Tractor}
          title="No machinery registered"
          description="Register tractors, planters, sprayers, harvesters, and irrigation pumps to track meter hours, allocations, and maintenance."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Equipment</th>
                    <th className="px-4 py-3">Category & Fuel</th>
                    <th className="px-4 py-3">Assigned Farm</th>
                    <th className="px-4 py-3">Meter Hours</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((eq) => (
                    <tr key={eq.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{eq.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {eq.equipmentCode}
                          {eq.make ? ` · ${eq.make}` : ""}
                          {eq.modelName ? ` ${eq.modelName}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{formatMachineryLabel(eq.category)}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatMachineryLabel(eq.fuelType)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {eq.assignedFarmName ?? "Shared Fleet"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {eq.currentMeterHours} hrs
                        </div>
                        {eq.serviceDueSoon && (
                          <div className="text-xs font-medium text-amber-600">
                            Service due soon
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            eq.status === "available"
                              ? "default"
                              : eq.status === "allocated"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {formatMachineryLabel(eq.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Link
                            href={`/machinery/equipment/${eq.id}`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            <Eye className="size-3.5" />
                            Details
                          </Link>
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(eq)}
                            >
                              <Trash2 className="size-3.5 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Equipment Allocations & Operating Hours
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Code & Machine</th>
                  <th className="px-4 py-3">Farm / Cycle / Operator</th>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Meter Hours</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {allocations.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      No allocations recorded yet.
                    </td>
                  </tr>
                ) : (
                  allocations.map((a) => (
                    <tr key={a.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{a.allocationCode}</div>
                        <div className="text-xs text-muted-foreground">
                          {a.equipmentName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div className="font-medium text-foreground">
                          {a.farmName}
                        </div>
                        {a.cycleName && <div>Cycle: {a.cycleName}</div>}
                        {a.operatorName && <div>Op: {a.operatorName}</div>}
                      </td>
                      <td className="px-4 py-3">{a.taskDescription}</td>
                      <td className="px-4 py-3">
                        {a.startMeterHours}h →{" "}
                        {a.endMeterHours != null ? `${a.endMeterHours}h` : "Active"}{" "}
                        {a.operatingHoursLogged > 0 && (
                          <span className="text-xs text-emerald-700">
                            (+{a.operatingHoursLogged}h)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            a.status === "completed" ? "default" : "secondary"
                          }
                        >
                          {formatMachineryLabel(a.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && a.status === "active" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setCompleteTarget(a);
                              setEndMeterHours(String(a.startMeterHours + 4));
                            }}
                          >
                            <CheckCircle2 className="size-3.5" />
                            Return & Log Hours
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
            <DialogTitle>Register Tractor / Equipment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateEquipment} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Equipment Code *</Label>
                <Input
                  required
                  placeholder="EQ-TRC-01"
                  value={eqForm.equipmentCode}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, equipmentCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Equipment Name *</Label>
                <Input
                  required
                  placeholder="John Deere 6155M Tractor"
                  value={eqForm.name}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  value={eqForm.category}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, category: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EQUIPMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {formatMachineryLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Fuel Type</Label>
                <select
                  value={eqForm.fuelType}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, fuelType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {FUEL_TYPES.map((f) => (
                    <option key={f} value={f}>
                      {formatMachineryLabel(f)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Make</Label>
                <Input
                  placeholder="John Deere"
                  value={eqForm.make}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, make: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Model</Label>
                <Input
                  placeholder="6155M"
                  value={eqForm.modelName}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, modelName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Assigned Farm</Label>
                <select
                  value={eqForm.assignedFarmId}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, assignedFarmId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Shared Org Fleet</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={eqForm.status}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, status: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EQUIPMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatMachineryLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Current Meter Hours</Label>
                <Input
                  type="number"
                  min="0"
                  value={eqForm.currentMeterHours}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, currentMeterHours: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Next Service Due Hours</Label>
                <Input
                  type="number"
                  min="0"
                  value={eqForm.nextServiceDueHours}
                  onChange={(e) =>
                    setEqForm({
                      ...eqForm,
                      nextServiceDueHours: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenCreate(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Register"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openAlloc} onOpenChange={setOpenAlloc}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Allocate Equipment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAllocation} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Allocation Code *</Label>
                <Input
                  required
                  placeholder="ALC-2026-01"
                  value={allocForm.allocationCode}
                  onChange={(e) =>
                    setAllocForm({
                      ...allocForm,
                      allocationCode: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Equipment *</Label>
                <select
                  value={allocForm.equipmentId}
                  onChange={(e) =>
                    setAllocForm({ ...allocForm, equipmentId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {availableEquipment.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.name} ({eq.currentMeterHours}h)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Farm *</Label>
                <select
                  value={allocForm.farmId}
                  onChange={(e) =>
                    setAllocForm({ ...allocForm, farmId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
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
                  value={allocForm.cultivationCycleId}
                  onChange={(e) =>
                    setAllocForm({
                      ...allocForm,
                      cultivationCycleId: e.target.value,
                    })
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
              <div className="space-y-1">
                <Label>Operator</Label>
                <select
                  value={allocForm.operatorEmployeeId}
                  onChange={(e) =>
                    setAllocForm({
                      ...allocForm,
                      operatorEmployeeId: e.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Unassigned</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Start Meter Hours</Label>
                <Input
                  type="number"
                  min="0"
                  value={allocForm.startMeterHours}
                  onChange={(e) =>
                    setAllocForm({
                      ...allocForm,
                      startMeterHours: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Task Description *</Label>
              <Input
                required
                placeholder="Primary tillage & seedbed preparation"
                value={allocForm.taskDescription}
                onChange={(e) =>
                  setAllocForm({
                    ...allocForm,
                    taskDescription: e.target.value,
                  })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenAlloc(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Allocate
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
              Complete Allocation — {completeTarget?.equipmentName}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCompleteAllocation} className="space-y-3">
            <div className="space-y-1">
              <Label>
                End Meter Hours (Start: {completeTarget?.startMeterHours}h) *
              </Label>
              <Input
                type="number"
                step="0.1"
                required
                value={endMeterHours}
                onChange={(e) => setEndMeterHours(e.target.value)}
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
                Complete & Release
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
