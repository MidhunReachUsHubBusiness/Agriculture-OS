"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Wheat } from "lucide-react";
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
  formatHarvestLabel,
  HARVEST_QUALITY_RATINGS,
  PACKAGING_TYPES,
} from "../constants/harvest.constants";
import type {
  HarvestPlanDTO,
  HarvestRecordDTO,
  ProductGradeDTO,
} from "../services/harvest.service";

export function HarvestRecordsView({
  initialRecords,
  plans,
  cycles,
  grades,
  canManage,
}: {
  initialRecords: HarvestRecordDTO[];
  plans: HarvestPlanDTO[];
  cycles: { id: string; name: string }[];
  grades: ProductGradeDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [records, setRecords] = useState(initialRecords);
  const [openModal, setOpenModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [form, setForm] = useState({
    recordCode: "",
    harvestPlanId: "",
    cultivationCycleId: cycles[0]?.id ?? "",
    harvestDate: todayStr,
    expectedYieldKg: "5000",
    actualYieldKg: "4850",
    lossQuantityKg: "120",
    qualityRating: "good",
    gradeId: grades[0]?.id ?? "",
    moisturePercent: "12.5",
    labourCost: "650",
    batchCode: "",
    packagingType: "jute_sacks",
    packagedUnits: "94",
    unitWeightKg: "50",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<HarvestRecordDTO>(
        "/api/harvest/records",
        {
          method: "POST",
          body: JSON.stringify({
            recordCode: form.recordCode,
            harvestPlanId: form.harvestPlanId || null,
            cultivationCycleId: form.cultivationCycleId,
            harvestDate: form.harvestDate,
            expectedYieldKg: Number(form.expectedYieldKg),
            actualYieldKg: Number(form.actualYieldKg),
            lossQuantityKg: Number(form.lossQuantityKg),
            qualityRating: form.qualityRating,
            gradeId: form.gradeId || null,
            moisturePercent: form.moisturePercent
              ? Number(form.moisturePercent)
              : null,
            labourCost: Number(form.labourCost),
            batchCode: form.batchCode || null,
            packagingType: form.packagingType,
            packagedUnits: Number(form.packagedUnits),
            unitWeightKg: form.unitWeightKg ? Number(form.unitWeightKg) : null,
          }),
        }
      );
      setRecords((prev) => [created, ...prev]);
      setOpenModal(false);
      setForm({ ...form, recordCode: "", batchCode: "" });
      toast.success(
        `Harvest recorded — generated batch ${created.batchCode ?? ""}`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save harvest");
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
            disabled={cycles.length === 0}
            onClick={() => setOpenModal(true)}
          >
            <Plus className="size-4" />
            Log Harvest & Generate Batch
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Record & Date</th>
                  <th className="px-4 py-3">Traceability (Farm / Plot / Cycle)</th>
                  <th className="px-4 py-3">Yield (Actual / Loss / Net)</th>
                  <th className="px-4 py-3">Quality & Grade</th>
                  <th className="px-4 py-3">Labour Cost</th>
                  <th className="px-4 py-3">Generated Batch</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      <Wheat className="mx-auto mb-2 size-6 opacity-40" />
                      No harvest records logged yet.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{r.recordCode}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(r.harvestDate).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div className="font-medium text-foreground">
                          {r.cropName} — {r.farmName}
                        </div>
                        <div>
                          {r.plotName} · {r.cycleName}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">
                          {r.netYieldKg.toLocaleString()} kg net
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {r.actualYieldKg.toLocaleString()} actual /{" "}
                          {r.lossQuantityKg.toLocaleString()} loss
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">
                          {formatHarvestLabel(r.qualityRating)}
                        </Badge>
                        {r.gradeName && (
                          <div className="mt-1 text-xs text-muted-foreground">
                            {r.gradeName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        ${r.labourCost.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-primary">
                        {r.batchCode ?? "—"}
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
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Log Harvest Record & Generate Batch</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Record Code *</Label>
                <Input
                  required
                  placeholder="HRV-2026-01"
                  value={form.recordCode}
                  onChange={(e) =>
                    setForm({ ...form, recordCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Cultivation Cycle *</Label>
                <select
                  value={form.cultivationCycleId}
                  onChange={(e) =>
                    setForm({ ...form, cultivationCycleId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Linked Harvest Plan</Label>
                <select
                  value={form.harvestPlanId}
                  onChange={(e) =>
                    setForm({ ...form, harvestPlanId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Unscheduled / Direct</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.planCode} — {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Harvest Date *</Label>
                <Input
                  type="date"
                  required
                  value={form.harvestDate}
                  onChange={(e) =>
                    setForm({ ...form, harvestDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Expected Yield (kg)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.expectedYieldKg}
                  onChange={(e) =>
                    setForm({ ...form, expectedYieldKg: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Actual Harvested Yield (kg) *</Label>
                <Input
                  type="number"
                  min="0.1"
                  step="0.1"
                  required
                  value={form.actualYieldKg}
                  onChange={(e) =>
                    setForm({ ...form, actualYieldKg: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Field Harvest Loss (kg)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={form.lossQuantityKg}
                  onChange={(e) =>
                    setForm({ ...form, lossQuantityKg: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Harvest Labour Cost ($)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.labourCost}
                  onChange={(e) =>
                    setForm({ ...form, labourCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Quality Rating</Label>
                <select
                  value={form.qualityRating}
                  onChange={(e) =>
                    setForm({ ...form, qualityRating: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {HARVEST_QUALITY_RATINGS.map((q) => (
                    <option key={q} value={q}>
                      {formatHarvestLabel(q)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Product Grade</Label>
                <select
                  value={form.gradeId}
                  onChange={(e) =>
                    setForm({ ...form, gradeId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Ungraded</option>
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Packaging Type</Label>
                <select
                  value={form.packagingType}
                  onChange={(e) =>
                    setForm({ ...form, packagingType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {PACKAGING_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {formatHarvestLabel(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Custom Batch Code (optional)</Label>
                <Input
                  placeholder="Auto-generated if blank"
                  value={form.batchCode}
                  onChange={(e) =>
                    setForm({ ...form, batchCode: e.target.value })
                  }
                />
              </div>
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
                {submitting ? "Recording..." : "Save & Generate Batch"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
