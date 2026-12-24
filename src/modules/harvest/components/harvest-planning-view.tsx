"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Plus, Tag } from "lucide-react";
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
import {
  formatHarvestLabel,
  HARVEST_PLAN_STATUSES,
} from "../constants/harvest.constants";
import type {
  HarvestPlanDTO,
  ProductGradeDTO,
} from "../services/harvest.service";

export function HarvestPlanningView({
  initialPlans,
  initialGrades,
  cycles,
  warehouses,
  canManage,
}: {
  initialPlans: HarvestPlanDTO[];
  initialGrades: ProductGradeDTO[];
  cycles: { id: string; name: string }[];
  warehouses: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [plans, setPlans] = useState(initialPlans);
  const [grades, setGrades] = useState(initialGrades);
  const [openPlan, setOpenPlan] = useState(false);
  const [openGrade, setOpenGrade] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [planForm, setPlanForm] = useState({
    planCode: "",
    title: "",
    cultivationCycleId: cycles[0]?.id ?? "",
    scheduledStartDate: todayStr,
    scheduledEndDate: todayStr,
    expectedYieldKg: "5000",
    estimatedLabourCost: "800",
    estimatedCrewSize: "8",
    targetWarehouseId: warehouses[0]?.id ?? "",
    status: "scheduled",
    supervisorName: "",
  });

  const [gradeForm, setGradeForm] = useState({
    code: "",
    name: "",
    rankOrder: "1",
    maxMoisturePercent: "14",
    maxDefectPercent: "2",
    priceMultiplier: "1.0",
  });

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<HarvestPlanDTO>(
        "/api/harvest/plans",
        {
          method: "POST",
          body: JSON.stringify({
            ...planForm,
            expectedYieldKg: Number(planForm.expectedYieldKg),
            estimatedLabourCost: Number(planForm.estimatedLabourCost),
            estimatedCrewSize: Number(planForm.estimatedCrewSize),
            targetWarehouseId: planForm.targetWarehouseId || null,
            supervisorName: planForm.supervisorName || null,
          }),
        }
      );
      setPlans((prev) => [created, ...prev]);
      setOpenPlan(false);
      setPlanForm({ ...planForm, planCode: "", title: "" });
      toast.success(`Scheduled harvest plan ${created.planCode}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create plan");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateGrade(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<ProductGradeDTO>(
        "/api/harvest/grades",
        {
          method: "POST",
          body: JSON.stringify({
            code: gradeForm.code,
            name: gradeForm.name,
            rankOrder: Number(gradeForm.rankOrder),
            maxMoisturePercent: gradeForm.maxMoisturePercent
              ? Number(gradeForm.maxMoisturePercent)
              : null,
            maxDefectPercent: gradeForm.maxDefectPercent
              ? Number(gradeForm.maxDefectPercent)
              : null,
            priceMultiplier: Number(gradeForm.priceMultiplier),
          }),
        }
      );
      setGrades((prev) => [...prev, created]);
      setOpenGrade(false);
      setGradeForm({ ...gradeForm, code: "", name: "" });
      toast.success(`Created grade ${created.name}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create grade");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-end gap-2">
        {canManage && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpenGrade(true)}
            >
              <Tag className="size-4" />
              Add Product Grade
            </Button>
            <Button
              size="sm"
              disabled={cycles.length === 0}
              onClick={() => setOpenPlan(true)}
            >
              <Plus className="size-4" />
              Schedule Harvest Plan
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="size-4 text-primary" />
            Harvest Plans & Schedules
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Plan & Title</th>
                  <th className="px-4 py-3">Farm / Plot / Cycle</th>
                  <th className="px-4 py-3">Schedule Window</th>
                  <th className="px-4 py-3">Expected Yield & Crew</th>
                  <th className="px-4 py-3">Target Warehouse</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {plans.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      No harvest plans scheduled yet.
                    </td>
                  </tr>
                ) : (
                  plans.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{p.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {p.planCode} · {p.cropName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div className="font-medium text-foreground">
                          {p.farmName}
                        </div>
                        <div>
                          {p.plotName} · {p.cycleName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {new Date(p.scheduledStartDate).toLocaleDateString()} →{" "}
                        {new Date(p.scheduledEndDate).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {p.expectedYieldKg.toLocaleString()} kg
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Crew: {p.estimatedCrewSize} · Est. Labour: $
                          {p.estimatedLabourCost.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {p.targetWarehouseName ?? "TBD"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            p.status === "completed" ? "default" : "secondary"
                          }
                        >
                          {formatHarvestLabel(p.status)}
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Product Quality Grades</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {grades.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No product grades defined yet.
            </p>
          ) : (
            grades.map((g) => (
              <div key={g.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{g.name}</span>
                  <Badge variant="outline">{g.code}</Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Max Moisture: {g.maxMoisturePercent ?? "—"}% · Max Defect:{" "}
                  {g.maxDefectPercent ?? "—"}%
                </div>
                <div className="mt-1 text-xs font-medium text-primary">
                  Price Multiplier: {g.priceMultiplier}x
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={openPlan} onOpenChange={setOpenPlan}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Schedule Harvest Plan</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreatePlan} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Plan Code *</Label>
                <Input
                  required
                  placeholder="HP-2026-01"
                  value={planForm.planCode}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, planCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Cultivation Cycle *</Label>
                <select
                  value={planForm.cultivationCycleId}
                  onChange={(e) =>
                    setPlanForm({
                      ...planForm,
                      cultivationCycleId: e.target.value,
                    })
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
              <div className="space-y-1 sm:col-span-2">
                <Label>Plan Title *</Label>
                <Input
                  required
                  placeholder="North Block Winter Wheat Main Harvest"
                  value={planForm.title}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, title: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Start Date *</Label>
                <Input
                  type="date"
                  required
                  value={planForm.scheduledStartDate}
                  onChange={(e) =>
                    setPlanForm({
                      ...planForm,
                      scheduledStartDate: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>End Date *</Label>
                <Input
                  type="date"
                  required
                  value={planForm.scheduledEndDate}
                  onChange={(e) =>
                    setPlanForm({
                      ...planForm,
                      scheduledEndDate: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Expected Yield (kg) *</Label>
                <Input
                  type="number"
                  min="0"
                  required
                  value={planForm.expectedYieldKg}
                  onChange={(e) =>
                    setPlanForm({
                      ...planForm,
                      expectedYieldKg: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Target Warehouse</Label>
                <select
                  value={planForm.targetWarehouseId}
                  onChange={(e) =>
                    setPlanForm({
                      ...planForm,
                      targetWarehouseId: e.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">TBD</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Estimated Labour Cost ($)</Label>
                <Input
                  type="number"
                  min="0"
                  value={planForm.estimatedLabourCost}
                  onChange={(e) =>
                    setPlanForm({
                      ...planForm,
                      estimatedLabourCost: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={planForm.status}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, status: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {HARVEST_PLAN_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatHarvestLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenPlan(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Schedule Plan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openGrade} onOpenChange={setOpenGrade}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Product Grade</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateGrade} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Code *</Label>
                <Input
                  required
                  placeholder="GRD-A"
                  value={gradeForm.code}
                  onChange={(e) =>
                    setGradeForm({ ...gradeForm, code: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Name *</Label>
                <Input
                  required
                  placeholder="Grade A — Export Premium"
                  value={gradeForm.name}
                  onChange={(e) =>
                    setGradeForm({ ...gradeForm, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Max Moisture (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={gradeForm.maxMoisturePercent}
                  onChange={(e) =>
                    setGradeForm({
                      ...gradeForm,
                      maxMoisturePercent: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Max Defects (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={gradeForm.maxDefectPercent}
                  onChange={(e) =>
                    setGradeForm({
                      ...gradeForm,
                      maxDefectPercent: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Price Multiplier</Label>
                <Input
                  type="number"
                  step="0.05"
                  value={gradeForm.priceMultiplier}
                  onChange={(e) =>
                    setGradeForm({
                      ...gradeForm,
                      priceMultiplier: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenGrade(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Create Grade
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
