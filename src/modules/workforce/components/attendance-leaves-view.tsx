"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Edit3, Plus, X } from "lucide-react";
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
  ATTENDANCE_STATUSES,
  formatWorkforceLabel,
  LEAVE_TYPES,
} from "../constants/workforce.constants";
import type {
  AttendanceDTO,
  EmployeeDTO,
  LeaveDTO,
} from "../services/workforce.service";

export function AttendanceLeavesView({
  initialAttendance,
  initialLeaves,
  employees,
  farms,
  cycles,
  canManage,
}: {
  initialAttendance: AttendanceDTO[];
  initialLeaves: LeaveDTO[];
  employees: EmployeeDTO[];
  farms: { id: string; name: string }[];
  cycles: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [attendance, setAttendance] = useState(initialAttendance);
  const [leaves, setLeaves] = useState(initialLeaves);
  const [openCheckIn, setOpenCheckIn] = useState(false);
  const [openLeave, setOpenLeave] = useState(false);
  const [correctTarget, setCorrectTarget] = useState<AttendanceDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [attForm, setAttForm] = useState({
    employeeId: employees[0]?.id ?? "",
    attendanceDate: todayStr,
    status: "present",
    farmId: "",
    cultivationCycleId: "",
    regularHours: "8",
    overtimeHours: "0",
    notes: "",
  });

  const [corrForm, setCorrForm] = useState({
    status: "present",
    regularHours: "8",
    overtimeHours: "0",
    correctionReason: "",
  });

  const [leaveForm, setLeaveForm] = useState({
    employeeId: employees[0]?.id ?? "",
    leaveType: "annual",
    startDate: todayStr,
    endDate: todayStr,
    isPaid: true,
    reason: "",
  });

  async function handleLogAttendance(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const checkInIso = `${attForm.attendanceDate}T07:30:00.000Z`;
      const { data: created } = await apiFetch<AttendanceDTO>(
        "/api/workforce/attendance",
        {
          method: "POST",
          body: JSON.stringify({
            employeeId: attForm.employeeId,
            attendanceDate: attForm.attendanceDate,
            status: attForm.status,
            farmId: attForm.farmId || null,
            cultivationCycleId: attForm.cultivationCycleId || null,
            checkInAt: checkInIso,
            regularHours: Number(attForm.regularHours),
            overtimeHours: Number(attForm.overtimeHours),
            notes: attForm.notes || null,
          }),
        }
      );
      setAttendance((prev) => [created, ...prev]);
      setOpenCheckIn(false);
      toast.success(`Logged attendance for ${created.employeeName}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to log attendance");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckOut(row: AttendanceDTO) {
    try {
      const { data: updated } = await apiFetch<AttendanceDTO>(
        `/api/workforce/attendance/${row.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "check_out",
            checkOutAt: new Date().toISOString(),
          }),
        }
      );
      setAttendance((prev) =>
        prev.map((item) => (item.id === row.id ? updated : item))
      );
      toast.success(`Checked out ${row.employeeName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Check-out failed");
    }
  }

  async function handleSubmitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!correctTarget) return;
    setSubmitting(true);
    try {
      const { data: updated } = await apiFetch<AttendanceDTO>(
        `/api/workforce/attendance/${correctTarget.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "correct",
            status: corrForm.status,
            regularHours: Number(corrForm.regularHours),
            overtimeHours: Number(corrForm.overtimeHours),
            correctionReason: corrForm.correctionReason,
          }),
        }
      );
      setAttendance((prev) =>
        prev.map((item) => (item.id === correctTarget.id ? updated : item))
      );
      setCorrectTarget(null);
      toast.success("Attendance correction saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Correction failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateLeave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: created } = await apiFetch<LeaveDTO>(
        "/api/workforce/leaves",
        {
          method: "POST",
          body: JSON.stringify(leaveForm),
        }
      );
      setLeaves((prev) => [created, ...prev]);
      setOpenLeave(false);
      setLeaveForm({ ...leaveForm, reason: "" });
      toast.success("Leave request recorded");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create leave");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReviewLeave(
    leave: LeaveDTO,
    decision: "approved" | "rejected"
  ) {
    try {
      const { data: updated } = await apiFetch<LeaveDTO>(
        `/api/workforce/leaves/${leave.id}/review`,
        {
          method: "POST",
          body: JSON.stringify({
            decision,
            rejectionReason:
              decision === "rejected" ? "Operational peak schedule conflict" : null,
          }),
        }
      );
      setLeaves((prev) =>
        prev.map((item) => (item.id === leave.id ? updated : item))
      );
      toast.success(`Leave ${decision}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Review failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canManage && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpenLeave(true)}
            >
              <Plus className="size-4" />
              Request Leave
            </Button>
            <Button size="sm" onClick={() => setOpenCheckIn(true)}>
              <Clock className="size-4" />
              Log Daily Attendance
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daily Attendance, Working Hours & Overtime
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Farm / Cycle</th>
                  <th className="px-4 py-3">Hours (Reg / OT)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {attendance.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      No attendance logs yet.
                    </td>
                  </tr>
                ) : (
                  attendance.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium">{row.dateKey}</td>
                      <td className="px-4 py-3">
                        <div>{row.employeeName}</div>
                        <div className="text-xs text-muted-foreground">
                          {row.employeeCode}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        <div>{row.farmName ?? "—"}</div>
                        {row.cycleName && (
                          <div className="text-xs">{row.cycleName}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium">
                          {row.totalHours}h
                        </span>{" "}
                        <span className="text-xs text-muted-foreground">
                          ({row.regularHours}h reg / {row.overtimeHours}h OT)
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={
                              row.status === "present"
                                ? "default"
                                : row.status === "absent"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {formatWorkforceLabel(row.status)}
                          </Badge>
                          {row.correctionCount > 0 && (
                            <Badge variant="outline">
                              Corrected ({row.correctionCount})
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && (
                          <div className="flex justify-end gap-1.5">
                            {!row.checkOutAt && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleCheckOut(row)}
                              >
                                Check Out
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setCorrectTarget(row);
                                setCorrForm({
                                  status: row.status,
                                  regularHours: String(row.regularHours),
                                  overtimeHours: String(row.overtimeHours),
                                  correctionReason: "",
                                });
                              }}
                            >
                              <Edit3 className="size-3.5" />
                            </Button>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Leave Records & Approvals</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leaves.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      No leave requests recorded.
                    </td>
                  </tr>
                ) : (
                  leaves.map((l) => (
                    <tr key={l.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium">
                        {l.employeeName}
                      </td>
                      <td className="px-4 py-3">
                        {formatWorkforceLabel(l.leaveType)} (
                        {l.isPaid ? "Paid" : "Unpaid"})
                      </td>
                      <td className="px-4 py-3">
                        {new Date(l.startDate).toLocaleDateString()} →{" "}
                        {new Date(l.endDate).toLocaleDateString()} ({l.totalDays}
                        d)
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {l.reason}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            l.status === "approved"
                              ? "default"
                              : l.status === "rejected"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {formatWorkforceLabel(l.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && l.status === "pending" && (
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleReviewLeave(l, "approved")}
                            >
                              <Check className="size-3.5 text-emerald-600" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleReviewLeave(l, "rejected")}
                            >
                              <X className="size-3.5 text-destructive" />
                            </Button>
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

      <Dialog open={openCheckIn} onOpenChange={setOpenCheckIn}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Daily Attendance</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleLogAttendance} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="att-emp">Employee *</Label>
              <select
                id="att-emp"
                value={attForm.employeeId}
                onChange={(e) =>
                  setAttForm({ ...attForm, employeeId: e.target.value })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="att-date">Date *</Label>
                <Input
                  id="att-date"
                  type="date"
                  required
                  value={attForm.attendanceDate}
                  onChange={(e) =>
                    setAttForm({ ...attForm, attendanceDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="att-status">Status</Label>
                <select
                  id="att-status"
                  value={attForm.status}
                  onChange={(e) =>
                    setAttForm({ ...attForm, status: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {ATTENDANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatWorkforceLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="att-farm">Farm</Label>
                <select
                  id="att-farm"
                  value={attForm.farmId}
                  onChange={(e) =>
                    setAttForm({ ...attForm, farmId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Employee Default Farm</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="att-cycle">Cultivation Cycle</Label>
                <select
                  id="att-cycle"
                  value={attForm.cultivationCycleId}
                  onChange={(e) =>
                    setAttForm({
                      ...attForm,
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
                <Label htmlFor="att-reg">Regular Hours</Label>
                <Input
                  id="att-reg"
                  type="number"
                  step="0.5"
                  value={attForm.regularHours}
                  onChange={(e) =>
                    setAttForm({ ...attForm, regularHours: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="att-ot">Overtime Hours</Label>
                <Input
                  id="att-ot"
                  type="number"
                  step="0.5"
                  value={attForm.overtimeHours}
                  onChange={(e) =>
                    setAttForm({ ...attForm, overtimeHours: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenCheckIn(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Attendance"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(correctTarget)}
        onOpenChange={(open) => {
          if (!open) setCorrectTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Correct Attendance — {correctTarget?.employeeName}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitCorrection} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={corrForm.status}
                  onChange={(e) =>
                    setCorrForm({ ...corrForm, status: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {ATTENDANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatWorkforceLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Regular Hrs</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={corrForm.regularHours}
                  onChange={(e) =>
                    setCorrForm({ ...corrForm, regularHours: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Overtime Hrs</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={corrForm.overtimeHours}
                  onChange={(e) =>
                    setCorrForm({ ...corrForm, overtimeHours: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Correction Reason *</Label>
              <Input
                required
                placeholder="Forgot afternoon check-out scan"
                value={corrForm.correctionReason}
                onChange={(e) =>
                  setCorrForm({ ...corrForm, correctionReason: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCorrectTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Save Correction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openLeave} onOpenChange={setOpenLeave}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Leave Request</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateLeave} className="space-y-3">
            <div className="space-y-1">
              <Label>Employee *</Label>
              <select
                value={leaveForm.employeeId}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, employeeId: e.target.value })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Leave Type</Label>
                <select
                  value={leaveForm.leaveType}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, leaveType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatWorkforceLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  required
                  value={leaveForm.startDate}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, startDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>End Date</Label>
                <Input
                  type="date"
                  required
                  value={leaveForm.endDate}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, endDate: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Reason *</Label>
              <Input
                required
                value={leaveForm.reason}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, reason: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenLeave(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Submit Leave
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
