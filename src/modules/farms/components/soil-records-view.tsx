"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Trash2 } from "lucide-react";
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
import { formatDate } from "@/lib/utils/format";
import type { PaginationMeta } from "@/types";
import { SOIL_TYPES } from "../constants/farm.constants";
import {
  soilRecordPayloadSchema,
  type SoilRecordPayloadInput,
} from "../schemas/farm.schema";
import type { FarmDTO } from "../services/farm.service";
import type { PlotDTO } from "../services/plot.service";
import type { SoilRecordDTO } from "../services/soil-record.service";

export function SoilRecordsView({
  initialItems,
  initialMeta,
  farms,
  plots,
  initialFarmFilter,
  canCreate,
  canDelete,
}: {
  initialItems: SoilRecordDTO[];
  initialMeta: PaginationMeta;
  farms: FarmDTO[];
  plots: PlotDTO[];
  initialFarmFilter?: string;
  canCreate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState("");
  const [farmFilter, setFarmFilter] = useState(initialFarmFilter || "all");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [page, setPage] = useState(initialMeta.page);
  const [limit, setLimit] = useState(initialMeta.limit);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SoilRecordDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  const reloadRecords = async (
    targetPage = page,
    targetLimit = limit,
    targetSearch = debouncedSearch,
    targetFarm = farmFilter,
    targetRating = ratingFilter
  ) => {
    const params = new URLSearchParams({
      page: String(targetPage),
      limit: String(targetLimit),
    });
    if (targetSearch.trim()) params.set("search", targetSearch.trim());
    if (targetFarm !== "all") params.set("farmId", targetFarm);
    if (targetRating !== "all") params.set("fertilityRating", targetRating);

    const res = await apiFetch<SoilRecordDTO[]>(
      `/api/soil-records?${params.toString()}`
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
        if (ratingFilter !== "all") params.set("fertilityRating", ratingFilter);

        const res = await apiFetch<SoilRecordDTO[]>(
          `/api/soil-records?${params.toString()}`
        );
        if (cancelled) return;
        setItems(res.data);
        const pagination = res.meta?.pagination as PaginationMeta | undefined;
        if (pagination) setMeta(pagination);
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load soil records"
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
  }, [page, limit, debouncedSearch, farmFilter, ratingFilter]);

  const form = useForm<SoilRecordPayloadInput>({
    resolver: zodResolver(
      soilRecordPayloadSchema
    ) as unknown as Resolver<SoilRecordPayloadInput>,
    defaultValues: {
      farmId: farms[0]?.id ?? "",
      plotId: null,
      testedAt: new Date().toISOString().slice(0, 10) as unknown as Date,
      sampleCode: "",
      labName: "",
      sampleDepthCm: 30,
      soilType: "loam",
      phLevel: 6.5,
      organicMatterPercent: 3.0,
      fertility: {
        nitrogenPpm: null,
        phosphorusPpm: null,
        potassiumPpm: null,
        cec: null,
        ecDsM: null,
        moisturePercent: null,
        fertilityRating: "optimal",
      },
      recommendations: "",
      notes: "",
    },
  });

  const selectedFormFarmId = useWatch({ control: form.control, name: "farmId" });
  const selectedFormPlotId = useWatch({ control: form.control, name: "plotId" });
  const selectedSoilType = useWatch({ control: form.control, name: "soilType" });
  const selectedRating = useWatch({
    control: form.control,
    name: "fertility.fertilityRating",
  });

  const farmPlots = plots.filter((p) => p.farmId === selectedFormFarmId);

  const onSubmit = async (values: SoilRecordPayloadInput) => {
    try {
      await apiFetch("/api/soil-records", {
        method: "POST",
        body: JSON.stringify(values),
      });
      toast.success("Soil test record added");
      setCreateOpen(false);
      form.reset();
      await reloadRecords();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save soil record"
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/soil-records/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success("Soil test record removed");
      setDeleteTarget(null);
      await reloadRecords();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete soil record"
      );
    } finally {
      setBusy(false);
    }
  };

  const columns: ColumnDef<SoilRecordDTO>[] = useMemo(
    () => [
      {
        accessorKey: "testedAt",
        header: "Tested Date",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">
              {formatDate(row.original.testedAt)}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.sampleCode ?? "No sample code"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "farmName",
        header: "Farm / Plot",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium text-foreground">
              {row.original.farmName}
            </p>
            <p className="text-muted-foreground">
              {row.original.plotName ?? "Farm-wide sample"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "phLevel",
        header: "pH / Soil",
        cell: ({ row }) => (
          <span className="text-xs capitalize">
            pH <strong>{row.original.phLevel}</strong> ·{" "}
            {row.original.soilType.replace("_", " ")}
          </span>
        ),
      },
      {
        id: "npk",
        header: "N / P / K (ppm)",
        cell: ({ row }) => {
          const f = row.original.fertility;
          return (
            <span className="font-mono text-xs text-muted-foreground">
              {f.nitrogenPpm ?? "—"} / {f.phosphorusPpm ?? "—"} /{" "}
              {f.potassiumPpm ?? "—"}
            </span>
          );
        },
      },
      {
        id: "rating",
        header: "Fertility",
        cell: ({ row }) => {
          const r = row.original.fertility.fertilityRating;
          return (
            <Badge
              variant={
                r === "optimal" || r === "high"
                  ? "default"
                  : r === "low"
                    ? "destructive"
                    : "secondary"
              }
            >
              {r}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) =>
          canDelete ? (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Delete soil record"
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ) : null,
      },
    ],
    [canDelete]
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
        searchPlaceholder="Search by sample code, lab, soil type..."
        emptyTitle="No soil test records yet"
        emptyDescription="Log laboratory soil tests to monitor pH, organic matter, NPK nutrients, and fertility trends."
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
              value={ratingFilter}
              onValueChange={(val) => {
                if (val) {
                  setRatingFilter(val);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Fertility</SelectItem>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="moderate">Moderate</SelectItem>
                <SelectItem value="optimal">Optimal</SelectItem>
                <SelectItem value="high">High</SelectItem>
              </SelectContent>
            </Select>

            {canCreate && farms.length > 0 && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                Add Soil Test
              </Button>
            )}
          </div>
        }
      />

      <FormModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        size="lg"
        title="Record Soil Test & Fertility Sample"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="soil-record-form"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? "Saving..." : "Save Soil Record"}
            </Button>
          </>
        }
      >
        <form
          id="soil-record-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="max-h-[68vh] space-y-4 overflow-y-auto pr-1"
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="soilFarmId" label="Farm" required>
              <Select
                value={selectedFormFarmId}
                onValueChange={(val) => {
                  if (val) {
                    form.setValue("farmId", val);
                    form.setValue("plotId", null);
                  }
                }}
              >
                <SelectTrigger id="soilFarmId" className="w-full">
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

            <FormFieldWrapper id="soilPlotId" label="Plot (optional)">
              <Select
                value={selectedFormPlotId ?? "__none__"}
                onValueChange={(val) => {
                  form.setValue(
                    "plotId",
                    !val || val === "__none__" ? null : val
                  );
                }}
              >
                <SelectTrigger id="soilPlotId" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Farm-wide Sample</SelectItem>
                  {farmPlots.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="testedAt" label="Tested Date" required>
              <Input
                id="testedAt"
                type="date"
                {...form.register("testedAt")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="sampleCode" label="Sample Code">
              <Input
                id="sampleCode"
                placeholder="e.g. LAB-2026-09"
                {...form.register("sampleCode")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="labName" label="Testing Lab">
              <Input
                id="labName"
                placeholder="e.g. Valley Agronomy Lab"
                {...form.register("labName")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="soilTypeSelect" label="Soil Type">
              <Select
                value={selectedSoilType}
                onValueChange={(val) => {
                  if (val) {
                    form.setValue(
                      "soilType",
                      val as SoilRecordPayloadInput["soilType"]
                    );
                  }
                }}
              >
                <SelectTrigger id="soilTypeSelect" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SOIL_TYPES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper
              id="phLevel"
              label="pH Level (0–14)"
              required
              error={form.formState.errors.phLevel?.message}
            >
              <Input
                id="phLevel"
                type="number"
                step="0.1"
                {...form.register("phLevel", { valueAsNumber: true })}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="fertilityRating"
              label="Fertility Rating"
              required
            >
              <Select
                value={selectedRating}
                onValueChange={(val) => {
                  if (val) {
                    form.setValue(
                      "fertility.fertilityRating",
                      val as "low" | "moderate" | "optimal" | "high"
                    );
                  }
                }}
              >
                <SelectTrigger id="fertilityRating" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="moderate">Moderate</SelectItem>
                  <SelectItem value="optimal">Optimal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </FormFieldWrapper>

            <FormFieldWrapper id="organicMatter" label="Organic Matter (%)">
              <Input
                id="organicMatter"
                type="number"
                step="0.1"
                {...form.register("organicMatterPercent")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="nitrogenPpm" label="Nitrogen N (ppm)">
              <Input
                id="nitrogenPpm"
                type="number"
                step="0.1"
                {...form.register("fertility.nitrogenPpm")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="phosphorusPpm" label="Phosphorus P (ppm)">
              <Input
                id="phosphorusPpm"
                type="number"
                step="0.1"
                {...form.register("fertility.phosphorusPpm")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper id="potassiumPpm" label="Potassium K (ppm)">
              <Input
                id="potassiumPpm"
                type="number"
                step="0.1"
                {...form.register("fertility.potassiumPpm")}
              />
            </FormFieldWrapper>
          </div>

          <FormFieldWrapper id="recommendations" label="Agronomy Recommendations">
            <Textarea
              id="recommendations"
              rows={2}
              placeholder="Lime, compost, or NPK amendment recommendations"
              {...form.register("recommendations")}
            />
          </FormFieldWrapper>
        </form>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Soil Record"
        description="Remove this soil testing record?"
        confirmLabel="Delete Record"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDelete}
      />
    </div>
  );
}
