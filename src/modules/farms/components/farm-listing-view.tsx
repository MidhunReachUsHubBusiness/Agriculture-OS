"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, MapPin, Plus } from "lucide-react";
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
import type { FarmDTO } from "../services/farm.service";

export function FarmListingView({
  initialItems,
  initialMeta,
  canCreate,
}: {
  initialItems: FarmDTO[];
  initialMeta: PaginationMeta;
  canCreate: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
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
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter !== "all") params.set("farmType", typeFilter);

      try {
        const res = await apiFetch<FarmDTO[]>(`/api/farms?${params.toString()}`);
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load farms"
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
  }, [page, limit, debouncedSearch, statusFilter, typeFilter]);

  const columns: ColumnDef<FarmDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Farm",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/farms/${row.original.id}`}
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
        accessorKey: "farmType",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant="secondary" className="capitalize">
            {row.original.farmType}
          </Badge>
        ),
      },
      {
        accessorKey: "totalAreaHectares",
        header: "Area / Plots",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.totalArea.value} {row.original.totalArea.unit}
            </p>
            <p className="text-muted-foreground">
              {row.original.plotCount} plots ({row.original.allocatedPlotHectares}{" "}
              ha allocated)
            </p>
          </div>
        ),
      },
      {
        accessorKey: "managerName",
        header: "Farm Manager",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.managerName ?? "Unassigned"}
          </span>
        ),
      },
      {
        id: "location",
        header: "Location",
        cell: ({ row }) => {
          const loc = row.original.location;
          const label = [loc.city, loc.state, loc.country]
            .filter(Boolean)
            .join(", ");
          return (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5 text-primary" />
              {label || "Not set"}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "active"
                ? "default"
                : row.original.status === "archived"
                  ? "destructive"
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
              href={`/farms/${row.original.id}`}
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
      searchPlaceholder="Search farms by name, code, city..."
      emptyTitle="No farms found"
      emptyDescription="Register a farm property to subdivide land plots, track soil health, and manage water sources."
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
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="fallow">Fallow</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={typeFilter}
            onValueChange={(val) => {
              if (val) {
                setTypeFilter(val);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="crop">Crop</SelectItem>
              <SelectItem value="horticulture">Horticulture</SelectItem>
              <SelectItem value="greenhouse">Greenhouse</SelectItem>
              <SelectItem value="orchard">Orchard</SelectItem>
              <SelectItem value="mixed">Mixed</SelectItem>
              <SelectItem value="livestock">Livestock</SelectItem>
            </SelectContent>
          </Select>

          {canCreate && (
            <Link
              href="/farms/new"
              className={buttonVariants({ size: "sm" })}
            >
              <Plus className="size-4" />
              New Farm
            </Link>
          )}
        </div>
      }
    />
  );
}
