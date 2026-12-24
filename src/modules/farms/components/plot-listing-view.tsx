"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Plus } from "lucide-react";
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
import type { PaginationMeta } from "@/types";
import { PLOT_STATUSES, SOIL_TYPES } from "../constants/farm.constants";
import type { FarmOptionDTO } from "../services/farm.service";
import type { PlotDirectoryItemDTO } from "../services/plot.service";

export function PlotListingView({
  initialItems,
  initialMeta,
  farms,
  canCreate,
}: {
  initialItems: PlotDirectoryItemDTO[];
  initialMeta: PaginationMeta;
  farms: FarmOptionDTO[];
  canCreate: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [farmFilter, setFarmFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [soilFilter, setSoilFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const lastRequestKey = useRef(
    JSON.stringify([initialMeta.page, initialMeta.limit, "", "all", "all", "all"])
  );

  const debouncedSearch = useDebounce(search, 300);
  const requestKey = JSON.stringify([
    page,
    limit,
    debouncedSearch.trim(),
    farmFilter,
    statusFilter,
    soilFilter,
  ]);

  useEffect(() => {
    if (lastRequestKey.current === requestKey) return;
    lastRequestKey.current = requestKey;

    let cancelled = false;
    async function load() {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (farmFilter !== "all") params.set("farmId", farmFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (soilFilter !== "all") params.set("soilType", soilFilter);

      try {
        const res = await apiFetch<PlotDirectoryItemDTO[]>(
          `/api/plots?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load plots"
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
  }, [page, limit, debouncedSearch, farmFilter, statusFilter, soilFilter, requestKey]);

  const columns: ColumnDef<PlotDirectoryItemDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Plot",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/farms/plots/${row.original.id}`}
              className="font-medium text-foreground hover:text-primary hover:underline"
            >
              {row.original.name}
            </Link>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.code}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "farmName",
        header: "Parent Farm",
        cell: ({ row }) => (
          <Link
            href={`/farms/${row.original.farmId}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            {row.original.farmName}
          </Link>
        ),
      },
      {
        accessorKey: "areaHectares",
        header: "Area",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.area.value} {row.original.area.unit} ({row.original.areaHectares}{" "}
            ha)
          </span>
        ),
      },
      {
        accessorKey: "soilType",
        header: "Soil & Irrigation",
        cell: ({ row }) => (
          <span className="text-xs capitalize text-muted-foreground">
            {row.original.soilType.replace("_", " ")} ·{" "}
            {row.original.irrigationType.replace("_", " ")}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "cultivated"
                ? "default"
                : row.original.status === "available"
                  ? "secondary"
                  : "outline"
            }
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Link
              href={`/farms/plots/${row.original.id}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Eye className="size-3.5" />
              Details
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
      searchPlaceholder="Search plots by name or code..."
      emptyTitle="No plots found"
      emptyDescription="Register plots inside a farm to track soil types, irrigation, GPS boundaries, and utilization history."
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
              <SelectTrigger
                size="sm"
                className="w-40"
                aria-label="Filter plots by farm"
              >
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
            value={statusFilter}
            onValueChange={(val) => {
              if (val) {
                setStatusFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-32"
              aria-label="Filter plots by status"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {PLOT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={soilFilter}
            onValueChange={(val) => {
              if (val) {
                setSoilFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-32"
              aria-label="Filter plots by soil type"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Soils</SelectItem>
              {SOIL_TYPES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.replace("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {canCreate && (
            <Link
              href="/farms/plots/new"
              className={buttonVariants({ size: "sm" })}
            >
              <Plus className="size-4" />
              New Plot
            </Link>
          )}
        </div>
      }
    />
  );
}
