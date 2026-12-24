"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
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
import type { PaginationMeta } from "@/types";
import { YIELD_UNITS } from "../constants/crop.constants";
import {
  cropVarietyPayloadSchema,
  type CropVarietyPayloadInput,
} from "../schemas/crop.schema";
import type { CropDTO, CropVarietyDTO } from "../services/crop.service";

export function CropVarietyForm({
  crops,
  fixedCropId,
  initialVariety,
  onSuccess,
  onCancel,
}: {
  crops: Pick<CropDTO, "id" | "name" | "code">[];
  fixedCropId?: string;
  initialVariety?: CropVarietyDTO;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CropVarietyPayloadInput>({
    resolver: zodResolver(
      cropVarietyPayloadSchema
    ) as unknown as Resolver<CropVarietyPayloadInput>,
    defaultValues: initialVariety
      ? {
          cropId: initialVariety.cropId,
          name: initialVariety.name,
          code: initialVariety.code,
          maturityDays: initialVariety.maturityDays,
          expectedYieldPerHectare: initialVariety.expectedYieldPerHectare,
          yieldUnit: initialVariety.yieldUnit,
          seedRatePerHectareKg: initialVariety.seedRatePerHectareKg,
          diseaseResistance: initialVariety.diseaseResistance ?? "",
          qualityTraits: initialVariety.qualityTraits ?? "",
          status: initialVariety.status,
          notes: initialVariety.notes ?? "",
        }
      : {
          cropId: fixedCropId ?? crops[0]?.id ?? "",
          name: "",
          code: "",
          maturityDays: 110,
          expectedYieldPerHectare: null,
          yieldUnit: "tonnes",
          seedRatePerHectareKg: null,
          diseaseResistance: "",
          qualityTraits: "",
          status: "active",
          notes: "",
        },
  });

  const cropId = useWatch({ control, name: "cropId" });
  const yieldUnit = useWatch({ control, name: "yieldUnit" });
  const status = useWatch({ control, name: "status" });

  async function onSubmit(values: CropVarietyPayloadInput) {
    try {
      if (initialVariety) {
        await apiFetch(`/api/crop-varieties/${initialVariety.id}`, {
          method: "PATCH",
          body: JSON.stringify(values),
        });
        toast.success("Crop variety updated");
      } else {
        await apiFetch("/api/crop-varieties", {
          method: "POST",
          body: JSON.stringify(values),
        });
        toast.success("Crop variety added");
      }
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save crop variety"
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {!fixedCropId && (
          <FormFieldWrapper id="variety-crop" label="Crop" required error={errors.cropId?.message}>
            <Select
              value={cropId}
              onValueChange={(val) => {
                if (val) setValue("cropId", val, { shouldValidate: true });
              }}
              disabled={Boolean(initialVariety)}
            >
              <SelectTrigger id="variety-crop">
                <SelectValue placeholder="Select crop" />
              </SelectTrigger>
              <SelectContent>
                {crops.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
        )}

        <FormFieldWrapper id="variety-name" label="Variety Name" required error={errors.name?.message}>
          <Input id="variety-name" placeholder="e.g., Roma VF" {...register("name")} />
        </FormFieldWrapper>
        <FormFieldWrapper id="variety-code" label="Variety Code" required error={errors.code?.message}>
          <Input id="variety-code" placeholder="TOM-ROMA" {...register("code")} />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="variety-maturity"
          label="Maturity Days"
          required
          error={errors.maturityDays?.message}
        >
          <Input
            id="variety-maturity"
            type="number"
            min={1}
            {...register("maturityDays", { valueAsNumber: true })}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="variety-yield"
          label="Expected Yield / ha"
          error={errors.expectedYieldPerHectare?.message}
        >
          <Input
            id="variety-yield"
            type="number"
            step="0.01"
            {...register("expectedYieldPerHectare")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper id="variety-yield-unit" label="Yield Unit" error={errors.yieldUnit?.message}>
          <Select
            value={yieldUnit}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "yieldUnit",
                  val as CropVarietyPayloadInput["yieldUnit"],
                  { shouldValidate: true }
                );
              }
            }}
          >
            <SelectTrigger id="variety-yield-unit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {YIELD_UNITS.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>
        <FormFieldWrapper
          id="variety-seed-rate"
          label="Seed Rate (kg/ha)"
          error={errors.seedRatePerHectareKg?.message}
        >
          <Input
            id="variety-seed-rate"
            type="number"
            step="0.1"
            {...register("seedRatePerHectareKg")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper id="variety-status" label="Status" error={errors.status?.message}>
          <Select
            value={status}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "status",
                  val as CropVarietyPayloadInput["status"],
                  { shouldValidate: true }
                );
              }
            }}
          >
            <SelectTrigger id="variety-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="discontinued">Discontinued</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>
      </div>

      <FormFieldWrapper
        id="variety-resistance"
        label="Disease Resistance"
        error={errors.diseaseResistance?.message}
      >
        <Input
          id="variety-resistance"
          placeholder="e.g., Fusarium Wilt, Verticillium Wilt"
          {...register("diseaseResistance")}
        />
      </FormFieldWrapper>
      <FormFieldWrapper id="variety-traits" label="Quality Traits" error={errors.qualityTraits?.message}>
        <Input
          id="variety-traits"
          placeholder="e.g., High Brix, firm pulp for processing"
          {...register("qualityTraits")}
        />
      </FormFieldWrapper>
      <FormFieldWrapper id="variety-notes" label="Notes" error={errors.notes?.message}>
        <Textarea id="variety-notes" rows={2} {...register("notes")} />
      </FormFieldWrapper>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : initialVariety
              ? "Update Variety"
              : "Add Variety"}
        </Button>
      </div>
    </form>
  );
}

export function CropVarietiesView({
  initialItems,
  initialMeta,
  crops,
  canCreate,
  canUpdate,
  canDelete,
}: {
  initialItems: CropVarietyDTO[];
  initialMeta: PaginationMeta;
  crops: Pick<CropDTO, "id" | "name" | "code">[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CropVarietyDTO | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<CropVarietyDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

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
      if (cropFilter !== "all") params.set("cropId", cropFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);

      try {
        const res = await apiFetch<CropVarietyDTO[]>(
          `/api/crop-varieties?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load varieties"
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
  }, [page, limit, debouncedSearch, cropFilter, statusFilter, refreshTick]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/crop-varieties/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success("Variety deleted");
      setDeleteTarget(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete variety"
      );
    } finally {
      setDeleting(false);
    }
  }

  const columns: ColumnDef<CropVarietyDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Variety",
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
        accessorKey: "cropName",
        header: "Parent Crop",
        cell: ({ row }) => (
          <Link
            href={`/crops/${row.original.cropId}`}
            className="text-sm font-medium text-primary hover:underline"
          >
            {row.original.cropName}
          </Link>
        ),
      },
      {
        accessorKey: "maturityDays",
        header: "Maturity & Yield",
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground">
            <p className="font-medium text-foreground">
              {row.original.maturityDays} days
            </p>
            {row.original.expectedYieldPerHectare != null && (
              <p>
                {row.original.expectedYieldPerHectare} {row.original.yieldUnit}
                /ha
              </p>
            )}
          </div>
        ),
      },
      {
        id: "traits",
        header: "Resistance / Traits",
        cell: ({ row }) => (
          <div className="max-w-xs text-xs text-muted-foreground space-y-0.5">
            {row.original.diseaseResistance && (
              <p className="truncate">
                Resistance: {row.original.diseaseResistance}
              </p>
            )}
            {row.original.qualityTraits && (
              <p className="truncate">Quality: {row.original.qualityTraits}</p>
            )}
            {!row.original.diseaseResistance && !row.original.qualityTraits && (
              <span>—</span>
            )}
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
          <div className="flex items-center justify-end gap-1">
            {canUpdate && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditing(row.original);
                  setModalOpen(true);
                }}
              >
                <Edit2 className="size-3.5" />
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        ),
      },
    ],
    [canDelete, canUpdate]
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
        searchPlaceholder="Search varieties by name, code, traits..."
        emptyTitle="No crop varieties recorded"
        emptyDescription="Create crop varieties to track cultivar maturity days, yield benchmarks, and disease resistance."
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
              value={cropFilter}
              onValueChange={(val) => {
                if (val) {
                  setCropFilter(val);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-44">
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
              <SelectTrigger size="sm" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="discontinued">Discontinued</SelectItem>
              </SelectContent>
            </Select>

            {canCreate && crops.length > 0 && (
              <Button
                size="sm"
                onClick={() => {
                  setEditing(undefined);
                  setModalOpen(true);
                }}
              >
                <Plus className="size-4" />
                Add Variety
              </Button>
            )}
          </div>
        }
      />

      <FormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? "Edit Crop Variety" : "Add Crop Variety"}
        description="Configure cultivar-specific maturity, seed rate, and yield expectations."
        size="lg"
      >
        <CropVarietyForm
          crops={crops}
          initialVariety={editing}
          onCancel={() => setModalOpen(false)}
          onSuccess={() => {
            setModalOpen(false);
            setRefreshTick((t) => t + 1);
          }}
        />
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Crop Variety"
        description={`Delete variety "${deleteTarget?.name ?? ""}"? Deletion is blocked if any cultivation cycle uses this variety.`}
        confirmLabel="Delete Variety"
        variant="destructive"
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
