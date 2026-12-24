"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/utils/api-client";
import {
  EMPLOYEE_DOCUMENT_TYPES,
  EMPLOYEE_STATUSES,
  formatWorkforceLabel,
  WAGE_PAY_BASES,
} from "../constants/workforce.constants";
import type { EmployeeDTO } from "../services/workforce.service";

export function EmployeeDetailView({
  initialEmployee,
  farms,
  canManage,
}: {
  initialEmployee: EmployeeDTO;
  farms: { id: string; name: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [emp, setEmp] = useState(initialEmployee);
  const [saving, setSaving] = useState(false);

  const [status, setStatus] = useState<string>(emp.status);
  const [assignedFarmId, setAssignedFarmId] = useState(emp.assignedFarmId ?? "");
  const [payBasis, setPayBasis] = useState<string>(emp.wageConfig.payBasis);
  const [baseRate, setBaseRate] = useState(String(emp.wageConfig.baseRate));
  const [overtimeRate, setOvertimeRate] = useState(
    String(emp.wageConfig.overtimeHourlyRate)
  );

  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState("contract");
  const [docUrl, setDocUrl] = useState("");
  const [addingDoc, setAddingDoc] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const { data: updated } = await apiFetch<EmployeeDTO>(
        `/api/workforce/employees/${emp.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            employeeCode: emp.employeeCode,
            fullName: emp.fullName,
            email: emp.email,
            phone: emp.phone,
            category: emp.category,
            department: emp.department,
            designation: emp.designation,
            assignedFarmId: assignedFarmId || null,
            employmentType: emp.employmentType,
            hireDate: emp.hireDate,
            wageConfig: {
              payBasis,
              baseRate: Number(baseRate),
              overtimeHourlyRate: Number(overtimeRate),
              currency: emp.wageConfig.currency,
              standardHoursPerDay: emp.wageConfig.standardHoursPerDay,
            },
            emergencyContact: emp.emergencyContact,
            status,
            notes: emp.notes,
          }),
        }
      );
      setEmp(updated);
      toast.success("Employee profile and wage configuration updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddDocument(e: React.FormEvent) {
    e.preventDefault();
    setAddingDoc(true);
    try {
      const { data: updated } = await apiFetch<EmployeeDTO>(
        `/api/workforce/employees/${emp.id}/documents`,
        {
          method: "POST",
          body: JSON.stringify({
            title: docTitle,
            docType,
            fileUrl: docUrl,
          }),
        }
      );
      setEmp(updated);
      setDocTitle("");
      setDocUrl("");
      toast.success("Document attached to employee profile");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to attach document");
    } finally {
      setAddingDoc(false);
    }
  }

  async function handleRemoveDoc(documentId: string) {
    try {
      const { data: updated } = await apiFetch<EmployeeDTO>(
        `/api/workforce/employees/${emp.id}/documents?documentId=${documentId}`,
        { method: "DELETE" }
      );
      setEmp(updated);
      toast.success("Document removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove document");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>Employment & Wage Configuration</span>
            <Badge>{formatWorkforceLabel(emp.status)}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">Code:</span>{" "}
                <span className="font-medium">{emp.employeeCode}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Category:</span>{" "}
                <span className="font-medium">
                  {formatWorkforceLabel(emp.category)}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Department:</span>{" "}
                <span className="font-medium">
                  {formatWorkforceLabel(emp.department)}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Hire Date:</span>{" "}
                <span className="font-medium">
                  {new Date(emp.hireDate).toLocaleDateString()}
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="det-status">Status</Label>
                <select
                  id="det-status"
                  disabled={!canManage}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EMPLOYEE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatWorkforceLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="det-farm">Assigned Farm</Label>
                <select
                  id="det-farm"
                  disabled={!canManage}
                  value={assignedFarmId}
                  onChange={(e) => setAssignedFarmId(e.target.value)}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Org-wide</option>
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="det-basis">Pay Basis</Label>
                <select
                  id="det-basis"
                  disabled={!canManage}
                  value={payBasis}
                  onChange={(e) => setPayBasis(e.target.value)}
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
                <Label htmlFor="det-rate">Base Rate ($)</Label>
                <Input
                  id="det-rate"
                  type="number"
                  step="0.01"
                  disabled={!canManage}
                  value={baseRate}
                  onChange={(e) => setBaseRate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="det-ot">Overtime Rate ($/hr)</Label>
                <Input
                  id="det-ot"
                  type="number"
                  step="0.01"
                  disabled={!canManage}
                  value={overtimeRate}
                  onChange={(e) => setOvertimeRate(e.target.value)}
                />
              </div>
            </div>

            {canManage && (
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Employee Documents & Certifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {emp.documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No documents attached yet.
            </p>
          ) : (
            <div className="divide-y rounded-md border">
              {emp.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="size-4 text-primary" />
                    <div>
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium hover:underline"
                      >
                        {doc.title}
                      </a>
                      <div className="text-xs text-muted-foreground">
                        {formatWorkforceLabel(doc.docType)} ·{" "}
                        {new Date(doc.uploadedAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveDoc(doc.id)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {canManage && (
            <form
              onSubmit={handleAddDocument}
              className="space-y-3 border-t pt-4"
            >
              <div className="text-xs font-medium uppercase text-muted-foreground">
                Attach New Document
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  required
                  placeholder="Document Title (e.g. Tractor License)"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                />
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  {EMPLOYEE_DOCUMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatWorkforceLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                required
                type="url"
                placeholder="https://storage.example.com/license.pdf"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={addingDoc}>
                <Plus className="size-4" />
                {addingDoc ? "Attaching..." : "Attach Document"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
