"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Droplets, Eye, Plus, Sprout } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { CROP_CATEGORIES, CROP_STATUSES } from "../constants/crop.constants";
import type { CropDTO } from "../services/crop.service";
import { CropForm } from "./crop-form";

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function CropCatalogueView({
  initialItems,
  initialMeta,
  canCreate,
}: {
  initialItems: CropDTO[];
  initialMeta: PaginationMeta;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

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
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);

      try {
        const res = await apiFetch<CropDTO[]>(`/api/crops?${params.toString()}`);
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load crop catalogue"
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
  }, [page, limit, debouncedSearch, categoryFilter, statusFilter, refreshTick]);

  const columns: ColumnDef<CropDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Crop",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/crops/${row.original.id}`}
              className="font-medium text-foreground hover:text-primary hover:underline"
            >
              {row.original.name}
            </Link>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono">{row.original.code}</span>
              {row.original.scientificName && (
                <span className="italic">· {row.original.scientificName}</span>
              )}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => (
          <Badge variant="outline" className="capitalize">
            {formatLabel(row.original.category)}
          </Badge>
        ),
      },
      {
        id: "agronomy",
        header: "Agronomy Baseline",
        cell: ({ row }) => {
          const cfg = row.original.configuration;
          return (
            <div className="text-xs text-muted-foreground space-y-0.5">
              <p className="font-medium text-foreground">
                {cfg.defaultDurationDays} days cycle
              </p>
              <p className="inline-flex items-center gap-1 capitalize">
                <Droplets className="size-3 text-primary" />
                {cfg.waterRequirementLevel} water
                {cfg.defaultYieldPerHectare != null
                  ? ` · ${cfg.defaultYieldPerHectare} ${cfg.yieldUnit}/ha`
                  : ""}
              </p>
            </div>
          );
        },
      },
      {
        id: "templates",
        header: "Varieties & Templates",
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {row.original.varietyCount}
            </span>{" "}
            varieties ·{" "}
            <span className="font-medium text-foreground">
              {row.original.templateCount}
            </span>{" "}
            lifecycle templates
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "active" ? "default" : "secondary"
            }
            className="capitalize"
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Link
              href={`/crops/${row.original.id}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Eye className="size-4" />
              Configure
            </Link>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={items}
        isLoading={loading}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search crops by name, code, or botanical name..."
        emptyTitle="No crops registered yet"
        emptyDescription="Add crops to configure agronomic profiles, varieties, and reusable lifecycle stage templates."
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
                {CROP_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {formatLabel(c)}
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
              <SelectTrigger size="sm" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {CROP_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {formatLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Link
              href="/crops/varieties"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Sprout className="size-4" />
              All Varieties
            </Link>

            {canCreate && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                Register Crop
              </Button>
            )}
          </div>
        }
      />

      <FormModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Register New Crop"
        description="Define a crop master entry, agronomic baseline, and growing characteristics."
        size="xl"
      >
        <CropForm
          mode="create"
          onCancel={() => setCreateOpen(false)}
          onSuccess={(crop) => {
            setCreateOpen(false);
            setRefreshTick((t) => t + 1);
            router.push(`/crops/${crop.id}`);
          }}
        />
      </FormModal>
    </>
  );
}
