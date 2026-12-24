"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, DollarSign, Plus } from "lucide-react";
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
import { formatWorkforceLabel } from "../constants/workforce.constants";
import type {
  EmployeeDTO,
  WageRecordDTO,
  WorkforceDashboardStats,
} from "../services/workforce.service";

export function LabourWagesView({
  initialWages,
  stats,
  employees,
  farms,
  plots,
  cycles,
  canManage,
}: {
  initialWages: WageRecordDTO[];
  stats: WorkforceDashboardStats;
  employees: EmployeeDTO[];
  farms: { id: string; name: string }[];
  plots: { id: string; name: string; farmId: string }[];
  cycles: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [wages, setWages] = useState(initialWages);
  const [openModal, setOpenModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const [form, setForm] = useState({
    wageCode: "",
    employeeId: employees[0]?.id ?? "",
    periodStart: todayStr,
    periodEnd: todayStr,
    farmId: "",
    plotId: "",
    cultivationCycleId: "",
    daysWorked: "1",
    regularHours: "8",
    overtimeHours: "0",
    bonusAmount: "0",
    deductionAmount: "0",
    workCompletedSummary: "",
  });

  const filteredPlots = form.farmId
    ? plots.filter((p) => p.farmId === form.farmId)
    : plots;

  async function handleCreateWage(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<WageRecordDTO>(
        "/api/workforce/wages",
        {
        method: "POST",
        body: JSON.stringify({
          ...form,
          farmId: form.farmId || null,
          plotId: form.plotId || null,
          cultivationCycleId: form.cultivationCycleId || null,
          daysWorked: Number(form.daysWorked),
          regularHours: Number(form.regularHours),
          overtimeHours: Number(form.overtimeHours),
          bonusAmount: Number(form.bonusAmount),
          deductionAmount: Number(form.deductionAmount),
          workCompletedSummary: form.workCompletedSummary || null,
        }),
      });
      setWages((prev) => [created, ...prev]);
      setOpenModal(false);
      setForm({ ...form, wageCode: "", workCompletedSummary: "" });
      toast.success(`Calculated wage ${created.wageCode} ($${created.totalGrossPay})`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create wage record");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(
    row: WageRecordDTO,
    status: "approved" | "paid"
  ) {
    try {
      const { data: updated } = await apiFetch<WageRecordDTO>(
        `/api/workforce/wages/${row.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            paymentMethod: status === "paid" ? "bank_transfer" : null,
            paymentReference:
              status === "paid" ? `PAY-${row.wageCode}` : null,
          }),
        }
      );
      setWages((prev) =>
        prev.map((item) => (item.id === row.id ? updated : item))
      );
      toast.success(`Wage ${row.wageCode} marked ${status}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Labour Cost by Farm</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.labourByFarm.length === 0 ? (
              <p className="text-sm text-muted-foreground">No farm labour logged.</p>
            ) : (
              <div className="space-y-2 text-sm">
                {stats.labourByFarm.map((f) => (
                  <div
                    key={f.farmName}
                    className="flex items-center justify-between border-b pb-1.5 last:border-0"
                  >
                    <span>
                      {f.farmName}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({f.records} logs)
                      </span>
                    </span>
                    <span className="font-semibold">
                      ${f.totalCost.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Labour Cost by Cultivation Cycle
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.labourByCycle.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No cycle-linked labour logged.
              </p>
            ) : (
              <div className="space-y-2 text-sm">
                {stats.labourByCycle.map((c) => (
                  <div
                    key={c.cycleName}
                    className="flex items-center justify-between border-b pb-1.5 last:border-0"
                  >
                    <span>
                      {c.cycleName}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({c.hours}h)
                      </span>
                    </span>
                    <span className="font-semibold">
                      ${c.totalCost.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        {canManage && (
          <Button size="sm" onClick={() => setOpenModal(true)}>
            <Plus className="size-4" />
            Record Labour & Calculate Wage
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Wage Code & Worker</th>
                  <th className="px-4 py-3">Farm / Plot / Cycle</th>
                  <th className="px-4 py-3">Work & Hours</th>
                  <th className="px-4 py-3">Gross Pay</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {wages.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      No wage records yet.
                    </td>
                  </tr>
                ) : (
                  wages.map((w) => (
                    <tr key={w.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{w.wageCode}</div>
                        <div className="text-xs text-muted-foreground">
                          {w.employeeName} ({formatWorkforceLabel(w.payBasis)})
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div>{w.farmName ?? "Org-wide"}</div>
                        {w.plotName && <div>Plot: {w.plotName}</div>}
                        {w.cycleName && <div>Cycle: {w.cycleName}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div>{w.workCompletedSummary ?? "Field labour"}</div>
                        <div className="text-xs text-muted-foreground">
                          {w.daysWorked}d · {w.regularHours}h reg +{" "}
                          {w.overtimeHours}h OT
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        ${w.totalGrossPay.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            w.status === "paid"
                              ? "default"
                              : w.status === "approved"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {formatWorkforceLabel(w.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && (
                          <div className="flex justify-end gap-1">
                            {w.status === "draft" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleStatusChange(w, "approved")}
                              >
                                <CheckCircle2 className="size-3.5" />
                                Approve
                              </Button>
                            )}
                            {(w.status === "draft" || w.status === "approved") && (
                              <Button
                                size="sm"
                                onClick={() => handleStatusChange(w, "paid")}
                              >
                                <DollarSign className="size-3.5" />
                                Mark Paid
                              </Button>
                            )}
                          </div>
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

      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Record Labour Assignment & Wage Calculation</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateWage} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Wage Code *</Label>
                <Input
                  required
                  placeholder="WAG-2026-010"
                  value={form.wageCode}
                  onChange={(e) =>
                    setForm({ ...form, wageCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Employee *</Label>
                <select
                  value={form.employeeId}
                  onChange={(e) =>
                    setForm({ ...form, employeeId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} (${e.wageConfig.baseRate}/{e.wageConfig.payBasis})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Period Start *</Label>
                <Input
                  type="date"
                  required
                  value={form.periodStart}
                  onChange={(e) =>
                    setForm({ ...form, periodStart: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Period End *</Label>
                <Input
                  type="date"
                  required
                  value={form.periodEnd}
                  onChange={(e) =>
                    setForm({ ...form, periodEnd: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Farm Allocation</Label>
                <select
                  value={form.farmId}
                  onChange={(e) =>
                    setForm({ ...form, farmId: e.target.value, plotId: "" })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Employee Default</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Plot Allocation</Label>
                <select
                  value={form.plotId}
                  onChange={(e) => setForm({ ...form, plotId: e.target.value })}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">None</option>
                  {filteredPlots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Cultivation Cycle Allocation</Label>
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
              <div className="space-y-1">
                <Label>Days Worked</Label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={form.daysWorked}
                  onChange={(e) =>
                    setForm({ ...form, daysWorked: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Regular Hours</Label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={form.regularHours}
                  onChange={(e) =>
                    setForm({ ...form, regularHours: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Overtime Hours</Label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={form.overtimeHours}
                  onChange={(e) =>
                    setForm({ ...form, overtimeHours: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Bonus ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.bonusAmount}
                  onChange={(e) =>
                    setForm({ ...form, bonusAmount: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Work Completion Summary</Label>
              <Input
                placeholder="Completed weeding and drip line flush across North Block"
                value={form.workCompletedSummary}
                onChange={(e) =>
                  setForm({ ...form, workCompletedSummary: e.target.value })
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
                {submitting ? "Calculating..." : "Create Wage Record"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
