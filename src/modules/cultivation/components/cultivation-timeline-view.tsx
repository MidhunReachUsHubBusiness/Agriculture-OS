"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Clock,
  Edit2,
  Plus,
  SkipForward,
  Sprout,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { RECOMMENDED_STAGE_PRESETS } from "@/modules/crops/constants/crop.constants";
import type {
  CultivationCycleDTO,
  CultivationStageDTO,
} from "../services/cultivation.service";
import { LogActivityModal } from "./cultivation-activities-view";

function stageBadgeVariant(status: CultivationStageDTO["status"]) {
  if (status === "completed") return "default" as const;
  if (status === "in_progress") return "secondary" as const;
  if (status === "skipped") return "outline" as const;
  return "outline" as const;
}

export function CultivationTimelineView({
  cycle,
  stages,
  canManage,
}: {
  cycle: CultivationCycleDTO;
  stages: CultivationStageDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [busyStageId, setBusyStageId] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [newPreset, setNewPreset] = useState<string>(
    RECOMMENDED_STAGE_PRESETS[0].stageKey
  );
  const [newName, setNewName] = useState("Custom Stage");
  const [newDescription, setNewDescription] = useState("");
  const [newStart, setNewStart] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [newEnd, setNewEnd] = useState("");
  const [newRequired, setNewRequired] = useState(true);
  const [addingStage, setAddingStage] = useState(false);

  const [editTarget, setEditTarget] = useState<CultivationStageDTO | null>(
    null
  );
  const [editNotes, setEditNotes] = useState("");
  const [editPlannedStart, setEditPlannedStart] = useState("");
  const [editPlannedEnd, setEditPlannedEnd] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CultivationStageDTO | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const [logStageId, setLogStageId] = useState<string | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);

  const completedCount = stages.filter((s) => s.status === "completed").length;
  const skippedCount = stages.filter((s) => s.status === "skipped").length;
  const progressPct =
    stages.length > 0
      ? Math.round(((completedCount + skippedCount) / stages.length) * 100)
      : 0;

  async function patchStage(
    stageId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusyStageId(stageId);
    try {
      await apiFetch(`/api/cultivation/${cycle.id}/stages/${stageId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      toast.success(successMsg);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update stage"
      );
    } finally {
      setBusyStageId(null);
    }
  }

  async function toggleChecklist(
    stage: CultivationStageDTO,
    itemIndex: number,
    checked: boolean
  ) {
    const nextChecklist = stage.checklistItems.map((item, idx) =>
      idx === itemIndex ? { ...item, completed: checked } : item
    );
    await patchStage(
      stage.id,
      { checklistItems: nextChecklist },
      "Checklist updated"
    );
  }

  async function handleAddStage() {
    if (!newName.trim()) {
      toast.error("Stage title is required");
      return;
    }
    setAddingStage(true);
    try {
      await apiFetch(`/api/cultivation/${cycle.id}/stages`, {
        method: "POST",
        body: JSON.stringify({
          order: stages.length + 1,
          stageKey: newPreset,
          name: newName.trim(),
          description: newDescription.trim() || null,
          isRequired: newRequired,
          plannedStartDate: newStart || null,
          plannedEndDate: newEnd || null,
          checklistItems: [],
        }),
      });
      toast.success("Custom stage added to timeline");
      setAddOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to add stage"
      );
    } finally {
      setAddingStage(false);
    }
  }

  async function handleSaveEdit() {
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await apiFetch(
        `/api/cultivation/${cycle.id}/stages/${editTarget.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            notes: editNotes.trim() || null,
            plannedStartDate: editPlannedStart || null,
            plannedEndDate: editPlannedEnd || null,
          }),
        }
      );
      toast.success("Stage details updated");
      setEditTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update stage"
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteStage() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(
        `/api/cultivation/${cycle.id}/stages/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      toast.success("Stage removed from lifecycle");
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete stage"
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="text-base">
              Configurable Lifecycle Progression ({completedCount}/
              {stages.length} completed)
            </CardTitle>
            <CardDescription>
              {cycle.cropName}
              {cycle.varietyName ? ` (${cycle.varietyName})` : ""} ·{" "}
              {cycle.farmName} / {cycle.plotName}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/cultivation/${cycle.id}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Cycle Overview
            </Link>
            {canManage && (
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                Add Custom Stage
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Overall Stage Completion</span>
              <span className="font-medium text-foreground">
                {progressPct}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {stages.length === 0 ? (
        <EmptyState
          title="No stages configured on this cycle"
          description="Add configurable agronomic stages to track progression from land preparation through harvest."
        />
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-border">
          {stages.map((stage) => {
            const isBusy = busyStageId === stage.id;
            return (
              <div key={stage.id} className="relative">
                <div className="absolute -left-6 top-5 flex size-5 items-center justify-center rounded-full bg-background ring-2 ring-border">
                  {stage.status === "completed" ? (
                    <CheckCircle2 className="size-4 text-primary" />
                  ) : stage.status === "in_progress" ? (
                    <Clock className="size-4 text-amber-600" />
                  ) : stage.status === "skipped" ? (
                    <SkipForward className="size-3.5 text-muted-foreground" />
                  ) : (
                    <Circle className="size-3.5 text-muted-foreground" />
                  )}
                </div>

                <Card
                  className={
                    stage.status === "in_progress"
                      ? "border-primary/60 shadow-sm"
                      : undefined
                  }
                >
                  <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono text-muted-foreground">
                          #{stage.order}
                        </span>
                        <CardTitle className="text-base">
                          {stage.name}
                        </CardTitle>
                        <Badge
                          variant={stageBadgeVariant(stage.status)}
                          className="capitalize"
                        >
                          {stage.status.replace(/_/g, " ")}
                        </Badge>
                        {!stage.isRequired && (
                          <Badge variant="outline" className="text-[11px]">
                            Optional
                          </Badge>
                        )}
                      </div>
                      {stage.description && (
                        <CardDescription className="mt-1">
                          {stage.description}
                        </CardDescription>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {stage.status === "pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() =>
                              patchStage(
                                stage.id,
                                { status: "in_progress" },
                                `Started "${stage.name}"`
                              )
                            }
                          >
                            Start Stage
                          </Button>
                        )}
                        {(stage.status === "pending" ||
                          stage.status === "in_progress") && (
                          <Button
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              patchStage(
                                stage.id,
                                { status: "completed" },
                                `Completed "${stage.name}"`
                              )
                            }
                          >
                            Complete Stage
                          </Button>
                        )}
                        {!stage.isRequired &&
                          (stage.status === "pending" ||
                            stage.status === "in_progress") && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isBusy}
                              onClick={() =>
                                patchStage(
                                  stage.id,
                                  { status: "skipped" },
                                  `Skipped optional stage "${stage.name}"`
                                )
                              }
                            >
                              Skip
                            </Button>
                          )}
                        {(stage.status === "completed" ||
                          stage.status === "skipped") && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            onClick={() =>
                              patchStage(
                                stage.id,
                                { status: "in_progress" },
                                `Reopened "${stage.name}"`
                              )
                            }
                          >
                            Reopen
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setLogStageId(stage.id);
                            setLogModalOpen(true);
                          }}
                        >
                          <Sprout className="size-3.5" />
                          Log Activity
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditTarget(stage);
                            setEditNotes(stage.notes ?? "");
                            setEditPlannedStart(
                              stage.plannedStartDate?.slice(0, 10) ?? ""
                            );
                            setEditPlannedEnd(
                              stage.plannedEndDate?.slice(0, 10) ?? ""
                            );
                          }}
                        >
                          <Edit2 className="size-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(stage)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-3 text-xs">
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-muted-foreground">
                      <span>
                        Planned:{" "}
                        <strong className="text-foreground">
                          {stage.plannedStartDate?.slice(0, 10) ?? "—"}
                        </strong>{" "}
                        to{" "}
                        <strong className="text-foreground">
                          {stage.plannedEndDate?.slice(0, 10) ?? "—"}
                        </strong>
                      </span>
                      {(stage.actualStartDate || stage.actualEndDate) && (
                        <span>
                          Actual:{" "}
                          <strong className="text-foreground">
                            {stage.actualStartDate?.slice(0, 10) ?? "In progress"}
                          </strong>{" "}
                          {stage.actualEndDate
                            ? `to ${stage.actualEndDate.slice(0, 10)}`
                            : ""}
                        </span>
                      )}
                    </div>

                    {stage.checklistItems.length > 0 && (
                      <div className="space-y-1.5 rounded-md border bg-muted/20 p-2.5">
                        <p className="font-medium text-foreground">
                          Stage Checklist
                        </p>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {stage.checklistItems.map((item, idx) => (
                            <label
                              key={`${stage.id}-chk-${idx}`}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              <Checkbox
                                checked={item.completed}
                                disabled={!canManage || isBusy}
                                onCheckedChange={(checked) =>
                                  toggleChecklist(stage, idx, Boolean(checked))
                                }
                              />
                              <span
                                className={
                                  item.completed
                                    ? "line-through text-muted-foreground"
                                    : "text-foreground"
                                }
                              >
                                {item.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {stage.notes && (
                      <p className="rounded-md bg-muted/30 px-2.5 py-1.5 text-muted-foreground">
                        Notes: {stage.notes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      <FormModal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Custom Lifecycle Stage"
        description="Append a stage specific to field conditions during this cultivation cycle."
        size="md"
      >
        <div className="space-y-4">
          <FormFieldWrapper id="new-st-preset" label="Stage Preset">
            <Select
              value={newPreset}
              onValueChange={(val) => {
                if (val) {
                  setNewPreset(val);
                  const found = RECOMMENDED_STAGE_PRESETS.find(
                    (p) => p.stageKey === val
                  );
                  if (found) setNewName(found.label);
                }
              }}
            >
              <SelectTrigger id="new-st-preset">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECOMMENDED_STAGE_PRESETS.map((p) => (
                  <SelectItem key={p.stageKey} value={p.stageKey}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
          <FormFieldWrapper id="new-st-title" label="Stage Title" required>
            <Input
              id="new-st-title"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </FormFieldWrapper>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="new-st-start" label="Planned Start Date">
              <Input
                id="new-st-start"
                type="date"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="new-st-end" label="Planned End Date">
              <Input
                id="new-st-end"
                type="date"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
          <FormFieldWrapper id="new-st-desc" label="Description">
            <Textarea
              id="new-st-desc"
              rows={2}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
            />
          </FormFieldWrapper>
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox
              checked={newRequired}
              onCheckedChange={(checked) => setNewRequired(Boolean(checked))}
            />
            Required stage
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddStage} disabled={addingStage}>
              {addingStage ? "Adding..." : "Add Stage"}
            </Button>
          </div>
        </div>
      </FormModal>

      <FormModal
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        title={`Edit Stage — ${editTarget?.name ?? ""}`}
        size="md"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="edit-st-start" label="Planned Start">
              <Input
                id="edit-st-start"
                type="date"
                value={editPlannedStart}
                onChange={(e) => setEditPlannedStart(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-st-end" label="Planned End">
              <Input
                id="edit-st-end"
                type="date"
                value={editPlannedEnd}
                onChange={(e) => setEditPlannedEnd(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
          <FormFieldWrapper id="edit-st-notes" label="Agronomic Notes">
            <Textarea
              id="edit-st-notes"
              rows={3}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
            />
          </FormFieldWrapper>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Save Details"}
            </Button>
          </div>
        </div>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove Lifecycle Stage"
        description={`Delete stage "${deleteTarget?.name ?? ""}"? Deletion is blocked if field activities reference this stage.`}
        confirmLabel="Remove Stage"
        variant="destructive"
        isLoading={deleting}
        onConfirm={handleDeleteStage}
      />

      <LogActivityModal
        key={logStageId ?? "none"}
        open={logModalOpen}
        onOpenChange={setLogModalOpen}
        cycleId={cycle.id}
        stages={stages}
        defaultStageId={logStageId}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
