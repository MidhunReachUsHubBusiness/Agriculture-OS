"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Trash2 } from "lucide-react";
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
import type { CropDTO } from "@/modules/crops/services/crop.service";
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import type { InventoryItemDTO } from "@/modules/inventory/services/inventory.service";
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import type { PaginationMeta } from "@/types";
import {
  CULTIVATION_ACTIVITY_TYPES,
  DISEASE_SEVERITIES,
} from "../constants/cultivation.constants";
import {
  cultivationActivityPayloadSchema,
  type CultivationActivityPayloadInput,
} from "../schemas/cultivation.schema";
import type {
  CultivationActivityDTO,
  CultivationCycleDTO,
  CultivationStageDTO,
} from "../services/cultivation.service";

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function LogActivityModal({
  open,
  onOpenChange,
  cycleId,
  cycles,
  stages,
  defaultStageId,
  inventoryItems = [],
  warehouses = [],
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cycleId?: string;
  cycles?: Pick<CultivationCycleDTO, "id" | "name" | "code">[];
  stages?: CultivationStageDTO[];
  defaultStageId?: string | null;
  inventoryItems?: Pick<
    InventoryItemDTO,
    "id" | "name" | "sku" | "unit" | "totalQuantityOnHand"
  >[];
  warehouses?: Pick<WarehouseDTO, "id" | "name" | "code">[];
  onSuccess: () => void;
}) {
  const [selectedCycleId, setSelectedCycleId] = useState(
    cycleId ?? cycles?.[0]?.id ?? ""
  );
  const [invItemId, setInvItemId] = useState("none");
  const [invWarehouseId, setInvWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [invQty, setInvQty] = useState("");

  const {
    register,
    control,
    setValue,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CultivationActivityPayloadInput>({
    resolver: zodResolver(
      cultivationActivityPayloadSchema
    ) as unknown as Resolver<CultivationActivityPayloadInput>,
    defaultValues: {
      stageId: defaultStageId ?? null,
      activityType: "irrigation",
      title: "",
      performedAt: new Date().toISOString().slice(0, 10) as unknown as Date,
      details: {},
      notes: "",
    },
  });

  const activityType = useWatch({ control, name: "activityType" });
  const stageId = useWatch({ control, name: "stageId" });
  const severity = useWatch({ control, name: "details.severity" });

  async function onSubmit(values: CultivationActivityPayloadInput) {
    const targetCycleId = cycleId ?? selectedCycleId;
    if (!targetCycleId) {
      toast.error("Please select a cultivation cycle");
      return;
    }

    try {
      const canDeduct =
        (values.activityType === "planting" ||
          values.activityType === "fertilizer" ||
          values.activityType === "pesticide") &&
        invItemId !== "none" &&
        Boolean(invWarehouseId) &&
        Number(invQty) > 0;

      const payload: CultivationActivityPayloadInput = {
        ...values,
        inventoryConsumption: canDeduct
          ? {
              itemId: invItemId,
              warehouseId: invWarehouseId,
              quantity: Number(invQty),
            }
          : null,
      };

      await apiFetch(`/api/cultivation/${targetCycleId}/activities`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success(
        canDeduct
          ? "Cultivation activity logged and inventory stock updated"
          : "Cultivation activity recorded"
      );
      setInvItemId("none");
      setInvQty("");
      reset();
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to log activity"
      );
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Log Field Activity"
      description="Record planting, fertilizer/pesticide application, irrigation, scouting, disease observation, or growth measurements."
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {!cycleId && cycles && (
            <FormFieldWrapper id="act-cycle" label="Cultivation Cycle" required>
              <Select
                value={selectedCycleId}
                onValueChange={(val) => {
                  if (val) setSelectedCycleId(val);
                }}
              >
                <SelectTrigger id="act-cycle">
                  <SelectValue placeholder="Choose cycle" />
                </SelectTrigger>
                <SelectContent>
                  {cycles.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          )}

          <FormFieldWrapper
            id="act-type"
            label="Activity Type"
            required
            error={errors.activityType?.message}
          >
            <Select
              value={activityType}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "activityType",
                    val as CultivationActivityPayloadInput["activityType"],
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="act-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CULTIVATION_ACTIVITY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {formatLabel(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="act-date"
            label="Activity Date"
            required
            error={errors.performedAt?.message}
          >
            <Input id="act-date" type="date" {...register("performedAt")} />
          </FormFieldWrapper>

          <FormFieldWrapper id="act-title" label="Title" required error={errors.title?.message}>
            <Input
              id="act-title"
              placeholder="e.g., Drip Irrigation 12,000L / Foliar Boron Spray"
              {...register("title")}
            />
          </FormFieldWrapper>

          {stages && stages.length > 0 && (
            <FormFieldWrapper id="act-stage" label="Lifecycle Stage (optional)">
              <Select
                value={stageId ?? "none"}
                onValueChange={(val) => {
                  if (val) {
                    setValue("stageId", val === "none" ? null : val, {
                      shouldValidate: true,
                    });
                  }
                }}
              >
                <SelectTrigger id="act-stage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General / Cross-stage</SelectItem>
                  {stages.map((st) => (
                    <SelectItem key={st.id} value={st.id}>
                      {st.order}. {st.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          )}
        </div>

        {activityType === "planting" && (
          <div className="grid gap-3 sm:grid-cols-3 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="act-seed-qty" label="Seed Quantity (kg)">
              <Input
                id="act-seed-qty"
                type="number"
                step="0.1"
                {...register("details.seedQuantityKg")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-plant-cnt" label="Plant / Seedling Count">
              <Input id="act-plant-cnt" type="number" {...register("details.plantCount")} />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-spacing" label="Spacing Notes">
              <Input
                id="act-spacing"
                placeholder="e.g., 75x30 cm"
                {...register("details.spacingNotes")}
              />
            </FormFieldWrapper>
          </div>
        )}

        {(activityType === "fertilizer" || activityType === "pesticide") && (
          <div className="grid gap-3 sm:grid-cols-3 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="act-product" label="Product / Formulation">
              <Input
                id="act-product"
                placeholder="e.g., NPK 19-19-19 / Azoxystrobin"
                {...register("details.productName")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-active" label="Active Ingredient">
              <Input id="act-active" {...register("details.activeIngredient")} />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-dosage" label="Dosage Amount">
              <Input id="act-dosage" type="number" step="0.01" {...register("details.dosage")} />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-dosage-unit" label="Dosage Unit">
              <Input
                id="act-dosage-unit"
                placeholder="kg/ha or L/ha"
                {...register("details.dosageUnit")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-method" label="Application Method">
              <Input
                id="act-method"
                placeholder="Fertigation / Boom Spray"
                {...register("details.applicationMethod")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-target" label="Target Pest / Deficiency">
              <Input id="act-target" {...register("details.targetPestOrDeficiency")} />
            </FormFieldWrapper>
          </div>
        )}

        {activityType === "irrigation" && (
          <div className="grid gap-3 sm:grid-cols-3 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="act-water" label="Water Volume (Liters)">
              <Input
                id="act-water"
                type="number"
                step="1"
                {...register("details.waterVolumeLiters")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-dur" label="Duration (Minutes)">
              <Input
                id="act-dur"
                type="number"
                step="1"
                {...register("details.durationMinutes")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-irr-method" label="Irrigation Method">
              <Input
                id="act-irr-method"
                placeholder="Drip / Sprinkler / Furrow"
                {...register("details.irrigationMethod")}
              />
            </FormFieldWrapper>
          </div>
        )}

        {activityType === "growth_measurement" && (
          <div className="grid gap-3 sm:grid-cols-3 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="act-height" label="Avg. Canopy Height (cm)">
              <Input
                id="act-height"
                type="number"
                step="0.1"
                {...register("details.averageHeightCm")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-density" label="Plant Density (/sqm)">
              <Input
                id="act-density"
                type="number"
                step="0.1"
                {...register("details.plantDensityPerSqm")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-health-gm" label="Crop Health Score (1-10)">
              <Input
                id="act-health-gm"
                type="number"
                min={1}
                max={10}
                {...register("details.healthScore")}
              />
            </FormFieldWrapper>
          </div>
        )}

        {activityType === "disease_observation" && (
          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="act-sev" label="Severity">
              <Select
                value={severity ?? "moderate"}
                onValueChange={(val) => {
                  if (val) {
                    setValue(
                      "details.severity",
                      val as CultivationActivityPayloadInput["details"]["severity"],
                      { shouldValidate: true }
                    );
                  }
                }}
              >
                <SelectTrigger id="act-sev">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISEASE_SEVERITIES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {formatLabel(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="act-affected" label="Affected Area (%)">
              <Input
                id="act-affected"
                type="number"
                min={0}
                max={100}
                {...register("details.affectedAreaPercent")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-symptoms" label="Observed Symptoms">
              <Input
                id="act-symptoms"
                placeholder="Chlorosis, lesions, wilting..."
                {...register("details.symptoms")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-action" label="Corrective Action">
              <Input id="act-action" {...register("details.correctiveAction")} />
            </FormFieldWrapper>
          </div>
        )}

        {(activityType === "inspection" || activityType === "other") && (
          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border p-3 bg-muted/20">
            <FormFieldWrapper id="act-health-ins" label="Field Health Score (1-10)">
              <Input
                id="act-health-ins"
                type="number"
                min={1}
                max={10}
                {...register("details.healthScore")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="act-action-ins" label="Follow-up / Corrective Action">
              <Input id="act-action-ins" {...register("details.correctiveAction")} />
            </FormFieldWrapper>
          </div>
        )}

        <FormFieldWrapper id="act-notes" label="Field Notes" error={errors.notes?.message}>
          <Textarea
            id="act-notes"
            rows={2}
            placeholder="Weather conditions, operator observations, or equipment remarks..."
            {...register("notes")}
          />
        </FormFieldWrapper>

        {(activityType === "planting" ||
          activityType === "fertilizer" ||
          activityType === "pesticide") &&
          inventoryItems.length > 0 &&
          warehouses.length > 0 && (
            <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <p className="text-xs font-semibold text-foreground">
                Deduct Consumed Stock from Inventory (Optional)
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormFieldWrapper id="act-inv-item" label="Inventory Input SKU">
                  <Select
                    value={invItemId}
                    onValueChange={(v) => {
                      if (v) setInvItemId(v);
                    }}
                  >
                    <SelectTrigger id="act-inv-item">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No inventory deduction</SelectItem>
                      {inventoryItems.map((it) => (
                        <SelectItem key={it.id} value={it.id}>
                          {it.name} ({it.totalQuantityOnHand} {it.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormFieldWrapper>

                <FormFieldWrapper id="act-inv-wh" label="Source Warehouse">
                  <Select
                    value={invWarehouseId}
                    disabled={invItemId === "none"}
                    onValueChange={(v) => {
                      if (v) setInvWarehouseId(v);
                    }}
                  >
                    <SelectTrigger id="act-inv-wh">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormFieldWrapper>

                <FormFieldWrapper id="act-inv-qty" label="Consumed Quantity">
                  <Input
                    id="act-inv-qty"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={invItemId === "none"}
                    value={invQty}
                    onChange={(e) => setInvQty(e.target.value)}
                    placeholder="e.g., 50"
                  />
                </FormFieldWrapper>
              </div>
            </div>
          )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Record Activity"}
          </Button>
        </div>
      </form>
    </FormModal>
  );
}

function summarizeDetails(item: CultivationActivityDTO): string {
  const parts: string[] = [];
  if (item.inventoryConsumption) {
    parts.push(
      `Consumed ${item.inventoryConsumption.quantity} ${item.inventoryConsumption.unit} ${item.inventoryConsumption.itemName} ($${item.inventoryConsumption.totalCost.toFixed(2)})`
    );
  }
  const d = item.details;
  if (d) {
    if (item.activityType === "irrigation" && d.waterVolumeLiters != null) {
      parts.push(
        `${d.waterVolumeLiters.toLocaleString()} L${d.irrigationMethod ? ` · ${d.irrigationMethod}` : ""}`
      );
    } else if (
      (item.activityType === "fertilizer" || item.activityType === "pesticide") &&
      d.productName
    ) {
      parts.push(
        `${d.productName}${d.dosage != null ? ` (${d.dosage} ${d.dosageUnit ?? ""})` : ""}`
      );
    } else if (item.activityType === "planting" && d.seedQuantityKg != null) {
      parts.push(
        `${d.seedQuantityKg} kg seed${d.plantCount ? ` · ${d.plantCount} plants` : ""}`
      );
    } else if (item.activityType === "disease_observation" && d.severity) {
      parts.push(
        `Severity: ${d.severity}${d.affectedAreaPercent != null ? ` (${d.affectedAreaPercent}%)` : ""}`
      );
    } else if (
      item.activityType === "growth_measurement" &&
      d.averageHeightCm != null
    ) {
      parts.push(
        `Height: ${d.averageHeightCm} cm${d.healthScore ? ` · Health ${d.healthScore}/10` : ""}`
      );
    } else if (d.healthScore != null) {
      parts.push(`Health score: ${d.healthScore}/10`);
    }
  }
  if (parts.length > 0) return parts.join(" · ");
  return item.notes ?? "—";
}

export function CultivationActivitiesView({
  initialItems,
  initialMeta,
  scopedCycleId,
  cycles = [],
  stages,
  farms = [],
  crops = [],
  inventoryItems = [],
  warehouses = [],
  canManage,
}: {
  initialItems: CultivationActivityDTO[];
  initialMeta: PaginationMeta;
  scopedCycleId?: string;
  cycles?: Pick<CultivationCycleDTO, "id" | "name" | "code">[];
  stages?: CultivationStageDTO[];
  farms?: Pick<FarmDTO, "id" | "name">[];
  crops?: Pick<CropDTO, "id" | "name">[];
  inventoryItems?: Pick<
    InventoryItemDTO,
    "id" | "name" | "sku" | "unit" | "totalQuantityOnHand"
  >[];
  warehouses?: Pick<WarehouseDTO, "id" | "name" | "code">[];
  canManage: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [farmFilter, setFarmFilter] = useState("all");
  const [cropFilter, setCropFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [logOpen, setLogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<CultivationActivityDTO | null>(null);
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
      if (farmFilter !== "all") params.set("farmId", farmFilter);
      if (cropFilter !== "all") params.set("cropId", cropFilter);
      if (typeFilter !== "all") params.set("activityType", typeFilter);

      const url = scopedCycleId
        ? `/api/cultivation/${scopedCycleId}/activities?${params.toString()}`
        : `/api/cultivation/activities?${params.toString()}`;

      try {
        const res = await apiFetch<CultivationActivityDTO[]>(url);
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load activities"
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
    scopedCycleId,
    page,
    limit,
    debouncedSearch,
    farmFilter,
    cropFilter,
    typeFilter,
    refreshTick,
  ]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(
        `/api/cultivation/${deleteTarget.cultivationCycleId}/activities/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      toast.success("Activity entry deleted");
      setDeleteTarget(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete activity"
      );
    } finally {
      setDeleting(false);
    }
  }

  const columns: ColumnDef<CultivationActivityDTO>[] = useMemo(
    () => [
      {
        accessorKey: "performedAt",
        header: "Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.performedAt.slice(0, 10)}
          </span>
        ),
      },
      {
        accessorKey: "activityType",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant="outline" className="capitalize">
            {formatLabel(row.original.activityType)}
          </Badge>
        ),
      },
      {
        accessorKey: "title",
        header: "Activity",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.title}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.stageName
                ? `Stage: ${row.original.stageName}`
                : "General cycle record"}{" "}
              · By {row.original.performedByName}
            </p>
          </div>
        ),
      },
      ...(!scopedCycleId
        ? ([
            {
              id: "cycle",
              header: "Cycle / Field",
              cell: ({ row }) => (
                <div className="text-xs">
                  <Link
                    href={`/cultivation/${row.original.cultivationCycleId}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {row.original.cycleName}
                  </Link>
                  <p className="text-muted-foreground">
                    {row.original.cropName} · {row.original.farmName} /{" "}
                    {row.original.plotName}
                  </p>
                </div>
              ),
            },
          ] satisfies ColumnDef<CultivationActivityDTO>[])
        : []),
      {
        id: "summary",
        header: "Measurements / Details",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {summarizeDetails(row.original)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          canManage ? (
            <div className="flex justify-end">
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
    [canManage, scopedCycleId]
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
        searchPlaceholder="Search activity title, product, or notes..."
        emptyTitle="No cultivation activities recorded"
        emptyDescription="Log field operations including planting, fertilization, irrigation, crop inspections, and disease scouting."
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
            {!scopedCycleId && farms.length > 0 && (
              <Select
                value={farmFilter}
                onValueChange={(val) => {
                  if (val) {
                    setFarmFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger size="sm" className="w-36">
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
            )}

            {!scopedCycleId && crops.length > 0 && (
              <Select
                value={cropFilter}
                onValueChange={(val) => {
                  if (val) {
                    setCropFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger size="sm" className="w-36">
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
            )}

            <Select
              value={typeFilter}
              onValueChange={(val) => {
                if (val) {
                  setTypeFilter(val);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Activity Types</SelectItem>
                {CULTIVATION_ACTIVITY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {formatLabel(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canManage && (scopedCycleId || cycles.length > 0) && (
              <Button size="sm" onClick={() => setLogOpen(true)}>
                <Plus className="size-4" />
                Log Activity
              </Button>
            )}
          </div>
        }
      />

      <LogActivityModal
        open={logOpen}
        onOpenChange={setLogOpen}
        cycleId={scopedCycleId}
        cycles={cycles}
        stages={stages}
        inventoryItems={inventoryItems}
        warehouses={warehouses}
        onSuccess={() => setRefreshTick((t) => t + 1)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Activity Record"
        description={`Remove "${deleteTarget?.title ?? ""}" from activity history?`}
        confirmLabel="Delete Activity"
        variant="destructive"
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
