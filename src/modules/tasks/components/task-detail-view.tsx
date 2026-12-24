"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  ExternalLink,
  FileText,
  History,
  Paperclip,
  Play,
  ShieldCheck,
  Sprout,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormModal } from "@/components/shared/form-modal";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { apiFetch } from "@/lib/utils/api-client";
import type { CultivationCycleDTO } from "@/modules/cultivation/services/cultivation.service";
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import type { PlotDTO } from "@/modules/farms/services/plot.service";
import { formatTaskLabel } from "../constants/task.constants";
import type {
  FieldTaskDTO,
  TaskHistoryDTO,
  TaskTeamMemberOption,
} from "../services/task.service";
import { TaskPriorityBadge, TaskStatusBadge } from "./task-badges";
import { TaskForm } from "./task-form";
import {
  AssignTaskModal,
  ReportProblemModal,
  SubmitCompletionModal,
  UploadTaskAttachmentModal,
  VerifyTaskModal,
} from "./task-modals";

export function TaskDetailView({
  task,
  history,
  farms,
  plots,
  cycles,
  teamMembers,
  currentUserId,
  canEditDefinition,
  canAssign,
  canUpdateExecution,
  canVerify,
  canDelete,
}: {
  task: FieldTaskDTO;
  history: TaskHistoryDTO[];
  farms: FarmDTO[];
  plots: PlotDTO[];
  cycles: CultivationCycleDTO[];
  teamMembers: TaskTeamMemberOption[];
  currentUserId: string;
  canEditDefinition: boolean;
  canAssign: boolean;
  canUpdateExecution: boolean;
  canVerify: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyDecision, setVerifyDecision] = useState<"approved" | "rejected">(
    "approved"
  );
  const [uploadOpen, setUploadOpen] = useState(false);
  const [problemOpen, setProblemOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const isAssigneeOrSupervisor =
    canAssign || canVerify || task.assigneeUserId === currentUserId;
  const canWorkerAct = canUpdateExecution && isAssigneeOrSupervisor;

  async function quickStatus(nextStatus: "in_progress" | "cancelled") {
    setBusy(true);
    try {
      await apiFetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(
        nextStatus === "in_progress"
          ? "Task started"
          : "Task cancelled"
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update task status"
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleChecklist(idx: number, checked: boolean) {
    setBusy(true);
    const nextChecklist = task.checklistItems.map((c, i) =>
      i === idx ? { ...c, completed: checked } : c
    );
    try {
      await apiFetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: task.status,
          checklistItems: nextChecklist,
        }),
      });
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update checklist"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveAttachment(attachmentId: string) {
    setBusy(true);
    try {
      await apiFetch(
        `/api/tasks/${task.id}/attachments/${attachmentId}`,
        { method: "DELETE" }
      );
      toast.success("Attachment removed");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to remove attachment"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTask() {
    setBusy(true);
    try {
      await apiFetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      toast.success("Task deleted");
      router.push("/tasks/list");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete task"
      );
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  }

  const isMutableStatus =
    task.status !== "verified" && task.status !== "cancelled";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <TaskStatusBadge status={task.status} />
          <TaskPriorityBadge priority={task.priority} />
          <Badge variant="outline">{formatTaskLabel(task.category)}</Badge>
          {task.isOverdue && (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="size-3" />
              Overdue
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWorkerAct &&
            (task.status === "assigned" ||
              task.status === "pending" ||
              task.status === "rejected") && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => quickStatus("in_progress")}
              >
                <Play className="size-4" />
                Start Work
              </Button>
            )}

          {canWorkerAct &&
            (task.status === "in_progress" ||
              task.status === "assigned" ||
              task.status === "rejected") && (
              <Button
                size="sm"
                variant="default"
                onClick={() => setSubmitOpen(true)}
              >
                <CheckCircle2 className="size-4" />
                Submit Completed
              </Button>
            )}

          {canVerify && task.status === "completed" && (
            <>
              <Button
                size="sm"
                onClick={() => {
                  setVerifyDecision("approved");
                  setVerifyOpen(true);
                }}
              >
                <ShieldCheck className="size-4" />
                Verify & Approve
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  setVerifyDecision("rejected");
                  setVerifyOpen(true);
                }}
              >
                <XCircle className="size-4" />
                Reject Work
              </Button>
            </>
          )}

          {canWorkerAct && isMutableStatus && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setUploadOpen(true)}
              >
                <Paperclip className="size-4" />
                Upload Proof
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setProblemOpen(true)}
              >
                <AlertTriangle className="size-4" />
                Report Issue
              </Button>
            </>
          )}

          {canAssign && isMutableStatus && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAssignOpen(true)}
            >
              <UserCheck className="size-4" />
              {task.assigneeName ? "Reassign" : "Assign Worker"}
            </Button>
          )}

          {canEditDefinition && isMutableStatus && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditOpen(true)}
            >
              <Edit2 className="size-4" />
              Edit
            </Button>
          )}

          {canDelete &&
            task.status !== "verified" &&
            task.status !== "in_progress" && (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="size-4" />
                Delete
              </Button>
            )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Assignee"
          value={task.assigneeName ?? "Unassigned"}
          subtitle={
            task.supervisorName
              ? `Supervisor: ${task.supervisorName}`
              : "Supervisor: Any authorized"
          }
          icon={UserCheck}
        />
        <StatCard
          title="Deadline"
          value={task.dueDate.slice(0, 10)}
          subtitle={
            task.isOverdue
              ? "Past due date"
              : task.estimatedDurationHours
                ? `Est. ${task.estimatedDurationHours} hrs`
                : "On schedule"
          }
          icon={Calendar}
        />
        <StatCard
          title="Location & Cycle"
          value={task.farmName ?? "Org-wide"}
          subtitle={
            task.plotName
              ? `${task.plotName}${task.cultivationCycleName ? ` · ${task.cultivationCycleName}` : ""}`
              : task.cultivationCycleName ?? "No plot linked"
          }
          icon={Sprout}
        />
        <StatCard
          title="Proof & Alerts"
          value={`${task.attachments.length} files`}
          subtitle={`${task.problemReports.length} issue report(s)`}
          icon={Paperclip}
        />
      </div>

      {task.linkedCultivationActivityId && task.cultivationCycleId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <Sprout className="size-4 text-primary" />
            <span>
              Completion synced to cultivation activity history on{" "}
              <strong>{task.cultivationCycleName}</strong>.
            </span>
          </div>
          <Link
            href={`/cultivation/${task.cultivationCycleId}`}
            className="font-medium text-primary hover:underline"
          >
            View Cultivation Cycle →
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Operational Scope & Instructions</CardTitle>
              <CardDescription>
                Task code <span className="font-mono">{task.code}</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-foreground whitespace-pre-wrap">
                {task.description ?? "No detailed instructions provided."}
              </p>

              {task.checklistItems.length > 0 && (
                <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                  <p className="font-semibold text-xs uppercase text-muted-foreground">
                    Execution Checklist
                  </p>
                  <div className="space-y-1.5">
                    {task.checklistItems.map((item, idx) => (
                      <label
                        key={`${item.label}-${idx}`}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <Checkbox
                          checked={item.completed}
                          disabled={!canWorkerAct || !isMutableStatus || busy}
                          onCheckedChange={(checked) =>
                            toggleChecklist(idx, Boolean(checked))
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

              <div className="grid gap-3 border-t pt-3 text-xs sm:grid-cols-2 text-muted-foreground">
                <div>
                  <span className="font-medium text-foreground">Farm: </span>
                  {task.farmId ? (
                    <Link
                      href={`/farms/${task.farmId}`}
                      className="text-primary hover:underline"
                    >
                      {task.farmName}
                    </Link>
                  ) : (
                    "—"
                  )}
                </div>
                <div>
                  <span className="font-medium text-foreground">Plot: </span>
                  {task.plotId ? (
                    <Link
                      href={`/farms/plots/${task.plotId}`}
                      className="text-primary hover:underline"
                    >
                      {task.plotName}
                    </Link>
                  ) : (
                    "—"
                  )}
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Cultivation Cycle:{" "}
                  </span>
                  {task.cultivationCycleId ? (
                    <Link
                      href={`/cultivation/${task.cultivationCycleId}`}
                      className="text-primary hover:underline"
                    >
                      {task.cultivationCycleName}
                    </Link>
                  ) : (
                    "—"
                  )}
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Lifecycle Stage:{" "}
                  </span>
                  {task.cultivationStageName ?? "—"}
                </div>
              </div>
            </CardContent>
          </Card>

          {(task.completionRecord.summary ||
            task.completionRecord.workerNotes ||
            task.verificationRecord.decision) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Completion & Supervisor Verification Record
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {task.completionRecord.summary && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Worker Completion Summary
                    </p>
                    <p className="font-medium">{task.completionRecord.summary}</p>
                    {task.completionRecord.workerNotes && (
                      <p className="text-muted-foreground">
                        {task.completionRecord.workerNotes}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
                      {task.actualDurationHours != null && (
                        <span>Actual Hours: {task.actualDurationHours}h</span>
                      )}
                      {task.completionRecord.materialsUsed && (
                        <span>
                          Materials: {task.completionRecord.materialsUsed}
                        </span>
                      )}
                      {task.completionRecord.weatherNotes && (
                        <span>
                          Weather: {task.completionRecord.weatherNotes}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {task.verificationRecord.decision && (
                  <div
                    className={`rounded-lg border p-3 ${
                      task.verificationRecord.decision === "approved"
                        ? "border-primary/30 bg-primary/5"
                        : "border-destructive/30 bg-destructive/5"
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase">
                      Supervisor Decision:{" "}
                      {task.verificationRecord.decision === "approved"
                        ? "Verified & Approved"
                        : "Rejected for Rework"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Reviewed by{" "}
                      {task.verificationRecord.reviewedByName ?? "Supervisor"}{" "}
                      on{" "}
                      {task.verificationRecord.reviewedAt?.slice(0, 10) ?? ""}
                    </p>
                    {task.verificationRecord.rejectionReason && (
                      <p className="mt-1.5 text-sm font-medium text-destructive">
                        Rejection reason: {task.verificationRecord.rejectionReason}
                      </p>
                    )}
                    {task.verificationRecord.supervisorNotes && (
                      <p className="mt-1 text-sm">
                        {task.verificationRecord.supervisorNotes}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">
                  Photos & Supporting Documents ({task.attachments.length})
                </CardTitle>
                <CardDescription>
                  Field completion images and PDF verification sheets.
                </CardDescription>
              </div>
              {canWorkerAct && isMutableStatus && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setUploadOpen(true)}
                >
                  <Paperclip className="size-4" />
                  Add Attachment
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {task.attachments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No photographs or supporting documents uploaded yet.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {task.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-start justify-between gap-2 rounded-lg border p-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary shrink-0" />
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="truncate font-medium text-primary hover:underline inline-flex items-center gap-1"
                          >
                            {att.originalFilename ?? att.caption ?? "Attachment"}
                            <ExternalLink className="size-3" />
                          </a>
                        </div>
                        {att.caption && (
                          <p className="text-muted-foreground">{att.caption}</p>
                        )}
                        <p className="text-muted-foreground">
                          {att.attachmentType} · By {att.uploadedByName} ·{" "}
                          {att.uploadedAt.slice(0, 10)}
                        </p>
                      </div>
                      {canWorkerAct && isMutableStatus && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          className="text-destructive hover:text-destructive shrink-0"
                          onClick={() => handleRemoveAttachment(att.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {task.problemReports.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Reported Field Problems ({task.problemReports.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {task.problemReports.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="capitalize">
                        Severity: {p.severity}
                      </Badge>
                      <span className="text-muted-foreground">
                        {p.reportedByName} · {p.reportedAt.slice(0, 10)}
                      </span>
                    </div>
                    <p className="text-sm text-foreground">{p.description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <History className="size-4 text-primary" />
              <CardTitle className="text-base">Task Audit Trail</CardTitle>
            </div>
            <CardDescription>
              Chronological log of every status transition and event.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No events recorded.</p>
            ) : (
              <div className="relative space-y-4 pl-5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {history.map((item) => (
                  <div key={item.id} className="relative text-xs space-y-1">
                    <div className="absolute -left-5 top-1 flex size-4 items-center justify-center rounded-full bg-background ring-2 ring-primary/40">
                      <Clock className="size-2.5 text-primary" />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold capitalize text-foreground">
                        {formatTaskLabel(item.eventType)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {item.occurredAt.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                    {(item.fromStatus || item.toStatus) && (
                      <p className="text-muted-foreground">
                        {item.fromStatus ?? "—"} →{" "}
                        <strong className="text-foreground">
                          {item.toStatus ?? "—"}
                        </strong>
                      </p>
                    )}
                    {item.comment && (
                      <p className="text-foreground">{item.comment}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      Actor: {item.actorName}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <FormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        title={`Edit Task — ${task.code}`}
        size="xl"
      >
        <TaskForm
          mode="edit"
          initialTask={task}
          farms={farms}
          plots={plots}
          cycles={cycles}
          teamMembers={teamMembers}
          canAssign={canAssign}
          onCancel={() => setEditOpen(false)}
          onSuccess={() => {
            setEditOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <AssignTaskModal
        key={`assign-${task.id}-${assignOpen}`}
        open={assignOpen}
        onOpenChange={setAssignOpen}
        task={task}
        teamMembers={teamMembers}
        onSuccess={() => router.refresh()}
      />

      <SubmitCompletionModal
        key={`comp-${task.id}-${submitOpen}`}
        open={submitOpen}
        onOpenChange={setSubmitOpen}
        task={task}
        onSuccess={() => router.refresh()}
      />

      <VerifyTaskModal
        key={`ver-${task.id}-${verifyDecision}-${verifyOpen}`}
        open={verifyOpen}
        onOpenChange={setVerifyOpen}
        task={task}
        defaultDecision={verifyDecision}
        onSuccess={() => router.refresh()}
      />

      <UploadTaskAttachmentModal
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        taskId={task.id}
        onSuccess={() => router.refresh()}
      />

      <ReportProblemModal
        open={problemOpen}
        onOpenChange={setProblemOpen}
        taskId={task.id}
        onSuccess={() => router.refresh()}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Field Task"
        description={`Delete task "${task.title}" (${task.code})? Verified and in-progress tasks cannot be deleted.`}
        confirmLabel="Delete Task"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDeleteTask}
      />
    </div>
  );
}
