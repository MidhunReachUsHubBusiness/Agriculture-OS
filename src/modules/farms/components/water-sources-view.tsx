"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit3, Plus, Trash2 } from "lucide-react";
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
import {
  WATER_SOURCE_STATUSES,
  WATER_SOURCE_TYPES,
} from "../constants/farm.constants";
import {
  waterSourcePayloadSchema,
  type WaterSourcePayloadInput,
} from "../schemas/farm.schema";
import type { FarmDTO } from "../services/farm.service";
import type { WaterSourceDTO } from "../services/water-source.service";

export function WaterSourcesView({
  initialItems,
  initialMeta,
  farms,
  initialFarmFilter,
  canCreate,
  canUpdate,
  canDelete,
}: {
  initialItems: WaterSourceDTO[];
  initialMeta: PaginationMeta;
  farms: FarmDTO[];
  initialFarmFilter?: string;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [farmFilter, setFarmFilter] = useState(initialFarmFilter || "all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WaterSourceDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WaterSourceDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  const reloadSources = async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (farmFilter !== "all") params.set("farmId", farmFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);

    const res = await apiFetch<WaterSourceDTO[]>(
      `/api/water-sources?${params.toString()}`
    );
    setItems(res.data);
    const pagination = res.meta?.pagination as PaginationMeta | undefined;
    if (pagination) setMeta(pagination);
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });
        if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
        if (farmFilter !== "all") params.set("farmId", farmFilter);
        if (statusFilter !== "all") params.set("status", statusFilter);

        const res = await apiFetch<WaterSourceDTO[]>(
          `/api/water-sources?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load water sources"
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
  }, [page, limit, debouncedSearch, farmFilter, statusFilter]);

  const form = useForm<WaterSourcePayloadInput>({
    resolver: zodResolver(
      waterSourcePayloadSchema
    ) as unknown as Resolver<WaterSourcePayloadInput>,
    defaultValues: {
      farmId: farms[0]?.id ?? "",
      plotIds: [],
      name: "",
      sourceType: "borewell",
      status: "operational",
      capacity: { value: null, unit: "cubic_meters" },
      flowRate: { value: null, unit: "lpm" },
      waterQuality: { ph: null, tdsPpm: null, salinityStatus: "fresh" },
      gpsLocation: { latitude: null, longitude: null },
      permitNumber: "",
      notes: "",
    },
  });

  const formFarmId = useWatch({ control: form.control, name: "farmId" });
  const formSourceType = useWatch({ control: form.control, name: "sourceType" });
  const formStatus = useWatch({ control: form.control, name: "status" });
  const formSalinity = useWatch({
    control: form.control,
    name: "waterQuality.salinityStatus",
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      farmId: farms[0]?.id ?? "",
      plotIds: [],
      name: "",
      sourceType: "borewell",
      status: "operational",
      capacity: { value: null, unit: "cubic_meters" },
      flowRate: { value: null, unit: "lpm" },
      waterQuality: { ph: null, tdsPpm: null, salinityStatus: "fresh" },
      gpsLocation: { latitude: null, longitude: null },
      permitNumber: "",
      notes: "",
    });
    setModalOpen(true);
  };

  const openEdit = (ws: WaterSourceDTO) => {
    setEditing(ws);
    form.reset({
      farmId: ws.farmId,
      plotIds: ws.plotIds,
      name: ws.name,
      sourceType: ws.sourceType,
      status: ws.status,
      capacity: ws.capacity,
      flowRate: ws.flowRate,
      waterQuality: {
        ph: ws.waterQuality.ph,
        tdsPpm: ws.waterQuality.tdsPpm,
        salinityStatus: ws.waterQuality.salinityStatus,
      },
      gpsLocation: ws.gpsLocation,
      permitNumber: ws.permitNumber ?? "",
      notes: ws.notes ?? "",
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: WaterSourcePayloadInput) => {
    try {
      if (editing) {
        await apiFetch(`/api/water-sources/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(values),
        });
        toast.success(`Updated water source "${values.name}"`);
      } else {
        await apiFetch("/api/water-sources", {
          method: "POST",
          body: JSON.stringify(values),
        });
        toast.success(`Registered water source "${values.name}"`);
      }
      setModalOpen(false);
      await reloadSources();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save water source"
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/water-sources/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await reloadSources();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete water source"
      );
    } finally {
      setBusy(false);
    }
  };

  const columns: ColumnDef<WaterSourceDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Water Source",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.permitNumber ?? "No permit ID"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "farmName",
        header: "Farm",
        cell: ({ row }) => (
          <span className="text-xs font-medium">{row.original.farmName}</span>
        ),
      },
      {
        accessorKey: "sourceType",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant="secondary" className="capitalize">
            {row.original.sourceType.replace("_", " ")}
          </Badge>
        ),
      },
      {
        id: "capacity",
        header: "Capacity / Flow",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.capacity.value
              ? `${row.original.capacity.value} ${row.original.capacity.unit}`
              : "—"}{" "}
            /{" "}
            {row.original.flowRate.value
              ? `${row.original.flowRate.value} ${row.original.flowRate.unit}`
              : "—"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "operational"
                ? "default"
                : row.original.status === "depleted" ||
                    row.original.status === "decommissioned"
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
          <div className="flex justify-end gap-1">
            {canUpdate && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${row.original.name}`}
                onClick={() => openEdit(row.original)}
              >
                <Edit3 className="size-4" />
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${row.original.name}`}
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            )}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canUpdate, canDelete]
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={items}
        isLoading={loading}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search water sources or permits..."
        emptyTitle="No water sources registered"
        emptyDescription="Register borewells, reservoirs, canals, and rainwater harvesting infrastructure."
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
              <SelectTrigger size="sm" className="w-40">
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
              <SelectTrigger size="sm" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {WATER_SOURCE_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canCreate && farms.length > 0 && (
              <Button size="sm" onClick={openCreate}>
                <Plus className="size-4" />
                Add Water Source
              </Button>
            )}
          </div>
        }
      />

      <FormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        size="lg"
        title={editing ? `Edit Water Source: ${editing.name}` : "Register Water Source"}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="water-source-form"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? "Saving..." : "Save Water Source"}
            </Button>
          </>
        }
      >
        <form
          id="water-source-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="max-h-[68vh] space-y-4 overflow-y-auto pr-1"
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="wsFarm" label="Farm" required>
              <Select
                value={formFarmId}
                onValueChange={(val) => {
                  if (val) form.setValue("farmId", val);
                }}
              >
                <SelectTrigger id="wsFarm" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {farms.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper
              id="wsName"
              label="Source Name"
              required
              error={form.formState.errors.name?.message}
            >
              <Input
                id="wsName"
                placeholder="e.g. Borewell Pump #2"
                {...form.register("name")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="wsType" label="Source Type" required>
              <Select
                value={formSourceType}
                onValueChange={(val) => {
                  if (val) {
                    form.setValue(
                      "sourceType",
                      val as WaterSourcePayloadInput["sourceType"]
                    );
                  }
                }}
              >
                <SelectTrigger id="wsType" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WATER_SOURCE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="wsStatus" label="Operational Status" required>
              <Select
                value={formStatus}
                onValueChange={(val) => {
                  if (val) {
                    form.setValue(
                      "status",
                      val as WaterSourcePayloadInput["status"]
                    );
                  }
                }}
              >
                <SelectTrigger id="wsStatus" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WATER_SOURCE_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="wsCap" label="Storage Capacity (m³)">
              <Input
                id="wsCap"
                type="number"
                step="0.1"
                {...form.register("capacity.value")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="wsFlow" label="Flow Rate (L/min)">
              <Input
                id="wsFlow"
                type="number"
                step="0.1"
                {...form.register("flowRate.value")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="wsPh" label="Water pH">
              <Input
                id="wsPh"
                type="number"
                step="0.1"
                {...form.register("waterQuality.ph")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="wsTds" label="TDS (ppm)">
              <Input
                id="wsTds"
                type="number"
                step="1"
                {...form.register("waterQuality.tdsPpm")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="wsSalinity" label="Salinity Classification">
              <Select
                value={formSalinity}
                onValueChange={(val) => {
                  if (val) {
                    form.setValue(
                      "waterQuality.salinityStatus",
                      val as "fresh" | "slightly_saline" | "moderately_saline" | "unsuitable"
                    );
                  }
                }}
              >
                <SelectTrigger id="wsSalinity" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fresh">Fresh</SelectItem>
                  <SelectItem value="slightly_saline">Slightly Saline</SelectItem>
                  <SelectItem value="moderately_saline">
                    Moderately Saline
                  </SelectItem>
                  <SelectItem value="unsuitable">Unsuitable</SelectItem>
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="wsPermit" label="Permit Number">
              <Input id="wsPermit" {...form.register("permitNumber")} />
            </FormFieldWrapper>
          </div>

          <FormFieldWrapper id="wsNotes" label="Notes">
            <Textarea id="wsNotes" rows={2} {...form.register("notes")} />
          </FormFieldWrapper>
        </form>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Water Source"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"?`
            : ""
        }
        confirmLabel="Delete"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDelete}
      />
    </div>
  );
}
