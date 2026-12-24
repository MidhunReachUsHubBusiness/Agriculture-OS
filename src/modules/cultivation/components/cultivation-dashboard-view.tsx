"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Calendar, Eye, GitBranch, Plus } from "lucide-react";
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
import type { CropDTO } from "@/modules/crops/services/crop.service";
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import type { PaginationMeta } from "@/types";
import { CULTIVATION_STATUSES } from "../constants/cultivation.constants";
import type { CultivationCycleDTO } from "../services/cultivation.service";

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function CultivationDashboardView({
  initialItems,
  initialMeta,
  farms,
  crops,
  canManage,
}: {
  initialItems: CultivationCycleDTO[];
  initialMeta: PaginationMeta;
  farms: Pick<FarmDTO, "id" | "name">[];
  crops: Pick<CropDTO, "id" | "name">[];
  canManage: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [farmFilter, setFarmFilter] = useState("all");
  const [cropFilter, setCropFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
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
      if (farmFilter !== "all") params.set("farmId", farmFilter);
      if (cropFilter !== "all") params.set("cropId", cropFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);

      try {
        const res = await apiFetch<CultivationCycleDTO[]>(
          `/api/cultivation?${params.toString()}`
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
              : "Failed to load cultivation cycles"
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
  }, [page, limit, debouncedSearch, farmFilter, cropFilter, statusFilter]);

  const columns: ColumnDef<CultivationCycleDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Cultivation Cycle",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/cultivation/${row.original.id}`}
              className="font-medium text-foreground hover:text-primary hover:underline"
            >
              {row.original.name}
            </Link>
            <div className="text-xs text-muted-foreground">
              <span className="font-mono">{row.original.code}</span>
              {row.original.seasonLabel ? ` · ${row.original.seasonLabel}` : ""}
            </div>
          </div>
        ),
      },
      {
        id: "location",
        header: "Farm & Plot",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.farmName}
            </p>
            <p className="text-muted-foreground">
              {row.original.plotName} · {row.original.cultivatedAreaHectares} ha
            </p>
          </div>
        ),
      },
      {
        id: "crop",
        header: "Crop & Variety",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.cropName}
            </p>
            <p className="text-muted-foreground">
              {row.original.varietyName ?? "Standard cultivar"}
            </p>
          </div>
        ),
      },
      {
        id: "lifecycle",
        header: "Lifecycle Progress",
        cell: ({ row }) => {
          const { completed, total, activeStageName } =
            row.original.stageProgress;
          const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
          return (
            <div className="w-40 space-y-1 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="truncate font-medium text-foreground">
                  {activeStageName ?? `${completed}/${total} done`}
                </span>
                <span>{pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        },
      },
      {
        id: "schedule",
        header: "Harvest Window",
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground">
            <p className="inline-flex items-center gap-1 text-foreground">
              <Calendar className="size-3 text-primary" />
              {row.original.startDate.slice(0, 10)} →{" "}
              {row.original.expectedHarvestDate.slice(0, 10)}
            </p>
            <p>
              Target: {row.original.expectedYield.quantity}{" "}
              {row.original.expectedYield.unit}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "active" ||
              row.original.status === "harvest_ready"
                ? "default"
                : row.original.status === "cancelled"
                  ? "destructive"
                  : "secondary"
            }
            className="capitalize"
          >
            {formatLabel(row.original.status)}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Link
              href={`/cultivation/${row.original.id}/timeline`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              title="Lifecycle Timeline"
            >
              <GitBranch className="size-4" />
            </Link>
            <Link
              href={`/cultivation/${row.original.id}`}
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
      searchPlaceholder="Search cycles by name, code, or season..."
      emptyTitle="No cultivation cycles found"
      emptyDescription="Schedule a cultivation cycle to assign crops to plots, generate lifecycle stages, and log field activities."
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

          <Select
            value={cropFilter}
            onValueChange={(val) => {
              if (val) {
                setCropFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Crops</SelectItem>
              {crops.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(val) => {
              if (val) {
                setStatusFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {CULTIVATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {formatLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {canManage && (
            <Link
              href="/cultivation/new"
              className={buttonVariants({ size: "sm" })}
            >
              <Plus className="size-4" />
              New Cycle
            </Link>
          )}
        </div>
      }
    />
  );
}
