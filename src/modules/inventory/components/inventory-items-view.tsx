"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, Eye, FolderPlus, Plus } from "lucide-react";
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
import type { SupplierDTO } from "@/modules/purchasing/services/purchasing.service";
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import type { PaginationMeta } from "@/types";
import {
  INVENTORY_ITEM_GROUPS,
  formatInventoryLabel,
} from "../constants/inventory.constants";
import type {
  InventoryCategoryDTO,
  InventoryItemDTO,
} from "../services/inventory.service";
import {
  InventoryCategoryFormModal,
  InventoryItemForm,
} from "./item-form-modal";

export function InventoryItemsView({
  initialItems,
  initialMeta,
  categories: initialCategories,
  warehouses,
  suppliers,
  canManage,
}: {
  initialItems: InventoryItemDTO[];
  initialMeta: PaginationMeta;
  categories: InventoryCategoryDTO[];
  warehouses: Pick<WarehouseDTO, "id" | "name" | "code">[];
  suppliers: Pick<SupplierDTO, "id" | "name" | "code">[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [categories, setCategories] = useState(initialCategories);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [itemOpen, setItemOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);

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
      if (groupFilter !== "all") params.set("itemGroup", groupFilter);
      if (categoryFilter !== "all") params.set("categoryId", categoryFilter);

      try {
        const res = await apiFetch<InventoryItemDTO[]>(
          `/api/inventory/items?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load items"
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
  }, [page, limit, debouncedSearch, groupFilter, categoryFilter, refreshTick]);

  async function refreshCategories() {
    try {
      const res = await apiFetch<InventoryCategoryDTO[]>(
        "/api/inventory/categories"
      );
      setCategories(res.data);
    } catch {
      // Ignore silent refresh error
    }
  }

  const columns: ColumnDef<InventoryItemDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "SKU / Product",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/inventory/items/${row.original.id}`}
              className="font-medium text-foreground hover:text-primary hover:underline"
            >
              {row.original.name}
            </Link>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-mono">{row.original.sku}</span>
              {row.original.activeIngredient && (
                <span>· {row.original.activeIngredient}</span>
              )}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "categoryName",
        header: "Category / Group",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.categoryName}
            </p>
            <Badge variant="outline" className="mt-0.5 capitalize text-[11px]">
              {formatInventoryLabel(row.original.itemGroup)}
            </Badge>
          </div>
        ),
      },
      {
        id: "stock",
        header: "On Hand vs. Min",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-semibold text-foreground">
              {row.original.totalQuantityOnHand} {row.original.unit}
            </p>
            <p className="text-muted-foreground">
              Min: {row.original.minimumStockLevel} {row.original.unit} ·{" "}
              {row.original.batchCount} batch(es)
            </p>
            {row.original.isLowStock && (
              <Badge variant="destructive" className="mt-0.5 gap-1 text-[10px]">
                <AlertTriangle className="size-2.5" />
                Low Stock
              </Badge>
            )}
          </div>
        ),
      },
      {
        id: "valuation",
        header: "Unit Cost & Value",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.currency}{" "}
              {row.original.totalValuation.toLocaleString()}
            </p>
            <p className="text-muted-foreground">
              Avg: {row.original.averageUnitCost.toFixed(2)}/{row.original.unit}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={row.original.status === "active" ? "default" : "secondary"}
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
              href={`/inventory/items/${row.original.id}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Eye className="size-4" />
              Details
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
        searchPlaceholder="Search items by name, SKU, active ingredient..."
        emptyTitle="No inventory items registered"
        emptyDescription="Create an agricultural product category and register seeds, fertilizers, pesticides, tools, spare parts, or harvested goods."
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
              value={groupFilter}
              onValueChange={(val) => {
                if (val) {
                  setGroupFilter(val);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Product Groups</SelectItem>
                {INVENTORY_ITEM_GROUPS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {formatInventoryLabel(g)}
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
              <SelectTrigger size="sm" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canManage && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCatOpen(true)}
                >
                  <FolderPlus className="size-4" />
                  New Category
                </Button>
                <Button
                  size="sm"
                  disabled={categories.length === 0}
                  onClick={() => setItemOpen(true)}
                >
                  <Plus className="size-4" />
                  Register Item
                </Button>
              </>
            )}
          </div>
        }
      />

      <InventoryCategoryFormModal
        open={catOpen}
        onOpenChange={setCatOpen}
        onSuccess={() => {
          void refreshCategories();
          router.refresh();
        }}
      />

      <FormModal
        open={itemOpen}
        onOpenChange={setItemOpen}
        title="Register Inventory Item"
        description="Configure SKU, category, unit of measure, minimum reorder thresholds, and batch/expiry policy."
        size="xl"
      >
        <InventoryItemForm
          mode="create"
          categories={categories}
          warehouses={warehouses}
          suppliers={suppliers}
          onCancel={() => setItemOpen(false)}
          onSuccess={() => {
            setItemOpen(false);
            setRefreshTick((t) => t + 1);
            router.refresh();
          }}
        />
      </FormModal>
    </>
  );
}
