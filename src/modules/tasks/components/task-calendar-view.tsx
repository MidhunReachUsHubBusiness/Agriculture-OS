"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import type {
  FieldTaskDTO,
  TaskTeamMemberOption,
} from "../services/task.service";
import { TaskPriorityBadge, TaskStatusBadge } from "./task-badges";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TaskCalendarView({
  tasks,
  farms,
  teamMembers,
  canCreate,
}: {
  tasks: FieldTaskDTO[];
  farms: Pick<FarmDTO, "id" | "name">[];
  teamMembers: TaskTeamMemberOption[];
  canCreate: boolean;
}) {
  const initialDate = useMemo(() => new Date(), []);
  const [cursorYear, setCursorYear] = useState(initialDate.getUTCFullYear());
  const [cursorMonth, setCursorMonth] = useState(initialDate.getUTCMonth());
  const [farmFilter, setFarmFilter] = useState("all");
  const [workerFilter, setWorkerFilter] = useState("all");

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (farmFilter !== "all" && t.farmId !== farmFilter) return false;
      if (workerFilter !== "all" && t.assigneeUserId !== workerFilter) {
        return false;
      }
      return true;
    });
  }, [tasks, farmFilter, workerFilter]);

  const monthLabel = useMemo(() => {
    return new Date(Date.UTC(cursorYear, cursorMonth, 1)).toLocaleDateString(
      "en-US",
      {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }
    );
  }, [cursorYear, cursorMonth]);

  const calendarCells = useMemo(() => {
    const firstDayWeekday = new Date(
      Date.UTC(cursorYear, cursorMonth, 1)
    ).getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(cursorYear, cursorMonth + 1, 0)
    ).getUTCDate();

    const tasksByDate = new Map<string, FieldTaskDTO[]>();
    for (const task of filteredTasks) {
      const iso = task.dueDate.slice(0, 10);
      const list = tasksByDate.get(iso) ?? [];
      list.push(task);
      tasksByDate.set(iso, list);
    }

    const cells: {
      key: string;
      day: number | null;
      iso: string | null;
      items: FieldTaskDTO[];
    }[] = [];

    for (let i = 0; i < firstDayWeekday; i += 1) {
      cells.push({ key: `pad-start-${i}`, day: null, iso: null, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mm = String(cursorMonth + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      const iso = `${cursorYear}-${mm}-${dd}`;
      cells.push({
        key: iso,
        day: d,
        iso,
        items: tasksByDate.get(iso) ?? [],
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({
        key: `pad-end-${cells.length}`,
        day: null,
        iso: null,
        items: [],
      });
    }

    return cells;
  }, [cursorYear, cursorMonth, filteredTasks]);

  function stepMonth(delta: number) {
    const next = new Date(Date.UTC(cursorYear, cursorMonth + delta, 1));
    setCursorYear(next.getUTCFullYear());
    setCursorMonth(next.getUTCMonth());
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <CardTitle className="min-w-44 text-center text-base">
              {monthLabel}
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const now = new Date();
                setCursorYear(now.getUTCFullYear());
                setCursorMonth(now.getUTCMonth());
              }}
            >
              Today
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {farms.length > 0 && (
              <Select
                value={farmFilter}
                onValueChange={(v) => {
                  if (v) setFarmFilter(v);
                }}
              >
                <SelectTrigger size="sm" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Farms</SelectItem>
                  {farms.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {teamMembers.length > 0 && (
              <Select
                value={workerFilter}
                onValueChange={(v) => {
                  if (v) setWorkerFilter(v);
                }}
              >
                <SelectTrigger size="sm" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Assignees</SelectItem>
                  {teamMembers.map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {canCreate && (
              <Link
                href="/tasks/new"
                className={buttonVariants({ size: "sm" })}
              >
                <Plus className="size-4" />
                Schedule Task
              </Link>
            )}
          </div>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-7 border-b text-center text-xs font-semibold text-muted-foreground pb-2">
            {WEEKDAYS.map((wd) => (
              <div key={wd}>{wd}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-px bg-border border border-t-0">
            {calendarCells.map((cell) => (
              <div
                key={cell.key}
                className={`min-h-28 p-1.5 bg-card ${
                  cell.day == null ? "bg-muted/30" : ""
                }`}
              >
                {cell.day != null && (
                  <div className="space-y-1">
                    <span className="inline-block text-xs font-medium text-muted-foreground">
                      {cell.day}
                    </span>
                    <div className="space-y-1">
                      {cell.items.slice(0, 3).map((t) => (
                        <Link
                          key={t.id}
                          href={`/tasks/${t.id}`}
                          className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-80 ${
                            t.status === "verified"
                              ? "bg-primary/15 text-primary"
                              : t.isOverdue || t.status === "rejected"
                                ? "bg-destructive/15 text-destructive"
                                : t.priority === "urgent" ||
                                    t.priority === "high"
                                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                  : "bg-accent text-accent-foreground"
                          }`}
                          title={`${t.title} (${t.status})`}
                        >
                          {t.code} · {t.title}
                        </Link>
                      ))}
                      {cell.items.length > 3 && (
                        <Badge variant="outline" className="text-[10px]">
                          +{cell.items.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scheduled Agenda ({filteredTasks.length})</CardTitle>
          <CardDescription>
            Chronological upcoming and recent operational deadlines.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredTasks.length === 0 ? (
            <EmptyState
              title="No tasks scheduled for these filters"
              description="Adjust farm/assignee filters or schedule a new field operation."
            />
          ) : (
            <div className="divide-y">
              {filteredTasks.slice(0, 12).map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div>
                    <Link
                      href={`/tasks/${t.id}`}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {t.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{t.code}</span> · Due{" "}
                      {t.dueDate.slice(0, 10)} ·{" "}
                      {t.assigneeName ?? "Unassigned"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <TaskPriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
