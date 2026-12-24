"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { apiFetch } from "@/lib/utils/api-client";
import type { PaginationMeta } from "@/types";
import {
  TASK_HISTORY_EVENTS,
  formatTaskLabel,
} from "../constants/task.constants";
import type { TaskHistoryDTO } from "../services/task.service";

export function TaskTimelineView({
  initialItems,
  initialMeta,
}: {
  initialItems: TaskHistoryDTO[];
  initialMeta: PaginationMeta;
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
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
      });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (eventFilter !== "all") params.set("eventType", eventFilter);

      try {
        const res = await apiFetch<TaskHistoryDTO[]>(
          `/api/tasks/history?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load task timeline"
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
  }, [page, limit, debouncedSearch, eventFilter]);

  const columns: ColumnDef<TaskHistoryDTO>[] = useMemo(
    () => [
      {
        accessorKey: "occurredAt",
        header: "Timestamp",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.occurredAt.slice(0, 16).replace("T", " ")}
          </span>
        ),
      },
      {
        id: "task",
        header: "Field Task",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/tasks/${row.original.taskId}`}
              className="font-medium text-primary hover:underline"
            >
              {row.original.taskTitle}
            </Link>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.taskCode}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "eventType",
        header: "Event",
        cell: ({ row }) => (
          <Badge variant="outline" className="capitalize">
            {formatTaskLabel(row.original.eventType)}
          </Badge>
        ),
      },
      {
        id: "transition",
        header: "Status Change",
        cell: ({ row }) =>
          row.original.fromStatus || row.original.toStatus ? (
            <div className="inline-flex items-center gap-1.5 text-xs">
              <span className="capitalize text-muted-foreground">
                {row.original.fromStatus
                  ? formatTaskLabel(row.original.fromStatus)
                  : "—"}
              </span>
              <ArrowRight className="size-3 text-muted-foreground" />
              <span className="font-medium capitalize text-foreground">
                {row.original.toStatus
                  ? formatTaskLabel(row.original.toStatus)
                  : "—"}
              </span>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: "actorName",
        header: "Actor",
        cell: ({ row }) => (
          <span className="text-xs font-medium">{row.original.actorName}</span>
        ),
      },
      {
        accessorKey: "comment",
        header: "Audit Notes",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.comment ?? "—"}
          </span>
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
      searchPlaceholder="Search timeline by actor or audit note..."
      emptyTitle="No task events recorded yet"
      emptyDescription="Every task creation, assignment, status update, verification decision, and cultivation sync appears here."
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
        <Select
          value={eventFilter}
          onValueChange={(val) => {
            if (val) {
              setEventFilter(val);
              setPage(1);
            }
          }}
        >
          <SelectTrigger size="sm" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Event Types</SelectItem>
            {TASK_HISTORY_EVENTS.map((e) => (
              <SelectItem key={e} value={e}>
                {formatTaskLabel(e)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  );
}
