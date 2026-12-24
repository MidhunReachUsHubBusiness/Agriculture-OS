"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable } from "@/components/shared/data-table";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  SUPPLIER_CATEGORIES,
  SUPPLIER_PAYMENT_TERMS,
  SUPPLIER_STATUSES,
  formatInventoryLabel,
} from "@/modules/inventory/constants/inventory.constants";
import type { PaginationMeta } from "@/types";
import { supplierPayloadSchema } from "../schemas/purchasing.schema";
import type { SupplierDTO } from "../services/purchasing.service";

export function SuppliersView({
  initialItems,
  initialMeta,
  canManage,
}: {
  initialItems: SupplierDTO[];
  initialMeta: PaginationMeta;
  canManage: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupplierDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] =
    useState<SupplierDTO["category"]>("fertilizers");
  const [status, setStatus] = useState<SupplierDTO["status"]>("active");
  const [paymentTerms, setPaymentTerms] =
    useState<SupplierDTO["paymentTerms"]>("net_30");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [taxId, setTaxId] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [notes, setNotes] = useState("");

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

      try {
        const res = await apiFetch<SupplierDTO[]>(
          `/api/purchasing/suppliers?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load suppliers"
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
  }, [page, limit, debouncedSearch, categoryFilter, refreshTick]);

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setCategory("fertilizers");
    setStatus("active");
    setPaymentTerms("net_30");
    setContactName("");
    setEmail("");
    setPhone("");
    setTaxId("");
    setCity("");
    setCountry("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(s: SupplierDTO) {
    setEditing(s);
    setName(s.name);
    setCode(s.code);
    setCategory(s.category);
    setStatus(s.status);
    setPaymentTerms(s.paymentTerms);
    setContactName(s.contactName ?? "");
    setEmail(s.email ?? "");
    setPhone(s.phone ?? "");
    setTaxId(s.taxId ?? "");
    setCity(s.address?.city ?? "");
    setCountry(s.address?.country ?? "");
    setNotes(s.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave() {
    const parsed = supplierPayloadSchema.safeParse({
      name,
      code,
      category,
      status,
      paymentTerms,
      contactName,
      email,
      phone,
      taxId,
      address: { city, country },
      notes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid supplier fields");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await apiFetch(`/api/purchasing/suppliers/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(parsed.data),
        });
        toast.success("Supplier updated");
      } else {
        await apiFetch("/api/purchasing/suppliers", {
          method: "POST",
          body: JSON.stringify(parsed.data),
        });
        toast.success("Supplier registered");
      }
      setModalOpen(false);
      setRefreshTick((t) => t + 1);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save supplier"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/purchasing/suppliers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success("Supplier deleted");
      setDeleteTarget(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete supplier"
      );
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnDef<SupplierDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Supplier",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.code}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => (
          <Badge variant="outline" className="capitalize">
            {formatInventoryLabel(row.original.category)}
          </Badge>
        ),
      },
      {
        id: "contact",
        header: "Contact",
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground">
            <p className="font-medium text-foreground">
              {row.original.contactName ?? "—"}
            </p>
            <p>
              {row.original.email ?? "—"}
              {row.original.phone ? ` · ${row.original.phone}` : ""}
            </p>
          </div>
        ),
      },
      {
        id: "history",
        header: "Purchase History",
        cell: ({ row }) => (
          <div className="text-xs">
            <Link
              href={`/purchasing/orders?supplierId=${row.original.id}`}
              className="font-medium text-primary hover:underline"
            >
              {row.original.purchaseOrderCount} order(s)
            </Link>
            <p className="text-muted-foreground">
              Total: ${row.original.totalSpend.toLocaleString()}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "outstandingBalance",
        header: "Balance Due",
        cell: ({ row }) => (
          <span
            className={`font-semibold text-xs ${
              row.original.outstandingBalance > 0
                ? "text-amber-700 dark:text-amber-400"
                : "text-muted-foreground"
            }`}
          >
            ${row.original.outstandingBalance.toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "active"
                ? "default"
                : row.original.status === "blacklisted"
                  ? "destructive"
                  : "secondary"
            }
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          canManage ? (
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEdit(row.original)}
              >
                <Edit2 className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ) : null,
      },
    ],
    [canManage]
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
        searchPlaceholder="Search suppliers by name, code, contact..."
        emptyTitle="No suppliers registered yet"
        emptyDescription="Add seed, fertilizer, agrochemical, equipment, and packaging vendors."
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
              onValueChange={(v) => {
                if (v) {
                  setCategoryFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {SUPPLIER_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {formatInventoryLabel(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canManage && (
              <Button size="sm" onClick={openCreate}>
                <Plus className="size-4" />
                Register Supplier
              </Button>
            )}
          </div>
        }
      />

      <FormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? `Edit Supplier — ${editing.code}` : "Register Supplier"}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="sup-name" label="Supplier Name" required>
              <Input
                id="sup-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-code" label="Vendor Code" required>
              <Input
                id="sup-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SUP-AGRI-01"
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-cat" label="Category">
              <Select
                value={category}
                onValueChange={(v) => {
                  if (v) setCategory(v as SupplierDTO["category"]);
                }}
              >
                <SelectTrigger id="sup-cat">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPLIER_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {formatInventoryLabel(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-terms" label="Payment Terms">
              <Select
                value={paymentTerms}
                onValueChange={(v) => {
                  if (v) setPaymentTerms(v as SupplierDTO["paymentTerms"]);
                }}
              >
                <SelectTrigger id="sup-terms">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPLIER_PAYMENT_TERMS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {formatInventoryLabel(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-contact" label="Contact Person">
              <Input
                id="sup-contact"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-email" label="Email">
              <Input
                id="sup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-phone" label="Phone">
              <Input
                id="sup-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-status" label="Status">
              <Select
                value={status}
                onValueChange={(v) => {
                  if (v) setStatus(v as SupplierDTO["status"]);
                }}
              >
                <SelectTrigger id="sup-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPLIER_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {formatInventoryLabel(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-city" label="City">
              <Input
                id="sup-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="sup-tax" label="Tax ID">
              <Input
                id="sup-tax"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
              />
            </FormFieldWrapper>
          </div>
          <FormFieldWrapper id="sup-notes" label="Notes">
            <Textarea
              id="sup-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormFieldWrapper>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={busy}>
              {busy ? "Saving..." : "Save Supplier"}
            </Button>
          </div>
        </div>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Supplier"
        description={`Delete "${deleteTarget?.name ?? ""}"? Blocked if purchase orders or outstanding payables exist.`}
        confirmLabel="Delete Supplier"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDelete}
      />
    </>
  );
}
