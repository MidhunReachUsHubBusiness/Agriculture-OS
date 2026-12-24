"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckSquare, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type { StorageLocationDTO } from "@/modules/warehouses/services/storage-location.service";
import {
  formatHarvestLabel,
  QUALITY_INSPECTION_OUTCOMES,
  STORAGE_LOCATION_TYPES,
  WASTAGE_CAUSES,
} from "../constants/harvest.constants";
import type {
  HarvestBatchDTO,
  ProductGradeDTO,
  QualityInspectionDTO,
  WastageRecordDTO,
} from "../services/harvest.service";

export function QualityWastageView({
  initialInspections,
  initialWastage,
  initialLocations,
  batches,
  grades,
  warehouses,
  canManage,
  canManageWarehouses,
}: {
  initialInspections: QualityInspectionDTO[];
  initialWastage: WastageRecordDTO[];
  initialLocations: StorageLocationDTO[];
  batches: HarvestBatchDTO[];
  grades: ProductGradeDTO[];
  warehouses: { id: string; name: string }[];
  canManage: boolean;
  canManageWarehouses: boolean;
}) {
  const router = useRouter();
  const [inspections, setInspections] = useState(initialInspections);
  const [wastage, setWastage] = useState(initialWastage);
  const [locations, setLocations] = useState(initialLocations);

  const [openInsp, setOpenInsp] = useState(false);
  const [openWaste, setOpenWaste] = useState(false);
  const [openLoc, setOpenLoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [inspForm, setInspForm] = useState({
    inspectionCode: "",
    harvestBatchId: batches[0]?.id ?? "",
    gradeId: grades[0]?.id ?? "",
    inspectorName: "",
    moisturePercent: "12.5",
    defectPercent: "1.2",
    outcome: "passed",
    observations: "",
  });

  const [wasteForm, setWasteForm] = useState({
    wastageCode: "",
    harvestBatchId: batches[0]?.id ?? "",
    cause: "spoilage",
    quantityKg: "25",
    disposalMethod: "Composting",
    notes: "",
  });

  const [locForm, setLocForm] = useState({
    warehouseId: warehouses[0]?.id ?? "",
    code: "",
    name: "",
    locationType: "zone",
    capacityKg: "20000",
    targetTempC: "14",
  });

  async function handleCreateInspection(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<QualityInspectionDTO>(
        "/api/harvest/inspections",
        {
          method: "POST",
          body: JSON.stringify({
            ...inspForm,
            gradeId: inspForm.gradeId || null,
            moisturePercent: Number(inspForm.moisturePercent),
            defectPercent: Number(inspForm.defectPercent),
          }),
        }
      );
      setInspections((prev) => [created, ...prev]);
      setOpenInsp(false);
      setInspForm({ ...inspForm, inspectionCode: "", observations: "" });
      toast.success(`Logged inspection ${created.inspectionCode}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save inspection");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateWastage(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<WastageRecordDTO>(
        "/api/harvest/wastage",
        {
          method: "POST",
          body: JSON.stringify({
            ...wasteForm,
            quantityKg: Number(wasteForm.quantityKg),
          }),
        }
      );
      setWastage((prev) => [created, ...prev]);
      setOpenWaste(false);
      setWasteForm({ ...wasteForm, wastageCode: "", notes: "" });
      toast.success(
        `Wastage ${created.wastageCode} recorded & deducted from storage`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to log wastage");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateLocation(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<StorageLocationDTO>(
        "/api/warehouses/locations",
        {
          method: "POST",
          body: JSON.stringify({
            ...locForm,
            capacityKg: Number(locForm.capacityKg),
            targetTempC: locForm.targetTempC
              ? Number(locForm.targetTempC)
              : null,
          }),
        }
      );
      setLocations((prev) => [...prev, created]);
      setOpenLoc(false);
      setLocForm({ ...locForm, code: "", name: "" });
      toast.success(`Created storage location ${created.code}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create location");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-end gap-2">
        {canManageWarehouses && (
          <Button
            variant="outline"
            size="sm"
            disabled={warehouses.length === 0}
            onClick={() => setOpenLoc(true)}
          >
            <MapPin className="size-4" />
            Add Storage Location
          </Button>
        )}
        {canManage && (
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={batches.length === 0}
              onClick={() => setOpenWaste(true)}
            >
              <AlertTriangle className="size-4" />
              Log Spoilage / Wastage
            </Button>
            <Button
              size="sm"
              disabled={batches.length === 0}
              onClick={() => setOpenInsp(true)}
            >
              <Plus className="size-4" />
              New Quality Inspection
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckSquare className="size-4 text-primary" />
            Quality Inspections
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Inspection</th>
                  <th className="px-4 py-3">Batch & Crop</th>
                  <th className="px-4 py-3">Inspector</th>
                  <th className="px-4 py-3">Moisture / Defect</th>
                  <th className="px-4 py-3">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {inspections.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-muted-foreground"
                    >
                      No quality inspections logged yet.
                    </td>
                  </tr>
                ) : (
                  inspections.map((i) => (
                    <tr key={i.id}>
                      <td className="px-4 py-3 font-medium">
                        {i.inspectionCode}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs text-primary">
                          {i.batchCode}
                        </span>{" "}
                        · {i.cropName}
                      </td>
                      <td className="px-4 py-3">{i.inspectorName}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {i.moisturePercent ?? "—"}% / {i.defectPercent ?? "—"}%
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            i.outcome === "passed"
                              ? "default"
                              : i.outcome === "quarantine" ||
                                  i.outcome === "rejected"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {formatHarvestLabel(i.outcome)}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Spoilage & Wastage Records
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {wastage.length === 0 ? (
              <p className="text-muted-foreground">No wastage records logged.</p>
            ) : (
              wastage.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between border-b pb-2 last:border-0"
                >
                  <div>
                    <div className="font-medium">
                      {w.wastageCode} · {w.batchCode}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatHarvestLabel(w.cause)} ·{" "}
                      {w.warehouseName ?? "Field / Pre-storage"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-destructive">
                      -{w.quantityKg} kg
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Est. ${w.estimatedLossValue.toFixed(2)}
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
              Warehouse Storage Locations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {locations.length === 0 ? (
              <p className="text-muted-foreground">
                No storage zones/bins registered yet.
              </p>
            ) : (
              locations.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between border-b pb-2 last:border-0"
                >
                  <div>
                    <div className="font-medium">
                      {l.code} — {l.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {l.warehouseName} · {formatHarvestLabel(l.locationType)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">
                      {l.currentOccupancyKg.toLocaleString()} /{" "}
                      {l.capacityKg.toLocaleString()} kg
                    </div>
                    <Badge variant="outline">{formatHarvestLabel(l.status)}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={openInsp} onOpenChange={setOpenInsp}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Quality Inspection</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateInspection} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Code *</Label>
                <Input
                  required
                  placeholder="QI-2026-01"
                  value={inspForm.inspectionCode}
                  onChange={(e) =>
                    setInspForm({ ...inspForm, inspectionCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Harvest Batch *</Label>
                <select
                  value={inspForm.harvestBatchId}
                  onChange={(e) =>
                    setInspForm({ ...inspForm, harvestBatchId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchCode} ({b.cropName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Inspector Name *</Label>
                <Input
                  required
                  placeholder="Dr. Liam Chen"
                  value={inspForm.inspectorName}
                  onChange={(e) =>
                    setInspForm({ ...inspForm, inspectorName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Outcome</Label>
                <select
                  value={inspForm.outcome}
                  onChange={(e) =>
                    setInspForm({ ...inspForm, outcome: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {QUALITY_INSPECTION_OUTCOMES.map((o) => (
                    <option key={o} value={o}>
                      {formatHarvestLabel(o)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Moisture (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={inspForm.moisturePercent}
                  onChange={(e) =>
                    setInspForm({
                      ...inspForm,
                      moisturePercent: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Defect (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={inspForm.defectPercent}
                  onChange={(e) =>
                    setInspForm({ ...inspForm, defectPercent: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenInsp(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Save Inspection
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openWaste} onOpenChange={setOpenWaste}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Post-Harvest Spoilage / Wastage</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateWastage} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Wastage Code *</Label>
                <Input
                  required
                  placeholder="WST-2026-01"
                  value={wasteForm.wastageCode}
                  onChange={(e) =>
                    setWasteForm({ ...wasteForm, wastageCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Harvest Batch *</Label>
                <select
                  value={wasteForm.harvestBatchId}
                  onChange={(e) =>
                    setWasteForm({
                      ...wasteForm,
                      harvestBatchId: e.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchCode} ({b.currentQuantityKg} kg)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Cause</Label>
                <select
                  value={wasteForm.cause}
                  onChange={(e) =>
                    setWasteForm({ ...wasteForm, cause: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {WASTAGE_CAUSES.map((c) => (
                    <option key={c} value={c}>
                      {formatHarvestLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Quantity Lost (kg) *</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={wasteForm.quantityKg}
                  onChange={(e) =>
                    setWasteForm({ ...wasteForm, quantityKg: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenWaste(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Record Wastage
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openLoc} onOpenChange={setOpenLoc}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Warehouse Storage Location</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateLocation} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label>Warehouse *</Label>
                <select
                  value={locForm.warehouseId}
                  onChange={(e) =>
                    setLocForm({ ...locForm, warehouseId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Location Code *</Label>
                <Input
                  required
                  placeholder="BIN-A1"
                  value={locForm.code}
                  onChange={(e) =>
                    setLocForm({ ...locForm, code: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Name *</Label>
                <Input
                  required
                  placeholder="Cold Room Zone A1"
                  value={locForm.name}
                  onChange={(e) =>
                    setLocForm({ ...locForm, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Type</Label>
                <select
                  value={locForm.locationType}
                  onChange={(e) =>
                    setLocForm({ ...locForm, locationType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {STORAGE_LOCATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatHarvestLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Capacity (kg)</Label>
                <Input
                  type="number"
                  min="0"
                  value={locForm.capacityKg}
                  onChange={(e) =>
                    setLocForm({ ...locForm, capacityKg: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenLoc(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Create Location
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
