"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, Calendar, Eye, Plus, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { apiFetch } from "@/lib/utils/api-client";
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import type { PaginationMeta } from "@/types";
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatTaskLabel,
} from "../constants/task.constants";
import type {
  FieldTaskDTO,
  TaskTeamMemberOption,
} from "../services/task.service";
import { TaskPriorityBadge, TaskStatusBadge } from "./task-badges";

export function TaskListingView({
  initialItems,
  initialMeta,
  farms,
  teamMembers,
  canCreate,
  scope = "all",
}: {
  initialItems: FieldTaskDTO[];
  initialMeta: PaginationMeta;
  farms: Pick<FarmDTO, "id" | "name">[];
  teamMembers: TaskTeamMemberOption[];
  canCreate: boolean;
  scope?: "all" | "my" | "team" | "pending_review";
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [farmFilter, setFarmFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        scope,
      });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (priorityFilter !== "all") params.set("priority", priorityFilter);
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      if (farmFilter !== "all") params.set("farmId", farmFilter);
      if (assigneeFilter !== "all") {
        params.set("assigneeUserId", assigneeFilter);
      }

      try {
        const res = await apiFetch<FieldTaskDTO[]>(
          `/api/tasks?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load field tasks"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [
    scope,
    page,
    limit,
    debouncedSearch,
    statusFilter,
    priorityFilter,
    categoryFilter,
    farmFilter,
    assigneeFilter,
  ]);

  const columns: ColumnDef<FieldTaskDTO>[] = useMemo(
    () => [
      {
        accessorKey: "title",
        header: "Task",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/tasks/${row.original.id}`}
              className="font-medium text-foreground hover:text-primary hover:underline"
            >
              {row.original.title}
            </Link>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-mono">{row.original.code}</span>
              <span>· {formatTaskLabel(row.original.category)}</span>
            </div>
          </div>
        ),
      },
      {
        id: "links",
        header: "Field & Cultivation",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.farmName ?? "General"}
              {row.original.plotName ? ` / ${row.original.plotName}` : ""}
            </p>
            <p className="text-muted-foreground">
              {row.original.cultivationCycleName ?? "Standalone operation"}
            </p>
          </div>
        ),
      },
      {
        id: "assignee",
        header: "Assignee",
        cell: ({ row }) => (
          <div className="text-xs">
            {row.original.assigneeName ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <UserCheck className="size-3.5 text-primary" />
                {row.original.assigneeName}
              </span>
            ) : (
              <Badge variant="outline" className="text-[11px]">
                Unassigned
              </Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "priority",
        header: "Priority",
        cell: ({ row }) => (
          <TaskPriorityBadge priority={row.original.priority} />
        ),
      },
      {
        accessorKey: "dueDate",
        header: "Deadline",
        cell: ({ row }) => (
          <div className="text-xs">
            <span
              className={`inline-flex items-center gap-1 ${
                row.original.isOverdue
                  ? "font-semibold text-destructive"
                  : "text-muted-foreground"
              }`}
            >
              <Calendar className="size-3" />
              {row.original.dueDate.slice(0, 10)}
            </span>
            {row.original.isOverdue && (
              <p className="inline-flex items-center gap-1 text-[11px] text-destructive">
                <AlertTriangle className="size-3" />
                Overdue
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <TaskStatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Link
              href={`/tasks/${row.original.id}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Eye className="size-4" />
              Open
            </Link>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <DataTable
      columns={columns}
      data={items}
      isLoading={loading}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
      searchPlaceholder="Search tasks by title, code, assignee..."
      emptyTitle="No operational tasks match these filters"
      emptyDescription="Create a field task and assign workers to track progress, proof uploads, and verification."
      serverPagination={{
        page: meta.page,
        limit: meta.limit,
        totalItems: meta.totalItems,
        totalPages: meta.totalPages,
        onPageChange: setPage,
        onLimitChange: (next) => {
          setLimit(next);
          setPage(1);
        },
      }}
      toolbarActions={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              if (val) {
                setStatusFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {TASK_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {formatTaskLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={priorityFilter}
            onValueChange={(val) => {
              if (val) {
                setPriorityFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              {TASK_PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>
                  {formatTaskLabel(p)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={categoryFilter}
            onValueChange={(val) => {
              if (val) {
                setCategoryFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {TASK_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {formatTaskLabel(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {farms.length > 0 && (
            <Select
              value={farmFilter}
              onValueChange={(val) => {
                if (val) {
                  setFarmFilter(val);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-36">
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

          {scope !== "my" && teamMembers.length > 0 && (
            <Select
              value={assigneeFilter}
              onValueChange={(val) => {
                if (val) {
                  setAssigneeFilter(val);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Workers</SelectItem>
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
              Create Task
            </Link>
          )}
        </div>
      }
    />
  );
}
