"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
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
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import type { PaginationMeta } from "@/types";
import {
  INVENTORY_TRANSACTION_TYPES,
  formatInventoryLabel,
} from "../constants/inventory.constants";
import type {
  InventoryItemDTO,
  InventoryTransactionDTO,
} from "../services/inventory.service";

export function StockMovementsView({
  initialItems,
  initialMeta,
  items,
  warehouses,
}: {
  initialItems: InventoryTransactionDTO[];
  initialMeta: PaginationMeta;
  items: Pick<InventoryItemDTO, "id" | "name">[];
  warehouses: Pick<WarehouseDTO, "id" | "name">[];
}) {
  const [rows, setRows] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [itemFilter, setItemFilter] = useState("all");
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
      if (typeFilter !== "all") params.set("transactionType", typeFilter);
      if (warehouseFilter !== "all") params.set("warehouseId", warehouseFilter);
      if (itemFilter !== "all") params.set("itemId", itemFilter);

      try {
        const res = await apiFetch<InventoryTransactionDTO[]>(
          `/api/inventory/movements?${params.toString()}`
        );
        if (cancelled) return;
        setRows(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load movements"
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
  }, [page, limit, debouncedSearch, typeFilter, warehouseFilter, itemFilter]);

  const columns: ColumnDef<InventoryTransactionDTO>[] = useMemo(
    () => [
      {
        accessorKey: "performedAt",
        header: "Date / Code",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-mono font-medium">
              {row.original.transactionCode}
            </p>
            <p className="text-muted-foreground">
              {row.original.performedAt.slice(0, 16).replace("T", " ")}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "transactionType",
        header: "Transaction Type",
        cell: ({ row }) => (
          <Badge variant="outline" className="capitalize">
            {formatInventoryLabel(row.original.transactionType)}
          </Badge>
        ),
      },
      {
        accessorKey: "itemName",
        header: "Item & Batch",
        cell: ({ row }) => (
          <div className="text-xs">
            <Link
              href={`/inventory/items/${row.original.itemId}`}
              className="font-medium text-primary hover:underline"
            >
              {row.original.itemName}
            </Link>
            <p className="font-mono text-muted-foreground">
              {row.original.itemSku} · {row.original.batchNumber}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "warehouseName",
        header: "Warehouse",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.warehouseName}
            {row.original.targetWarehouseName
              ? ` → ${row.original.targetWarehouseName}`
              : ""}
          </span>
        ),
      },
      {
        accessorKey: "quantityDelta",
        header: "Qty & Balance",
        cell: ({ row }) => (
          <div className="text-xs">
            <p
              className={`font-semibold ${
                row.original.quantityDelta >= 0
                  ? "text-primary"
                  : "text-destructive"
              }`}
            >
              {row.original.quantityDelta >= 0 ? "+" : ""}
              {row.original.quantityDelta} {row.original.unit}
            </p>
            <p className="text-muted-foreground">
              {row.original.balanceBefore} → {row.original.balanceAfter}
            </p>
          </div>
        ),
      },
      {
        id: "context",
        header: "Reference / Cycle",
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground max-w-xs">
            {row.original.cultivationCycleName && (
              <Link
                href={`/cultivation/${row.original.cultivationCycleId}`}
                className="block font-medium text-primary hover:underline"
              >
                Cycle: {row.original.cultivationCycleName}
              </Link>
            )}
            <p className="truncate">
              {row.original.reason ?? row.original.referenceCode ?? "—"}
            </p>
            <p>By {row.original.performedByName}</p>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      isLoading={loading}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
      searchPlaceholder="Search transaction code, reference, reason..."
      emptyTitle="No inventory movements posted yet"
      emptyDescription="Every stock-in, stock-out, transfer, goods receipt, and cultivation usage creates an immutable audit record here."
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
            value={typeFilter}
            onValueChange={(v) => {
              if (v) {
                setTypeFilter(v);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Transaction Types</SelectItem>
              {INVENTORY_TRANSACTION_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {formatInventoryLabel(t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={warehouseFilter}
            onValueChange={(v) => {
              if (v) {
                setWarehouseFilter(v);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Warehouses</SelectItem>
              {warehouses.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  {w.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={itemFilter}
            onValueChange={(v) => {
              if (v) {
                setItemFilter(v);
                setPage(1);
              }
            }}
          >
            <SelectTrigger size="sm" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All SKUs</SelectItem>
              {items.map((it) => (
                <SelectItem key={it.id} value={it.id}>
                  {it.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    />
  );
}
