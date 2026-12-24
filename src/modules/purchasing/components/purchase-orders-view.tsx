"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDebounce } from "@/hooks/use-debounce";
import { apiFetch } from "@/lib/utils/api-client";
import {
  PURCHASE_ORDER_STATUSES,
  formatInventoryLabel,
} from "@/modules/inventory/constants/inventory.constants";
import type { InventoryItemDTO } from "@/modules/inventory/services/inventory.service";
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import type { PaginationMeta } from "@/types";
import { purchaseOrderPayloadSchema } from "../schemas/purchasing.schema";
import type {
  PurchaseOrderDTO,
  SupplierDTO,
} from "../services/purchasing.service";

interface DraftLineItem {
  itemId: string;
  orderedQuantity: string;
  unitPrice: string;
}

export function PurchaseOrdersView({
  initialItems,
  initialMeta,
  suppliers,
  warehouses,
  inventoryItems,
  canManage,
  defaultItemId,
  defaultSupplierFilter,
}: {
  initialItems: PurchaseOrderDTO[];
  initialMeta: PaginationMeta;
  suppliers: SupplierDTO[];
  warehouses: Pick<WarehouseDTO, "id" | "name" | "code">[];
  inventoryItems: InventoryItemDTO[];
  canManage: boolean;
  defaultItemId?: string;
  defaultSupplierFilter?: string;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [docTypeFilter, setDocTypeFilter] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState(
    defaultSupplierFilter ?? "all"
  );
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const preselectedItem = inventoryItems.find((i) => i.id === defaultItemId);
  const [createOpen, setCreateOpen] = useState(Boolean(defaultItemId));
  const [docType, setDocType] = useState<"requisition" | "purchase_order">(
    "purchase_order"
  );
  const [initialStatus, setInitialStatus] = useState<
    "draft" | "requisition_pending" | "ordered"
  >("ordered");
  const [orderNumber, setOrderNumber] = useState(() => {
    const stamp = Date.now().toString(36).toUpperCase().slice(-5);
    return `PO-${new Date().getFullYear()}-${stamp}`;
  });
  const [supplierId, setSupplierId] = useState(
    preselectedItem?.preferredSupplierId ?? suppliers[0]?.id ?? ""
  );
  const [warehouseId, setWarehouseId] = useState(
    preselectedItem?.defaultWarehouseId ?? warehouses[0]?.id ?? ""
  );
  const [orderDate, setOrderDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [taxAmount, setTaxAmount] = useState("0");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DraftLineItem[]>(() => [
    {
      itemId: preselectedItem?.id ?? inventoryItems[0]?.id ?? "",
      orderedQuantity: String(preselectedItem?.reorderQuantity || 50),
      unitPrice: String(preselectedItem?.standardUnitCost ?? 0),
    },
  ]);
  const [saving, setSaving] = useState(false);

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
      if (docTypeFilter !== "all") params.set("documentType", docTypeFilter);
      if (supplierFilter !== "all") params.set("supplierId", supplierFilter);

      try {
        const res = await apiFetch<PurchaseOrderDTO[]>(
          `/api/purchasing/orders?${params.toString()}`
        );
        if (cancelled) return;
        setOrders(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load purchase orders"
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
    page,
    limit,
    debouncedSearch,
    statusFilter,
    docTypeFilter,
    supplierFilter,
    refreshTick,
  ]);

  async function handleCreate() {
    const parsed = purchaseOrderPayloadSchema.safeParse({
      orderNumber,
      documentType: docType,
      initialStatus:
        docType === "requisition" ? "requisition_pending" : initialStatus,
      supplierId,
      warehouseId,
      orderDate,
      expectedDeliveryDate: expectedDeliveryDate || null,
      taxAmount: Number(taxAmount) || 0,
      items: lines.map((l) => ({
        itemId: l.itemId,
        orderedQuantity: Number(l.orderedQuantity),
        unitPrice: Number(l.unitPrice),
      })),
      notes,
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid order details");
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch<PurchaseOrderDTO>("/api/purchasing/orders", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      toast.success(
        docType === "requisition"
          ? "Purchase requisition submitted for approval"
          : "Purchase order created"
      );
      setCreateOpen(false);
      setRefreshTick((t) => t + 1);
      router.push(`/purchasing/orders/${res.data.id}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create purchase order"
      );
    } finally {
      setSaving(false);
    }
  }

  const columns: ColumnDef<PurchaseOrderDTO>[] = useMemo(
    () => [
      {
        accessorKey: "orderNumber",
        header: "Order #",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/purchasing/orders/${row.original.id}`}
              className="font-mono text-xs font-semibold text-primary hover:underline"
            >
              {row.original.orderNumber}
            </Link>
            <p className="text-xs capitalize text-muted-foreground">
              {formatInventoryLabel(row.original.documentType)} ·{" "}
              {row.original.orderDate.slice(0, 10)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "supplierName",
        header: "Supplier & Warehouse",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.supplierName}
            </p>
            <p className="text-muted-foreground">
              Deliver to: {row.original.warehouseName}
            </p>
          </div>
        ),
      },
      {
        id: "items",
        header: "Lines & Total",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-semibold text-foreground">
              ${row.original.totalAmount.toLocaleString()}
            </p>
            <p className="text-muted-foreground">
              {row.original.items.length} item line(s)
            </p>
          </div>
        ),
      },
      {
        accessorKey: "invoiceStatus",
        header: "Billing / Paid",
        cell: ({ row }) => (
          <div className="text-xs">
            <Badge variant="outline" className="capitalize text-[11px]">
              {formatInventoryLabel(row.original.invoiceStatus)}
            </Badge>
            <p className="text-muted-foreground mt-0.5">
              Paid: ${row.original.paidAmount.toLocaleString()}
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
              row.original.status === "received" ||
              row.original.status === "closed"
                ? "default"
                : row.original.status === "cancelled"
                  ? "destructive"
                  : "secondary"
            }
            className="capitalize"
          >
            {formatInventoryLabel(row.original.status)}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Link
              href={`/purchasing/orders/${row.original.id}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Eye className="size-4" />
              Manage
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
        data={orders}
        isLoading={loading}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search order number or requester..."
        emptyTitle="No purchase orders or requisitions found"
        emptyDescription="Create a purchase requisition or purchase order to procure agricultural inputs from suppliers."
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
              value={docTypeFilter}
              onValueChange={(v) => {
                if (v) {
                  setDocTypeFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Requisitions & POs</SelectItem>
                <SelectItem value="requisition">Requisitions Only</SelectItem>
                <SelectItem value="purchase_order">Purchase Orders</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                if (v) {
                  setStatusFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {PURCHASE_ORDER_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {formatInventoryLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={supplierFilter}
              onValueChange={(v) => {
                if (v) {
                  setSupplierFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Suppliers</SelectItem>
                {suppliers.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canManage &&
              suppliers.length > 0 &&
              warehouses.length > 0 &&
              inventoryItems.length > 0 && (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="size-4" />
                  New Requisition / PO
                </Button>
              )}
          </div>
        }
      />

      <FormModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create Purchase Requisition / Order"
        description="Raise an approval requisition or issue a confirmed purchase order for warehouse receiving."
        size="xl"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <FormFieldWrapper id="po-type" label="Document Type">
              <Select
                value={docType}
                onValueChange={(v) => {
                  if (v === "requisition" || v === "purchase_order") {
                    setDocType(v);
                  }
                }}
              >
                <SelectTrigger id="po-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="purchase_order">Purchase Order</SelectItem>
                  <SelectItem value="requisition">
                    Purchase Requisition (Needs Approval)
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="po-num" label="Order Number" required>
              <Input
                id="po-num"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
              />
            </FormFieldWrapper>

            {docType === "purchase_order" && (
              <FormFieldWrapper id="po-init" label="Initial Status">
                <Select
                  value={initialStatus}
                  onValueChange={(v) => {
                    if (v === "draft" || v === "ordered") setInitialStatus(v);
                  }}
                >
                  <SelectTrigger id="po-init">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ordered">Ordered (Ready to Receive)</SelectItem>
                    <SelectItem value="draft">Save Draft</SelectItem>
                  </SelectContent>
                </Select>
              </FormFieldWrapper>
            )}

            <FormFieldWrapper id="po-sup" label="Supplier" required>
              <Select
                value={supplierId}
                onValueChange={(v) => {
                  if (v) setSupplierId(v);
                }}
              >
                <SelectTrigger id="po-sup">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="po-wh" label="Receiving Warehouse" required>
              <Select
                value={warehouseId}
                onValueChange={(v) => {
                  if (v) setWarehouseId(v);
                }}
              >
                <SelectTrigger id="po-wh">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="po-date" label="Order Date" required>
              <Input
                id="po-date"
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="po-exp" label="Expected Delivery">
              <Input
                id="po-exp"
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="po-tax" label="Tax / Freight Amount">
              <Input
                id="po-tax"
                type="number"
                step="0.01"
                min="0"
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
              />
            </FormFieldWrapper>
          </div>

          <div className="rounded-lg border p-3 space-y-3 bg-muted/20">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Line Items</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    {
                      itemId: inventoryItems[0]?.id ?? "",
                      orderedQuantity: "10",
                      unitPrice: String(
                        inventoryItems[0]?.standardUnitCost ?? 0
                      ),
                    },
                  ])
                }
              >
                <Plus className="size-3.5" />
                Add Line
              </Button>
            </div>

            {lines.map((line, idx) => (
              <div
                key={`po-line-${idx}`}
                className="grid gap-2 sm:grid-cols-4 items-end rounded border bg-card p-2"
              >
                <div className="sm:col-span-2">
                  <FormFieldWrapper id={`po-l-item-${idx}`} label="SKU Item">
                    <Select
                      value={line.itemId}
                      onValueChange={(v) => {
                        if (v) {
                          const found = inventoryItems.find((i) => i.id === v);
                          setLines((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    itemId: v,
                                    unitPrice: found
                                      ? String(found.standardUnitCost)
                                      : row.unitPrice,
                                  }
                                : row
                            )
                          );
                        }
                      }}
                    >
                      <SelectTrigger id={`po-l-item-${idx}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {inventoryItems.map((it) => (
                          <SelectItem key={it.id} value={it.id}>
                            {it.name} ({it.sku} · {it.unit})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormFieldWrapper>
                </div>

                <FormFieldWrapper id={`po-l-qty-${idx}`} label="Quantity">
                  <Input
                    id={`po-l-qty-${idx}`}
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={line.orderedQuantity}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, orderedQuantity: e.target.value }
                            : row
                        )
                      )
                    }
                  />
                </FormFieldWrapper>

                <div className="flex items-end gap-1">
                  <div className="flex-1">
                    <FormFieldWrapper
                      id={`po-l-price-${idx}`}
                      label="Unit Price"
                    >
                      <Input
                        id={`po-l-price-${idx}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.unitPrice}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, unitPrice: e.target.value }
                                : row
                            )
                          )
                        }
                      />
                    </FormFieldWrapper>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={lines.length <= 1}
                    className="text-destructive hover:text-destructive"
                    onClick={() =>
                      setLines((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <FormFieldWrapper id="po-notes" label="Terms & Notes">
            <Textarea
              id="po-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormFieldWrapper>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={saving}>
              {saving ? "Submitting..." : "Create Purchase Order"}
            </Button>
          </div>
        </div>
      </FormModal>
    </>
  );
}
