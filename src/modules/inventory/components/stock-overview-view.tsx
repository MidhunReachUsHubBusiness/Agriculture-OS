"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeftRight, ArrowUpDown } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { formatInventoryLabel } from "../constants/inventory.constants";
import type {
  InventoryBatchDTO,
  InventoryItemDTO,
} from "../services/inventory.service";
import { StockMovementModal, StockTransferModal } from "./stock-action-modals";

export function StockOverviewView({
  initialBatches,
  initialMeta,
  items,
  warehouses,
  canManage,
}: {
  initialBatches: InventoryBatchDTO[];
  initialMeta: PaginationMeta;
  items: InventoryItemDTO[];
  warehouses: Pick<WarehouseDTO, "id" | "name" | "code">[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [batches, setBatches] = useState(initialBatches);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [itemFilter, setItemFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [moveOpen, setMoveOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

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
      if (warehouseFilter !== "all") params.set("warehouseId", warehouseFilter);
      if (itemFilter !== "all") params.set("itemId", itemFilter);

      try {
        const res = await apiFetch<InventoryBatchDTO[]>(
          `/api/inventory/batches?${params.toString()}`
        );
        if (cancelled) return;
        setBatches(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load batches"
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
  }, [page, limit, debouncedSearch, warehouseFilter, itemFilter, refreshTick]);

  const columns: ColumnDef<InventoryBatchDTO>[] = useMemo(
    () => [
      {
        accessorKey: "batchNumber",
        header: "Batch / Lot",
        cell: ({ row }) => (
          <div>
            <p className="font-mono text-xs font-semibold">
              {row.original.batchNumber}
            </p>
            <p className="text-xs text-muted-foreground">
              Rec: {row.original.receivedAt.slice(0, 10)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "itemName",
        header: "Item",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/inventory/items/${row.original.itemId}`}
              className="font-medium text-primary hover:underline"
            >
              {row.original.itemName}
            </Link>
            <p className="text-xs text-muted-foreground">
              {row.original.itemSku} ·{" "}
              {formatInventoryLabel(row.original.itemGroup)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "warehouseName",
        header: "Warehouse",
      },
      {
        accessorKey: "quantityOnHand",
        header: "On Hand",
        cell: ({ row }) => (
          <span className="font-semibold">
            {row.original.quantityOnHand} {row.original.unit}
          </span>
        ),
      },
      {
        accessorKey: "valuation",
        header: "Valuation",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium">
              ${row.original.valuation.toLocaleString()}
            </p>
            <p className="text-muted-foreground">
              @${row.original.unitCost.toFixed(2)}/{row.original.unit}
            </p>
          </div>
        ),
      },
      {
        id: "expiry",
        header: "Expiry",
        cell: ({ row }) =>
          row.original.expiryDate ? (
            <Badge
              variant={
                row.original.isExpired
                  ? "destructive"
                  : row.original.daysUntilExpiry != null &&
                      row.original.daysUntilExpiry <= 60
                    ? "secondary"
                    : "outline"
              }
            >
              {row.original.expiryDate.slice(0, 10)}
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">No Expiry</span>
          ),
      },
    ],
    []
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={batches}
        isLoading={loading}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search batch number or lot..."
        emptyTitle="No stocked inventory batches found"
        emptyDescription="Post stock-in movements or receive purchase orders to track batch quantities and expiry dates."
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
              value={warehouseFilter}
              onValueChange={(v) => {
                if (v) {
                  setWarehouseFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-40">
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

            {canManage && items.length > 0 && warehouses.length > 0 && (
              <>
                <Button size="sm" onClick={() => setMoveOpen(true)}>
                  <ArrowUpDown className="size-4" />
                  Stock In / Out / Adjust
                </Button>
                {warehouses.length > 1 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTransferOpen(true)}
                  >
                    <ArrowLeftRight className="size-4" />
                    Transfer
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <StockMovementModal
        open={moveOpen}
        onOpenChange={setMoveOpen}
        items={items}
        warehouses={warehouses}
        batches={batches}
        onSuccess={() => {
          setRefreshTick((t) => t + 1);
          router.refresh();
        }}
      />

      <StockTransferModal
        open={transferOpen}
        onOpenChange={setTransferOpen}
        items={items}
        warehouses={warehouses}
        batches={batches}
        onSuccess={() => {
          setRefreshTick((t) => t + 1);
          router.refresh();
        }}
      />
    </>
  );
}
