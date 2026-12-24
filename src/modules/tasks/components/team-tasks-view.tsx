"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatTaskLabel } from "../constants/task.constants";
import type {
  FieldTaskDTO,
  TaskDashboardStats,
  TaskTeamMemberOption,
} from "../services/task.service";
import { TeamProductivityChart } from "./task-analytics-charts";
import { TaskPriorityBadge, TaskStatusBadge } from "./task-badges";
import { AssignTaskModal, VerifyTaskModal } from "./task-modals";

export function TeamTasksView({
  tasks,
  stats,
  teamMembers,
  canAssign,
  canVerify,
}: {
  tasks: FieldTaskDTO[];
  stats: TaskDashboardStats;
  teamMembers: TaskTeamMemberOption[];
  canAssign: boolean;
  canVerify: boolean;
}) {
  const router = useRouter();
  const [assignTarget, setAssignTarget] = useState<FieldTaskDTO | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<FieldTaskDTO | null>(null);
  const [verifyDecision, setVerifyDecision] = useState<"approved" | "rejected">(
    "approved"
  );

  const queues = useMemo(() => {
    const pendingReview = tasks.filter((t) => t.status === "completed");
    const unassigned = tasks.filter(
      (t) =>
        (t.status === "pending" ||
          t.status === "draft" ||
          t.status === "rejected" ||
          !t.assigneeUserId) &&
        t.status !== "verified" &&
        t.status !== "cancelled"
    );
    const activeTeam = tasks.filter(
      (t) => t.status === "assigned" || t.status === "in_progress"
    );
    return { pendingReview, unassigned, activeTeam };
  }, [tasks]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Awaiting Verification"
          value={stats.completedCount}
          subtitle="Completed work awaiting sign-off"
          icon={ClipboardCheck}
        />
        <StatCard
          title="Pending / Unassigned"
          value={stats.pendingCount + stats.draftCount}
          subtitle="Ready to schedule & assign"
          icon={UserPlus}
        />
        <StatCard
          title="Active Team Tasks"
          value={stats.assignedCount + stats.inProgressCount}
          subtitle={`${stats.overdueCount} overdue across fields`}
          icon={Users}
        />
        <StatCard
          title="Verified Total"
          value={stats.verifiedCount}
          subtitle={`${stats.rejectedCount} returned for rework`}
          icon={CheckCircle2}
        />
      </div>

      <TeamProductivityChart data={stats.teamProductivity} />

      <Tabs defaultValue="review" className="space-y-4">
        <TabsList>
          <TabsTrigger value="review">
            Pending Verification ({queues.pendingReview.length})
          </TabsTrigger>
          <TabsTrigger value="unassigned">
            Unassigned / Rework ({queues.unassigned.length})
          </TabsTrigger>
          <TabsTrigger value="active">
            In Execution ({queues.activeTeam.length})
          </TabsTrigger>
          <TabsTrigger value="productivity">
            Team Metrics ({stats.teamProductivity.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="review" className="space-y-3">
          {queues.pendingReview.length === 0 ? (
            <EmptyState
              title="No completed tasks waiting for verification"
              description="When workers submit completed tasks with notes or photos, approve or reject them here."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {queues.pendingReview.map((t) => (
                <Card key={t.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/tasks/${t.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {t.title}
                        </Link>
                        <CardDescription className="text-xs">
                          <span className="font-mono">{t.code}</span> · Worker:{" "}
                          {t.assigneeName ?? "Team Member"} ·{" "}
                          {t.farmName ?? "Org-wide"}
                        </CardDescription>
                      </div>
                      <TaskPriorityBadge priority={t.priority} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <p className="text-muted-foreground">
                      {t.completionRecord.summary ??
                        t.completionRecord.workerNotes ??
                        "Submitted for verification"}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        {t.attachments.length} attachment(s) · Completed{" "}
                        {t.completedAt?.slice(0, 10) ?? ""}
                      </span>
                      {canVerify && (
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => {
                              setVerifyDecision("approved");
                              setVerifyTarget(t);
                            }}
                          >
                            <ShieldCheck className="size-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setVerifyDecision("rejected");
                              setVerifyTarget(t);
                            }}
                          >
                            <XCircle className="size-3.5" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="unassigned" className="space-y-3">
          {queues.unassigned.length === 0 ? (
            <EmptyState
              title="All open tasks are assigned"
              description="Every non-completed task currently has a worker assigned."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {queues.unassigned.map((t) => (
                <Card key={t.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/tasks/${t.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {t.title}
                        </Link>
                        <CardDescription className="text-xs">
                          <span className="font-mono">{t.code}</span> ·{" "}
                          {formatTaskLabel(t.category)} · Due{" "}
                          {t.dueDate.slice(0, 10)}
                        </CardDescription>
                      </div>
                      <TaskStatusBadge status={t.status} />
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {t.assigneeName
                        ? `Current: ${t.assigneeName}`
                        : "Unassigned"}
                    </span>
                    {canAssign && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setAssignTarget(t)}
                      >
                        <UserPlus className="size-3.5" />
                        Assign Worker
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="active" className="space-y-3">
          {queues.activeTeam.length === 0 ? (
            <EmptyState
              title="No active assignments in execution"
              description="Assigned and in-progress field tasks will be monitored here."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {queues.activeTeam.map((t) => (
                <Card key={t.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/tasks/${t.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {t.title}
                        </Link>
                        <CardDescription className="text-xs">
                          {t.assigneeName ?? "Worker"} ·{" "}
                          {t.farmName ?? "Org-wide"}
                          {t.plotName ? ` / ${t.plotName}` : ""}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <TaskStatusBadge status={t.status} />
                        {t.isOverdue && (
                          <Badge variant="destructive">Overdue</Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      Due {t.dueDate.slice(0, 10)}
                    </span>
                    {canAssign && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setAssignTarget(t)}
                      >
                        Reassign
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="productivity">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Worker Productivity & On-Time Verification
              </CardTitle>
              <CardDescription>
                Operational throughput metrics per team member.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.teamProductivity.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No assigned worker throughput recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Worker</th>
                        <th className="py-2 pr-4">Assigned</th>
                        <th className="py-2 pr-4">In Progress</th>
                        <th className="py-2 pr-4">Awaiting Review</th>
                        <th className="py-2 pr-4">Verified</th>
                        <th className="py-2 pr-4">Rejected</th>
                        <th className="py-2 pr-4">Overdue</th>
                        <th className="py-2">On-Time Verified</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.teamProductivity.map((row) => (
                        <tr key={row.userId} className="border-b last:border-0">
                          <td className="py-2.5 pr-4 font-medium">
                            {row.name}
                          </td>
                          <td className="py-2.5 pr-4">{row.assigned}</td>
                          <td className="py-2.5 pr-4">{row.inProgress}</td>
                          <td className="py-2.5 pr-4">{row.completed}</td>
                          <td className="py-2.5 pr-4 font-semibold text-primary">
                            {row.verified}
                          </td>
                          <td className="py-2.5 pr-4 text-destructive">
                            {row.rejected}
                          </td>
                          <td className="py-2.5 pr-4">{row.overdue}</td>
                          <td className="py-2.5 font-medium">
                            {row.onTimeVerifiedRate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AssignTaskModal
        key={`team-assign-${assignTarget?.id ?? "none"}`}
        open={Boolean(assignTarget)}
        onOpenChange={(open) => {
          if (!open) setAssignTarget(null);
        }}
        task={assignTarget}
        teamMembers={teamMembers}
        onSuccess={() => router.refresh()}
      />

      <VerifyTaskModal
        key={`team-verify-${verifyTarget?.id ?? "none"}-${verifyDecision}`}
        open={Boolean(verifyTarget)}
        onOpenChange={(open) => {
          if (!open) setVerifyTarget(null);
        }}
        task={verifyTarget}
        defaultDecision={verifyDecision}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
