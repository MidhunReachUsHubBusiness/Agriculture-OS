"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Paperclip,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/utils/api-client";
import { formatTaskLabel } from "../constants/task.constants";
import type { FieldTaskDTO } from "../services/task.service";
import { TaskPriorityBadge, TaskStatusBadge } from "./task-badges";
import {
  ReportProblemModal,
  SubmitCompletionModal,
  UploadTaskAttachmentModal,
} from "./task-modals";

export function MyTasksView({
  tasks,
  canUpdate,
}: {
  tasks: FieldTaskDTO[];
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [submitTarget, setSubmitTarget] = useState<FieldTaskDTO | null>(null);
  const [uploadTaskId, setUploadTaskId] = useState<string | null>(null);
  const [problemTaskId, setProblemTaskId] = useState<string | null>(null);

  const buckets = useMemo(() => {
    const actionable = tasks.filter(
      (t) =>
        t.status === "assigned" ||
        t.status === "in_progress" ||
        t.status === "rejected"
    );
    const awaitingReview = tasks.filter((t) => t.status === "completed");
    const completedHistory = tasks.filter((t) => t.status === "verified");
    const overdueCount = actionable.filter((t) => t.isOverdue).length;
    return { actionable, awaitingReview, completedHistory, overdueCount };
  }, [tasks]);

  async function handleStartWork(taskId: string) {
    setBusyTaskId(taskId);
    try {
      await apiFetch(`/api/tasks/${taskId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "in_progress" }),
      });
      toast.success("Task marked In Progress");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to start task"
      );
    } finally {
      setBusyTaskId(null);
    }
  }

  function renderTaskCard(t: FieldTaskDTO) {
    const isBusy = busyTaskId === t.id;
    const canAct =
      canUpdate &&
      (t.status === "assigned" ||
        t.status === "in_progress" ||
        t.status === "rejected");

    return (
      <Card
        key={t.id}
        className={
          t.status === "rejected"
            ? "border-destructive/50"
            : t.isOverdue
              ? "border-amber-500/50"
              : undefined
        }
      >
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <Link
                href={`/tasks/${t.id}`}
                className="font-semibold text-foreground hover:text-primary hover:underline"
              >
                {t.title}
              </Link>
              <CardDescription className="text-xs">
                <span className="font-mono">{t.code}</span> ·{" "}
                {formatTaskLabel(t.category)}
                {t.farmName ? ` · ${t.farmName}` : ""}
                {t.plotName ? ` / ${t.plotName}` : ""}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <TaskPriorityBadge priority={t.priority} />
              <TaskStatusBadge status={t.status} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {t.description && (
            <p className="text-muted-foreground line-clamp-2">
              {t.description}
            </p>
          )}

          {t.status === "rejected" && t.verificationRecord.rejectionReason && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 px-2.5 py-2 text-destructive">
              <strong>Rework requested:</strong>{" "}
              {t.verificationRecord.rejectionReason}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
              <span
                className={`inline-flex items-center gap-1 ${
                  t.isOverdue ? "font-semibold text-destructive" : ""
                }`}
              >
                <Calendar className="size-3.5" />
                Due {t.dueDate.slice(0, 10)}
              </span>
              {t.cultivationCycleName && (
                <Badge variant="outline">{t.cultivationCycleName}</Badge>
              )}
              <span>{t.attachments.length} file(s)</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canAct &&
                (t.status === "assigned" || t.status === "rejected") && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => handleStartWork(t.id)}
                  >
                    <Play className="size-3.5" />
                    Start
                  </Button>
                )}
              {canAct && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setUploadTaskId(t.id)}
                  >
                    <Paperclip className="size-3.5" />
                    Photo / Doc
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setProblemTaskId(t.id)}
                  >
                    <AlertTriangle className="size-3.5" />
                    Issue
                  </Button>
                  <Button size="sm" onClick={() => setSubmitTarget(t)}>
                    <CheckCircle2 className="size-3.5" />
                    Submit Completed
                  </Button>
                </>
              )}
              <Link
                href={`/tasks/${t.id}`}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Details
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="My Actionable Queue"
          value={buckets.actionable.length}
          subtitle="Assigned, active, or rework needed"
          icon={Play}
        />
        <StatCard
          title="Overdue Tasks"
          value={buckets.overdueCount}
          subtitle="Requires urgent field completion"
          icon={AlertTriangle}
        />
        <StatCard
          title="Awaiting Verification"
          value={buckets.awaitingReview.length}
          subtitle="Submitted to supervisor"
          icon={Clock}
        />
        <StatCard
          title="Verified Completions"
          value={buckets.completedHistory.length}
          subtitle="Approved work history"
          icon={CheckCircle2}
        />
      </div>

      <Tabs defaultValue="actionable" className="space-y-4">
        <TabsList>
          <TabsTrigger value="actionable">
            Active & Assigned ({buckets.actionable.length})
          </TabsTrigger>
          <TabsTrigger value="review">
            Awaiting Review ({buckets.awaitingReview.length})
          </TabsTrigger>
          <TabsTrigger value="verified">
            Verified ({buckets.completedHistory.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="actionable" className="space-y-3">
          {buckets.actionable.length === 0 ? (
            <EmptyState
              title="No active field assignments"
              description="You currently have no pending or in-progress tasks assigned to your account."
              actionLabel="Browse Team Task List"
              actionHref="/tasks/list"
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {buckets.actionable.map(renderTaskCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="review" className="space-y-3">
          {buckets.awaitingReview.length === 0 ? (
            <EmptyState
              title="No tasks pending verification"
              description="Submitted completions appear here while a supervisor reviews them."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {buckets.awaitingReview.map(renderTaskCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="verified" className="space-y-3">
          {buckets.completedHistory.length === 0 ? (
            <EmptyState
              title="No verified tasks yet"
              description="Supervisor-approved tasks appear in your completed record."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {buckets.completedHistory.map(renderTaskCard)}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <SubmitCompletionModal
        key={submitTarget?.id ?? "none"}
        open={Boolean(submitTarget)}
        onOpenChange={(open) => {
          if (!open) setSubmitTarget(null);
        }}
        task={submitTarget}
        onSuccess={() => router.refresh()}
      />

      {uploadTaskId && (
        <UploadTaskAttachmentModal
          open={Boolean(uploadTaskId)}
          onOpenChange={(open) => {
            if (!open) setUploadTaskId(null);
          }}
          taskId={uploadTaskId}
          onSuccess={() => router.refresh()}
        />
      )}

      {problemTaskId && (
        <ReportProblemModal
          open={Boolean(problemTaskId)}
          onOpenChange={(open) => {
            if (!open) setProblemTaskId(null);
          }}
          taskId={problemTaskId}
          onSuccess={() => router.refresh()}
        />
      )}
    </div>
  );
}
