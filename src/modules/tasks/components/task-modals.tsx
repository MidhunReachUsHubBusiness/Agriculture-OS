"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/utils/api-client";
import { DISEASE_SEVERITIES } from "@/modules/cultivation/constants/cultivation.constants";
import type {
  FieldTaskDTO,
  TaskTeamMemberOption,
} from "../services/task.service";

export function AssignTaskModal({
  open,
  onOpenChange,
  task,
  teamMembers,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: FieldTaskDTO | null;
  teamMembers: TaskTeamMemberOption[];
  onSuccess: () => void;
}) {
  const [assigneeId, setAssigneeId] = useState(
    task?.assigneeMembershipId ?? "none"
  );
  const [supervisorId, setSupervisorId] = useState(
    task?.supervisorMembershipId ?? "none"
  );
  const [dueDate, setDueDate] = useState(
    task?.dueDate.slice(0, 10) ?? new Date().toISOString().slice(0, 10)
  );
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  if (!task) return null;

  async function handleSave() {
    if (!task) return;
    setSaving(true);
    try {
      await apiFetch(`/api/tasks/${task.id}/assign`, {
        method: "POST",
        body: JSON.stringify({
          assigneeMembershipId: assigneeId === "none" ? null : assigneeId,
          supervisorMembershipId: supervisorId === "none" ? null : supervisorId,
          dueDate,
          comment: comment.trim() || null,
        }),
      });
      toast.success(
        assigneeId === "none"
          ? "Task moved to unassigned queue"
          : "Task assignment updated"
      );
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update assignment"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={`${task.assigneeName ? "Reassign" : "Assign"} Task — ${task.code}`}
      description={task.title}
      size="md"
    >
      <div className="space-y-4">
        <FormFieldWrapper id="modal-assign-worker" label="Assigned Field Worker">
          <Select
            value={assigneeId}
            onValueChange={(v) => {
              if (v) setAssigneeId(v);
            }}
          >
            <SelectTrigger id="modal-assign-worker">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unassigned (Pending)</SelectItem>
              {teamMembers.map((m) => (
                <SelectItem key={m.membershipId} value={m.membershipId}>
                  {m.name} ({m.roleName})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="modal-assign-sup" label="Supervising Reviewer">
          <Select
            value={supervisorId}
            onValueChange={(v) => {
              if (v) setSupervisorId(v);
            }}
          >
            <SelectTrigger id="modal-assign-sup">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Any authorized supervisor</SelectItem>
              {teamMembers.map((m) => (
                <SelectItem key={m.membershipId} value={m.membershipId}>
                  {m.name} ({m.roleName})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="modal-assign-due" label="Deadline">
          <Input
            id="modal-assign-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="modal-assign-note" label="Assignment / Handover Note">
          <Textarea
            id="modal-assign-note"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Reason for reassignment or priority emphasis..."
          />
        </FormFieldWrapper>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Assignment"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}

export function SubmitCompletionModal({
  open,
  onOpenChange,
  task,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: FieldTaskDTO | null;
  onSuccess: () => void;
}) {
  const [summary, setSummary] = useState(task?.completionRecord.summary ?? "");
  const [workerNotes, setWorkerNotes] = useState(
    task?.completionRecord.workerNotes ?? ""
  );
  const [materialsUsed, setMaterialsUsed] = useState(
    task?.completionRecord.materialsUsed ?? ""
  );
  const [weatherNotes, setWeatherNotes] = useState(
    task?.completionRecord.weatherNotes ?? ""
  );
  const [problemsEncountered, setProblemsEncountered] = useState(
    task?.completionRecord.problemsEncountered ?? ""
  );
  const [actualHours, setActualHours] = useState(
    task?.actualDurationHours != null ? String(task.actualDurationHours) : ""
  );
  const [checklist, setChecklist] = useState(
    () => task?.checklistItems.map((i) => ({ ...i })) ?? []
  );

  // Category-specific activity details
  const initDetails = task?.completionRecord.activityDetails ?? {};
  const [waterVolumeLiters, setWaterVolumeLiters] = useState(
    initDetails.waterVolumeLiters != null
      ? String(initDetails.waterVolumeLiters)
      : ""
  );
  const [durationMinutes, setDurationMinutes] = useState(
    initDetails.durationMinutes != null ? String(initDetails.durationMinutes) : ""
  );
  const [irrigationMethod, setIrrigationMethod] = useState(
    initDetails.irrigationMethod ?? ""
  );
  const [productName, setProductName] = useState(initDetails.productName ?? "");
  const [dosage, setDosage] = useState(
    initDetails.dosage != null ? String(initDetails.dosage) : ""
  );
  const [dosageUnit, setDosageUnit] = useState(initDetails.dosageUnit ?? "");
  const [applicationMethod, setApplicationMethod] = useState(
    initDetails.applicationMethod ?? ""
  );
  const [seedQuantityKg, setSeedQuantityKg] = useState(
    initDetails.seedQuantityKg != null ? String(initDetails.seedQuantityKg) : ""
  );
  const [plantCount, setPlantCount] = useState(
    initDetails.plantCount != null ? String(initDetails.plantCount) : ""
  );
  const [averageHeightCm, setAverageHeightCm] = useState(
    initDetails.averageHeightCm != null ? String(initDetails.averageHeightCm) : ""
  );
  const [healthScore, setHealthScore] = useState(
    initDetails.healthScore != null ? String(initDetails.healthScore) : ""
  );
  const [severity, setSeverity] = useState<string>(
    initDetails.severity ?? "moderate"
  );
  const [affectedAreaPercent, setAffectedAreaPercent] = useState(
    initDetails.affectedAreaPercent != null
      ? String(initDetails.affectedAreaPercent)
      : ""
  );
  const [symptoms, setSymptoms] = useState(initDetails.symptoms ?? "");
  const [correctiveAction, setCorrectiveAction] = useState(
    initDetails.correctiveAction ?? ""
  );
  const [saving, setSaving] = useState(false);

  if (!task) return null;

  async function handleSubmit() {
    if (!task) return;
    if (!summary.trim() && !workerNotes.trim()) {
      toast.error("Provide a completion summary or worker notes");
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "completed",
          checklistItems: checklist,
          actualDurationHours: actualHours ? Number(actualHours) : null,
          completionRecord: {
            summary: summary.trim() || null,
            workerNotes: workerNotes.trim() || null,
            materialsUsed: materialsUsed.trim() || null,
            weatherNotes: weatherNotes.trim() || null,
            problemsEncountered: problemsEncountered.trim() || null,
            activityDetails: {
              waterVolumeLiters: waterVolumeLiters
                ? Number(waterVolumeLiters)
                : null,
              durationMinutes: durationMinutes ? Number(durationMinutes) : null,
              irrigationMethod: irrigationMethod.trim() || null,
              productName: productName.trim() || null,
              dosage: dosage ? Number(dosage) : null,
              dosageUnit: dosageUnit.trim() || null,
              applicationMethod: applicationMethod.trim() || null,
              seedQuantityKg: seedQuantityKg ? Number(seedQuantityKg) : null,
              plantCount: plantCount ? Number(plantCount) : null,
              averageHeightCm: averageHeightCm ? Number(averageHeightCm) : null,
              healthScore: healthScore ? Number(healthScore) : null,
              severity:
                task.category === "disease_observation" ? severity : null,
              affectedAreaPercent: affectedAreaPercent
                ? Number(affectedAreaPercent)
                : null,
              symptoms: symptoms.trim() || null,
              correctiveAction: correctiveAction.trim() || null,
            },
          },
        }),
      });
      toast.success(
        task.cultivationCycleId
          ? "Task submitted for verification and synced to cultivation activity log"
          : "Task submitted for supervisor verification"
      );
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit completion"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Submit Completed Work for Verification"
      description={`${task.code} · ${task.title}`}
      size="lg"
    >
      <div className="space-y-4">
        <FormFieldWrapper id="comp-summary" label="Completion Summary" required>
          <Input
            id="comp-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Summarize completed operation and plot condition..."
          />
        </FormFieldWrapper>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormFieldWrapper id="comp-hours" label="Actual Hours Worked">
            <Input
              id="comp-hours"
              type="number"
              step="0.5"
              min="0"
              value={actualHours}
              onChange={(e) => setActualHours(e.target.value)}
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="comp-weather" label="Weather / Field Conditions">
            <Input
              id="comp-weather"
              value={weatherNotes}
              onChange={(e) => setWeatherNotes(e.target.value)}
              placeholder="e.g., Clear sky, 22°C, low wind"
            />
          </FormFieldWrapper>
        </div>

        <FormFieldWrapper id="comp-materials" label="Materials / Equipment Used">
          <Input
            id="comp-materials"
            value={materialsUsed}
            onChange={(e) => setMaterialsUsed(e.target.value)}
            placeholder="e.g., Subsurface pump #2, 150 kg Urea"
          />
        </FormFieldWrapper>

        {task.category === "irrigation" && (
          <div className="grid gap-3 sm:grid-cols-3 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="comp-water-vol" label="Water Volume (L)">
              <Input
                id="comp-water-vol"
                type="number"
                value={waterVolumeLiters}
                onChange={(e) => setWaterVolumeLiters(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-water-dur" label="Duration (min)">
              <Input
                id="comp-water-dur"
                type="number"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-water-method" label="Method">
              <Input
                id="comp-water-method"
                value={irrigationMethod}
                onChange={(e) => setIrrigationMethod(e.target.value)}
                placeholder="Drip / Sprinkler"
              />
            </FormFieldWrapper>
          </div>
        )}

        {(task.category === "fertilization" || task.category === "pesticide") && (
          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="comp-prod" label="Product Name">
              <Input
                id="comp-prod"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-dose" label="Dosage">
              <Input
                id="comp-dose"
                type="number"
                step="0.01"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-dose-unit" label="Dosage Unit">
              <Input
                id="comp-dose-unit"
                value={dosageUnit}
                onChange={(e) => setDosageUnit(e.target.value)}
                placeholder="kg/ha or L/ha"
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-app-method" label="Application Method">
              <Input
                id="comp-app-method"
                value={applicationMethod}
                onChange={(e) => setApplicationMethod(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
        )}

        {task.category === "planting" && (
          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="comp-seed" label="Seed Used (kg)">
              <Input
                id="comp-seed"
                type="number"
                step="0.1"
                value={seedQuantityKg}
                onChange={(e) => setSeedQuantityKg(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-plants" label="Seedling / Plant Count">
              <Input
                id="comp-plants"
                type="number"
                value={plantCount}
                onChange={(e) => setPlantCount(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
        )}

        {(task.category === "growth_measurement" ||
          task.category === "scouting" ||
          task.category === "inspection") && (
          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="comp-height" label="Avg. Canopy Height (cm)">
              <Input
                id="comp-height"
                type="number"
                step="0.1"
                value={averageHeightCm}
                onChange={(e) => setAverageHeightCm(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-health" label="Health Score (1-10)">
              <Input
                id="comp-health"
                type="number"
                min={1}
                max={10}
                value={healthScore}
                onChange={(e) => setHealthScore(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
        )}

        {task.category === "disease_observation" && (
          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="comp-sev" label="Disease Severity">
              <Select
                value={severity}
                onValueChange={(v) => {
                  if (v) setSeverity(v);
                }}
              >
                <SelectTrigger id="comp-sev">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISEASE_SEVERITIES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-affected" label="Affected Area (%)">
              <Input
                id="comp-affected"
                type="number"
                min={0}
                max={100}
                value={affectedAreaPercent}
                onChange={(e) => setAffectedAreaPercent(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-symp" label="Symptoms">
              <Input
                id="comp-symp"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="comp-corr" label="Corrective Action">
              <Input
                id="comp-corr"
                value={correctiveAction}
                onChange={(e) => setCorrectiveAction(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
        )}

        {checklist.length > 0 && (
          <div className="space-y-1.5 rounded-lg border p-3 bg-muted/20">
            <p className="text-xs font-semibold">Checklist Verification</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {checklist.map((item, idx) => (
                <label
                  key={`${item.label}-${idx}`}
                  className="flex items-center gap-2 text-xs cursor-pointer"
                >
                  <Checkbox
                    checked={item.completed}
                    onCheckedChange={(checked) =>
                      setChecklist((prev) =>
                        prev.map((c, i) =>
                          i === idx ? { ...c, completed: Boolean(checked) } : c
                        )
                      )
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <FormFieldWrapper id="comp-notes" label="Detailed Field Notes">
          <Textarea
            id="comp-notes"
            rows={2}
            value={workerNotes}
            onChange={(e) => setWorkerNotes(e.target.value)}
            placeholder="Observations, boundary rows covered, yield or equipment notes..."
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="comp-problems"
          label="Problems / Anomalies Encountered (optional)"
        >
          <Input
            id="comp-problems"
            value={problemsEncountered}
            onChange={(e) => setProblemsEncountered(e.target.value)}
            placeholder="Optional equipment malfunction, blocked emitters, pest spots..."
          />
        </FormFieldWrapper>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Submitting..." : "Submit for Verification"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}

export function VerifyTaskModal({
  open,
  onOpenChange,
  task,
  defaultDecision = "approved",
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: FieldTaskDTO | null;
  defaultDecision?: "approved" | "rejected";
  onSuccess: () => void;
}) {
  const [decision, setDecision] = useState<"approved" | "rejected">(
    defaultDecision
  );
  const [supervisorNotes, setSupervisorNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [saving, setSaving] = useState(false);

  if (!task) return null;

  async function handleSubmit() {
    if (!task) return;
    if (decision === "rejected" && !rejectionReason.trim()) {
      toast.error("Please provide a rejection reason so the worker can rework it");
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/api/tasks/${task.id}/verify`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          supervisorNotes: supervisorNotes.trim() || null,
          rejectionReason:
            decision === "rejected" ? rejectionReason.trim() : null,
        }),
      });
      toast.success(
        decision === "approved"
          ? "Work verified and approved"
          : "Work rejected and returned for rework"
      );
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit review"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Supervisor Work Verification"
      description={`${task.code} · ${task.title}`}
      size="md"
    >
      <div className="space-y-4">
        <div className="rounded-lg border bg-muted/20 p-3 text-xs space-y-1">
          <p className="font-medium text-foreground">
            Worker Submission ({task.assigneeName ?? "Team Member"})
          </p>
          <p className="text-muted-foreground">
            {task.completionRecord.summary ??
              task.completionRecord.workerNotes ??
              "Completed task"}
          </p>
          {task.attachments.length > 0 && (
            <p className="text-primary font-medium">
              {task.attachments.length} attachment(s) submitted
            </p>
          )}
        </div>

        <FormFieldWrapper id="ver-decision" label="Review Decision" required>
          <Select
            value={decision}
            onValueChange={(v) => {
              if (v === "approved" || v === "rejected") setDecision(v);
            }}
          >
            <SelectTrigger id="ver-decision">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="approved">
                Approve & Verify Completion
              </SelectItem>
              <SelectItem value="rejected">
                Reject (Return for Rework)
              </SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        {decision === "rejected" && (
          <FormFieldWrapper
            id="ver-rejection"
            label="Rejection Reason"
            required
          >
            <Textarea
              id="ver-rejection"
              rows={2}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain what needs correction before re-verification..."
            />
          </FormFieldWrapper>
        )}

        <FormFieldWrapper id="ver-notes" label="Supervisor Review Notes">
          <Textarea
            id="ver-notes"
            rows={2}
            value={supervisorNotes}
            onChange={(e) => setSupervisorNotes(e.target.value)}
            placeholder="Quality sign-off remarks or follow-up directions..."
          />
        </FormFieldWrapper>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={decision === "rejected" ? "destructive" : "default"}
            onClick={handleSubmit}
            disabled={saving}
          >
            {saving
              ? "Recording..."
              : decision === "approved"
                ? "Verify Completion"
                : "Reject Submission"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}

export function UploadTaskAttachmentModal({
  open,
  onOpenChange,
  taskId,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string;
  onSuccess: () => void;
}) {
  const [attachmentType, setAttachmentType] = useState<"photo" | "document">(
    "photo"
  );
  const [caption, setCaption] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  async function handleFileUpload(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("/api/uploads/task-attachment", {
        method: "POST",
        body: formData,
      });
      const json = (await uploadRes.json()) as {
        success: boolean;
        data?: {
          url: string;
          key: string;
          provider: "s3" | "cloudinary";
          mimeType: string;
          sizeBytes: number;
          originalFilename: string;
        };
        error?: { message: string };
      };

      if (!uploadRes.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Upload failed");
      }

      await apiFetch(`/api/tasks/${taskId}/attachments`, {
        method: "POST",
        body: JSON.stringify({
          ...json.data,
          attachmentType:
            json.data.mimeType === "application/pdf" ? "document" : attachmentType,
          caption: caption.trim() || null,
        }),
      });

      toast.success("Proof attachment uploaded");
      setCaption("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to upload attachment"
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleAttachExternalUrl() {
    if (!externalUrl.trim()) {
      toast.error("Enter a valid HTTPS file or image URL");
      return;
    }
    setUploading(true);
    try {
      await apiFetch(`/api/tasks/${taskId}/attachments`, {
        method: "POST",
        body: JSON.stringify({
          url: externalUrl.trim(),
          key: `ext-${Date.now()}`,
          provider: "external",
          mimeType:
            attachmentType === "document" ? "application/pdf" : "image/jpeg",
          originalFilename: caption.trim() || "External Attachment",
          attachmentType,
          caption: caption.trim() || null,
        }),
      });
      toast.success("Attachment link added");
      setExternalUrl("");
      setCaption("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to link attachment"
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Upload Task Photo or Document"
      description="Upload field photographs (JPEG/PNG/WEBP) or supporting PDF records up to 10 MB."
      size="md"
    >
      <div className="space-y-4">
        <FormFieldWrapper id="att-type" label="Attachment Type">
          <Select
            value={attachmentType}
            onValueChange={(v) => {
              if (v === "photo" || v === "document") setAttachmentType(v);
            }}
          >
            <SelectTrigger id="att-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="photo">Field Photograph</SelectItem>
              <SelectItem value="document">Supporting Document (PDF)</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="att-caption" label="Caption / Label (optional)">
          <Input
            id="att-caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="e.g., Valve pressure gauge after repair"
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="att-file"
          label="Upload File (S3 / Cloudinary)"
          hint="Validated by file magic bytes on the server"
        >
          <Input
            id="att-file"
            type="file"
            disabled={uploading}
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileUpload(f);
            }}
          />
        </FormFieldWrapper>

        <div className="border-t pt-3 space-y-2">
          <FormFieldWrapper
            id="att-ext-url"
            label="Or Attach External Image/Document URL"
          >
            <div className="flex gap-2">
              <Input
                id="att-ext-url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
              />
              <Button
                type="button"
                variant="outline"
                disabled={uploading}
                onClick={handleAttachExternalUrl}
              >
                <Upload className="size-4" />
                Attach
              </Button>
            </div>
          </FormFieldWrapper>
        </div>
      </div>
    </FormModal>
  );
}

export function ReportProblemModal({
  open,
  onOpenChange,
  taskId,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string;
  onSuccess: () => void;
}) {
  const [severity, setSeverity] = useState("moderate");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleReport() {
    if (!description.trim()) {
      toast.error("Describe the field issue observed");
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/api/tasks/${taskId}/problems`, {
        method: "POST",
        body: JSON.stringify({
          severity,
          description: description.trim(),
        }),
      });
      toast.success("Field problem reported to supervisors");
      setDescription("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit problem report"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Report Field Problem / Blocker"
      description="Alert farm managers and supervisors about equipment faults, weather damage, pest outbreaks, or input shortages."
      size="md"
    >
      <div className="space-y-4">
        <FormFieldWrapper id="prob-sev" label="Issue Severity">
          <Select
            value={severity}
            onValueChange={(v) => {
              if (v) setSeverity(v);
            }}
          >
            <SelectTrigger id="prob-sev">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DISEASE_SEVERITIES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="prob-desc"
          label="Issue Description"
          required
        >
          <Textarea
            id="prob-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe exact row/zone, equipment fault, or crop symptoms..."
          />
        </FormFieldWrapper>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleReport}
            disabled={saving}
          >
            {saving ? "Reporting..." : "Submit Problem Report"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}
