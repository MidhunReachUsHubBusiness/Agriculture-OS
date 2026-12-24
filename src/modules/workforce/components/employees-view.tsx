"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
  EMPLOYEE_CATEGORIES,
  EMPLOYEE_DEPARTMENTS,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  formatWorkforceLabel,
  WAGE_PAY_BASES,
} from "../constants/workforce.constants";
import type { EmployeeDTO } from "../services/workforce.service";

interface FarmOption {
  id: string;
  name: string;
}

export function EmployeesView({
  initialEmployees,
  farms,
  canManage,
}: {
  initialEmployees: EmployeeDTO[];
  farms: FarmOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [employees, setEmployees] = useState(initialEmployees);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [openModal, setOpenModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [todayDefault] = useState(() => new Date().toISOString().slice(0, 10));
  const [form, setForm] = useState({
    employeeCode: "",
    fullName: "",
    email: "",
    phone: "",
    category: "daily_wage",
    department: "field_operations",
    designation: "",
    assignedFarmId: "",
    employmentType: "seasonal",
    hireDate: todayDefault,
    payBasis: "daily",
    baseRate: "120",
    overtimeHourlyRate: "22",
    standardHoursPerDay: "8",
    status: "active",
    notes: "",
  });

  const filtered = employees.filter((e) => {
    if (deptFilter !== "all" && e.department !== deptFilter) return false;
    if (statusFilter !== "all" && e.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        (e.designation ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: res } = await apiFetch<EmployeeDTO>(
        "/api/workforce/employees",
        {
        method: "POST",
        body: JSON.stringify({
          employeeCode: form.employeeCode,
          fullName: form.fullName,
          email: form.email || null,
          phone: form.phone || null,
          category: form.category,
          department: form.department,
          designation: form.designation || null,
          assignedFarmId: form.assignedFarmId || null,
          employmentType: form.employmentType,
          hireDate: form.hireDate,
          wageConfig: {
            payBasis: form.payBasis,
            baseRate: Number(form.baseRate),
            overtimeHourlyRate: Number(form.overtimeHourlyRate),
            currency: "USD",
            standardHoursPerDay: Number(form.standardHoursPerDay),
          },
          status: form.status,
          notes: form.notes || null,
        }),
      });
      setEmployees((prev) => [res, ...prev]);
      setOpenModal(false);
      setForm({
        ...form,
        employeeCode: "",
        fullName: "",
        email: "",
        phone: "",
        designation: "",
        notes: "",
      });
      toast.success(`Registered ${res.fullName}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register employee");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(emp: EmployeeDTO) {
    try {
      await apiFetch(`/api/workforce/employees/${emp.id}`, {
        method: "DELETE",
      });
      setEmployees((prev) => prev.filter((item) => item.id !== emp.id));
      toast.success(`Removed ${emp.fullName}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, role..."
              className="pl-8"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            <option value="all">All Departments</option>
            {EMPLOYEE_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {formatWorkforceLabel(d)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            <option value="all">All Statuses</option>
            {EMPLOYEE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatWorkforceLabel(s)}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <Button size="sm" onClick={() => setOpenModal(true)}>
            <Plus className="size-4" />
            Register Employee
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No employees found"
          description="Register permanent staff, seasonal workers, operators, or daily wage labour to track attendance and wages."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Category & Dept</th>
                    <th className="px-4 py-3">Assigned Farm</th>
                    <th className="px-4 py-3">Wage Rate</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((emp) => (
                    <tr key={emp.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{emp.fullName}</div>
                        <div className="text-xs text-muted-foreground">
                          {emp.employeeCode}
                          {emp.designation ? ` · ${emp.designation}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{formatWorkforceLabel(emp.category)}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatWorkforceLabel(emp.department)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {emp.assignedFarmName ?? "Org-wide"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          ${emp.wageConfig.baseRate.toFixed(2)} /{" "}
                          {emp.wageConfig.payBasis}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          OT: ${emp.wageConfig.overtimeHourlyRate.toFixed(2)}/hr
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            emp.status === "active"
                              ? "default"
                              : emp.status === "on_leave"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {formatWorkforceLabel(emp.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Link
                            href={`/workforce/employees/${emp.id}`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            <Eye className="size-3.5" />
                            Profile
                          </Link>
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(emp)}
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

      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Register Employee</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="emp-code">Employee Code *</Label>
                <Input
                  id="emp-code"
                  required
                  placeholder="EMP-010"
                  value={form.employeeCode}
                  onChange={(e) =>
                    setForm({ ...form, employeeCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-name">Full Name *</Label>
                <Input
                  id="emp-name"
                  required
                  placeholder="Mateo Silva"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-email">Email</Label>
                <Input
                  id="emp-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-phone">Phone</Label>
                <Input
                  id="emp-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-cat">Category</Label>
                <select
                  id="emp-cat"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EMPLOYEE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {formatWorkforceLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-dept">Department</Label>
                <select
                  id="emp-dept"
                  value={form.department}
                  onChange={(e) =>
                    setForm({ ...form, department: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EMPLOYEE_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {formatWorkforceLabel(d)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-desig">Designation</Label>
                <Input
                  id="emp-desig"
                  placeholder="Tractor Operator / Field Hand"
                  value={form.designation}
                  onChange={(e) =>
                    setForm({ ...form, designation: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-farm">Assigned Farm</Label>
                <select
                  id="emp-farm"
                  value={form.assignedFarmId}
                  onChange={(e) =>
                    setForm({ ...form, assignedFarmId: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Org-wide / Unassigned</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-type">Employment Type</Label>
                <select
                  id="emp-type"
                  value={form.employmentType}
                  onChange={(e) =>
                    setForm({ ...form, employmentType: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EMPLOYMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatWorkforceLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-hire">Hire Date *</Label>
                <Input
                  id="emp-hire"
                  type="date"
                  required
                  value={form.hireDate}
                  onChange={(e) =>
                    setForm({ ...form, hireDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-basis">Pay Basis</Label>
                <select
                  id="emp-basis"
                  value={form.payBasis}
                  onChange={(e) =>
                    setForm({ ...form, payBasis: e.target.value })
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {WAGE_PAY_BASES.map((b) => (
                    <option key={b} value={b}>
                      {formatWorkforceLabel(b)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-rate">Base Rate (USD) *</Label>
                <Input
                  id="emp-rate"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.baseRate}
                  onChange={(e) =>
                    setForm({ ...form, baseRate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-ot">Overtime Rate / Hr</Label>
                <Input
                  id="emp-ot"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.overtimeHourlyRate}
                  onChange={(e) =>
                    setForm({ ...form, overtimeHourlyRate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-std-hrs">Standard Hours / Day</Label>
                <Input
                  id="emp-std-hrs"
                  type="number"
                  min="1"
                  max="24"
                  value={form.standardHoursPerDay}
                  onChange={(e) =>
                    setForm({ ...form, standardHoursPerDay: e.target.value })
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
                {submitting ? "Saving..." : "Register Employee"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
