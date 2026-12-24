"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { buttonVariants } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";
import { apiFetch } from "@/lib/utils/api-client";
import type { PaginationMeta } from "@/types";
import type {
  GoodsReceiptDTO,
  PurchaseOrderDTO,
} from "../services/purchasing.service";

export function GoodsReceiptsView({
  initialItems,
  initialMeta,
  receivableOrders,
  canManage,
}: {
  initialItems: GoodsReceiptDTO[];
  initialMeta: PaginationMeta;
  receivableOrders: PurchaseOrderDTO[];
  canManage: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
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

      try {
        const res = await apiFetch<GoodsReceiptDTO[]>(
          `/api/purchasing/receipts?${params.toString()}`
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
              : "Failed to load goods receipts"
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
  }, [page, limit, debouncedSearch]);

  const columns: ColumnDef<GoodsReceiptDTO>[] = useMemo(
    () => [
      {
        accessorKey: "receiptNumber",
        header: "Receipt #",
        cell: ({ row }) => (
          <div>
            <p className="font-mono text-xs font-semibold">
              {row.original.receiptNumber}
            </p>
            <p className="text-xs text-muted-foreground">
              {row.original.receivedDate.slice(0, 10)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "orderNumber",
        header: "Purchase Order",
        cell: ({ row }) => (
          <Link
            href={`/purchasing/orders/${row.original.purchaseOrderId}`}
            className="font-mono text-xs font-medium text-primary hover:underline"
          >
            {row.original.orderNumber}
          </Link>
        ),
      },
      {
        id: "source",
        header: "Supplier & Warehouse",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.supplierName}
            </p>
            <p className="text-muted-foreground">
              Into: {row.original.warehouseName}
            </p>
          </div>
        ),
      },
      {
        id: "batches",
        header: "Received Batches",
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground space-y-0.5">
            {row.original.items.map((l, idx) => (
              <p key={idx}>
                {l.itemNameSnapshot}: {l.quantityReceived} ({l.batchNumber})
              </p>
            ))}
          </div>
        ),
      },
      {
        accessorKey: "totalReceivedValue",
        header: "Value",
        cell: ({ row }) => (
          <span className="font-semibold text-xs">
            ${row.original.totalReceivedValue.toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "receivedByName",
        header: "Received By",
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
      searchPlaceholder="Search receipt number or delivery note..."
      emptyTitle="No goods receipts posted yet"
      emptyDescription="Receive ordered purchase orders into warehouses to generate batch-tracked goods receipts."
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
        canManage && receivableOrders.length > 0 ? (
          <Link
            href={`/purchasing/orders/${receivableOrders[0].id}`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus className="size-4" />
            Receive Pending PO ({receivableOrders[0].orderNumber})
          </Link>
        ) : undefined
      }
    />
  );
}
