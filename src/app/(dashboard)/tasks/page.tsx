import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Plus,
  UserCheck,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { hasPermission } from "@/lib/auth/permissions";
import {
  TasksByPriorityChart,
  TasksByStatusChart,
  TeamProductivityChart,
} from "@/modules/tasks/components/task-analytics-charts";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/modules/tasks/components/task-badges";
import { resolveTaskPageContext } from "@/modules/tasks/services/task-page-guard";
import {
  getTaskDashboardStats,
  listTasks,
} from "@/modules/tasks/services/task.service";

export const dynamic = "force-dynamic";

export default async function TaskDashboardPage() {
  const access = await resolveTaskPageContext("tasks.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const [stats, recentRes, reviewRes] = await Promise.all([
    getTaskDashboardStats(access.context),
    listTasks(access.context, { page: 1, limit: 6, sortBy: "dueDate" }),
    listTasks(access.context, { page: 1, limit: 5, scope: "pending_review" }),
  ]);

  const canCreate = hasPermission(access.context.permissions, "tasks.create");
  const canVerifyOrAssign =
    hasPermission(access.context.permissions, "tasks.verify") ||
    hasPermission(access.context.permissions, "tasks.assign");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Field Operations & Task Dashboard"
        description="Command center for field work orders, worker execution, completion proof, and supervisor verification."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Task Dashboard" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tasks/my"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <UserCheck className="size-4" />
              My Tasks
            </Link>
            <Link
              href="/tasks/list"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ClipboardList className="size-4" />
              Task Listing
            </Link>
            <Link
              href="/tasks/calendar"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <CalendarDays className="size-4" />
              Calendar
            </Link>
            {canVerifyOrAssign && (
              <Link
                href="/tasks/team"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Team Management
              </Link>
            )}
            {canCreate && (
              <Link href="/tasks/new" className={buttonVariants({ size: "sm" })}>
                <Plus className="size-4" />
                Create Task
              </Link>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Field Tasks"
          value={stats.totalTasks}
          subtitle={`${stats.inProgressCount} in progress · ${stats.assignedCount} assigned`}
          badge="Operations"
          icon={ClipboardList}
        />
        <StatCard
          title="Awaiting Verification"
          value={stats.completedCount}
          subtitle={`${stats.verifiedCount} verified · ${stats.rejectedCount} rejected`}
          badge="QC Review"
          icon={ClipboardCheck}
        />
        <StatCard
          title="Overdue & Alerts"
          value={stats.overdueCount}
          subtitle={`${stats.openProblemsCount} reported field problem(s)`}
          badge="Attention"
          icon={AlertTriangle}
        />
        <StatCard
          title="Verified Work Proof"
          value={stats.totalAttachments}
          subtitle={`${stats.pendingCount} unassigned · ${stats.draftCount} draft`}
          badge="Evidence"
          icon={CheckCircle2}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <TasksByStatusChart data={stats.byStatus} />
        <TasksByPriorityChart data={stats.byPriority} />
      </div>

      <TeamProductivityChart data={stats.teamProductivity} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">
                Submitted for Supervisor Review ({reviewRes.meta.totalItems})
              </CardTitle>
              <CardDescription>
                Completed tasks ready for approval or rework feedback.
              </CardDescription>
            </div>
            {canVerifyOrAssign && (
              <Link
                href="/tasks/team"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Open Review Queue
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {reviewRes.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No completed tasks are awaiting verification.
              </p>
            ) : (
              <div className="divide-y">
                {reviewRes.items.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/tasks/${t.id}`}
                        className="font-medium text-primary hover:underline truncate block"
                      >
                        {t.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {t.assigneeName ?? "Team Member"} ·{" "}
                        {t.attachments.length} file(s)
                      </p>
                    </div>
                    <TaskPriorityBadge priority={t.priority} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Upcoming Deadlines</CardTitle>
              <CardDescription>
                Soonest scheduled operational tasks across estates.
              </CardDescription>
            </div>
            <Link
              href="/tasks/list"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View All Tasks
            </Link>
          </CardHeader>
          <CardContent>
            {recentRes.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No operational tasks scheduled yet.
              </p>
            ) : (
              <div className="divide-y">
                {recentRes.items.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/tasks/${t.id}`}
                        className="font-medium text-foreground hover:text-primary hover:underline truncate block"
                      >
                        {t.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        Due {t.dueDate.slice(0, 10)} ·{" "}
                        {t.assigneeName ?? "Unassigned"}
                        {t.isOverdue && (
                          <Badge variant="destructive" className="ml-2 text-[10px]">
                            Overdue
                          </Badge>
                        )}
                      </p>
                    </div>
                    <TaskStatusBadge status={t.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
