"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { CalendarCheck2, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper, FormSection } from "@/components/shared/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/utils/api-client";
import {
  RECOMMENDED_STAGE_PRESETS,
  YIELD_UNITS,
} from "@/modules/crops/constants/crop.constants";
import type {
  CropDTO,
  CropLifecycleTemplateDTO,
  CropVarietyDTO,
} from "@/modules/crops/services/crop.service";
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import type { PlotDTO } from "@/modules/farms/services/plot.service";
import type { OrganizationMemberDTO } from "@/modules/organizations/services/membership.service";
import { CULTIVATION_STATUSES } from "../constants/cultivation.constants";
import {
  cultivationCyclePayloadSchema,
  type CultivationCyclePayloadInput,
} from "../schemas/cultivation.schema";
import type { CultivationCycleDTO } from "../services/cultivation.service";

function addDaysIso(startIso: string, days: number): string {
  const base = startIso ? new Date(startIso) : new Date();
  if (Number.isNaN(base.getTime())) return "";
  const target = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return target.toISOString().slice(0, 10);
}

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function CreateCultivationForm({
  farms,
  plots,
  crops,
  varieties,
  templates,
  managers,
  defaultFarmId,
  defaultPlotId,
  defaultCropId,
}: {
  farms: FarmDTO[];
  plots: PlotDTO[];
  crops: CropDTO[];
  varieties: CropVarietyDTO[];
  templates: CropLifecycleTemplateDTO[];
  managers: OrganizationMemberDTO[];
  defaultFarmId?: string;
  defaultPlotId?: string;
  defaultCropId?: string;
}) {
  const router = useRouter();
  const initialPlot = plots.find((p) => p.id === defaultPlotId);
  const initialFarmId = initialPlot?.farmId ?? defaultFarmId ?? farms[0]?.id ?? "";
  const firstPlotInFarm =
    plots.find((p) => p.farmId === initialFarmId)?.id ?? "";
  const initialCropId = defaultCropId ?? crops[0]?.id ?? "";
  const initialCrop = crops.find((c) => c.id === initialCropId);
  const initialTemplates = templates.filter((t) => t.cropId === initialCropId);
  const defaultTemplateId =
    initialTemplates.find((t) => t.isDefault)?.id ??
    initialTemplates[0]?.id ??
    null;

  const todayIso = new Date().toISOString().slice(0, 10);
  const initialDuration = initialCrop?.configuration.defaultDurationDays ?? 120;

  const [useCustomStages, setUseCustomStages] = useState(
    !defaultTemplateId
  );
  const [customStages, setCustomStages] = useState<
    {
      stageKey: string;
      name: string;
      estimatedDurationDays: number;
      offsetStartDay: number;
      isRequired: boolean;
    }[]
  >([
    {
      stageKey: "land_preparation",
      name: "Land preparation",
      estimatedDurationDays: 7,
      offsetStartDay: 0,
      isRequired: true,
    },
    {
      stageKey: "sowing",
      name: "Sowing",
      estimatedDurationDays: 5,
      offsetStartDay: 7,
      isRequired: true,
    },
    {
      stageKey: "growing",
      name: "Growing",
      estimatedDurationDays: 60,
      offsetStartDay: 12,
      isRequired: true,
    },
    {
      stageKey: "harvest_readiness",
      name: "Harvest readiness",
      estimatedDurationDays: 7,
      offsetStartDay: 72,
      isRequired: true,
    },
    {
      stageKey: "harvested",
      name: "Harvested",
      estimatedDurationDays: 5,
      offsetStartDay: 79,
      isRequired: true,
    },
  ]);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CultivationCyclePayloadInput>({
    resolver: zodResolver(
      cultivationCyclePayloadSchema
    ) as unknown as Resolver<CultivationCyclePayloadInput>,
    defaultValues: {
      farmId: initialFarmId,
      plotId: initialPlot?.id ?? firstPlotInFarm,
      cropId: initialCropId,
      varietyId: null,
      lifecycleTemplateId: defaultTemplateId,
      name: "",
      code: "",
      seasonLabel: "",
      startDate: todayIso as unknown as Date,
      expectedHarvestDate: addDaysIso(todayIso, initialDuration) as unknown as Date,
      cultivatedArea: {
        value: initialPlot?.area.value ?? 1,
        unit: initialPlot?.area.unit ?? "hectares",
      },
      expectedYield: {
        quantity: 10,
        unit: initialCrop?.configuration.yieldUnit ?? "tonnes",
      },
      managerMembershipId: null,
      status: "planned",
      notes: "",
    },
  });

  const selectedFarmId = useWatch({ control, name: "farmId" });
  const selectedPlotId = useWatch({ control, name: "plotId" });
  const selectedCropId = useWatch({ control, name: "cropId" });
  const selectedVarietyId = useWatch({ control, name: "varietyId" });
  const selectedTemplateId = useWatch({ control, name: "lifecycleTemplateId" });
  const areaUnit = useWatch({ control, name: "cultivatedArea.unit" });
  const yieldUnit = useWatch({ control, name: "expectedYield.unit" });
  const selectedStatus = useWatch({ control, name: "status" });
  const selectedManagerId = useWatch({ control, name: "managerMembershipId" });
  const startDateRaw = useWatch({ control, name: "startDate" });

  const filteredPlots = useMemo(
    () => plots.filter((p) => p.farmId === selectedFarmId),
    [plots, selectedFarmId]
  );

  const selectedPlot = useMemo(
    () => filteredPlots.find((p) => p.id === selectedPlotId),
    [filteredPlots, selectedPlotId]
  );

  const filteredVarieties = useMemo(
    () =>
      varieties.filter(
        (v) => v.cropId === selectedCropId && v.status === "active"
      ),
    [varieties, selectedCropId]
  );

  const filteredTemplates = useMemo(
    () => templates.filter((t) => t.cropId === selectedCropId),
    [templates, selectedCropId]
  );

  const selectedTemplate = useMemo(
    () => filteredTemplates.find((t) => t.id === selectedTemplateId),
    [filteredTemplates, selectedTemplateId]
  );

  function handleFarmChange(nextFarmId: string) {
    setValue("farmId", nextFarmId, { shouldValidate: true });
    const nextPlot = plots.find((p) => p.farmId === nextFarmId);
    if (nextPlot) {
      setValue("plotId", nextPlot.id, { shouldValidate: true });
      setValue("cultivatedArea.value", nextPlot.area.value, {
        shouldValidate: true,
      });
      setValue("cultivatedArea.unit", nextPlot.area.unit, {
        shouldValidate: true,
      });
    } else {
      setValue("plotId", "", { shouldValidate: true });
    }
  }

  function handleCropChange(nextCropId: string) {
    setValue("cropId", nextCropId, { shouldValidate: true });
    setValue("varietyId", null, { shouldValidate: true });

    const nextCrop = crops.find((c) => c.id === nextCropId);
    const matchingTemplates = templates.filter((t) => t.cropId === nextCropId);
    const defaultTpl =
      matchingTemplates.find((t) => t.isDefault) ?? matchingTemplates[0];
    setValue("lifecycleTemplateId", defaultTpl?.id ?? null, {
      shouldValidate: true,
    });
    setUseCustomStages(!defaultTpl);

    if (nextCrop) {
      const startIso = String(startDateRaw || todayIso).slice(0, 10);
      setValue(
        "expectedHarvestDate",
        addDaysIso(startIso, nextCrop.configuration.defaultDurationDays) as unknown as Date,
        { shouldValidate: true }
      );
      setValue("expectedYield.unit", nextCrop.configuration.yieldUnit, {
        shouldValidate: true,
      });
    }
  }

  async function onSubmit(values: CultivationCyclePayloadInput) {
    try {
      const payload: CultivationCyclePayloadInput = {
        ...values,
        lifecycleTemplateId: useCustomStages
          ? null
          : values.lifecycleTemplateId,
        customStages: useCustomStages
          ? customStages.map((s, idx) => ({
              order: idx + 1,
              stageKey: s.stageKey,
              name: s.name,
              estimatedDurationDays: s.estimatedDurationDays,
              offsetStartDay: s.offsetStartDay,
              isRequired: s.isRequired,
              checklistItems: [],
            }))
          : undefined,
      };

      const res = await apiFetch<CultivationCycleDTO>("/api/cultivation", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success("Cultivation cycle created with configured lifecycle stages");
      router.push(`/cultivation/${res.data.id}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to create cultivation cycle"
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <FormSection
        title="Land & Crop Assignment"
        description="Bind this cultivation cycle to an estate plot, crop profile, cultivar variety, and field manager."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormFieldWrapper id="cyc-farm" label="Farm" required error={errors.farmId?.message}>
            <Select
              value={selectedFarmId}
              onValueChange={(val) => {
                if (val) handleFarmChange(val);
              }}
            >
              <SelectTrigger id="cyc-farm">
                <SelectValue placeholder="Select farm" />
              </SelectTrigger>
              <SelectContent>
                {farms.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name} ({f.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="cyc-plot"
            label="Land Plot"
            required
            hint={
              selectedPlot
                ? `Plot capacity: ${selectedPlot.areaHectares} ha (${selectedPlot.soilType} soil, ${selectedPlot.irrigationType})`
                : undefined
            }
            error={errors.plotId?.message}
          >
            <Select
              value={selectedPlotId}
              onValueChange={(val) => {
                if (val) {
                  setValue("plotId", val, { shouldValidate: true });
                  const plt = filteredPlots.find((p) => p.id === val);
                  if (plt) {
                    setValue("cultivatedArea.value", plt.area.value, {
                      shouldValidate: true,
                    });
                    setValue("cultivatedArea.unit", plt.area.unit, {
                      shouldValidate: true,
                    });
                  }
                }
              }}
            >
              <SelectTrigger id="cyc-plot">
                <SelectValue placeholder="Select plot" />
              </SelectTrigger>
              <SelectContent>
                {filteredPlots.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.areaHectares} ha · {p.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="cyc-crop" label="Crop" required error={errors.cropId?.message}>
            <Select
              value={selectedCropId}
              onValueChange={(val) => {
                if (val) handleCropChange(val);
              }}
            >
              <SelectTrigger id="cyc-crop">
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

          <FormFieldWrapper
            id="cyc-variety"
            label="Crop Variety (optional)"
            error={errors.varietyId?.message}
          >
            <Select
              value={selectedVarietyId ?? "none"}
              onValueChange={(val) => {
                if (val) {
                  const nextId = val === "none" ? null : val;
                  setValue("varietyId", nextId, { shouldValidate: true });
                  const v = filteredVarieties.find((item) => item.id === nextId);
                  if (v) {
                    const startIso = String(startDateRaw || todayIso).slice(0, 10);
                    setValue(
                      "expectedHarvestDate",
                      addDaysIso(startIso, v.maturityDays) as unknown as Date,
                      { shouldValidate: true }
                    );
                    setValue("expectedYield.unit", v.yieldUnit, {
                      shouldValidate: true,
                    });
                  }
                }
              }}
            >
              <SelectTrigger id="cyc-variety">
                <SelectValue placeholder="Standard cultivar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No specific variety</SelectItem>
                {filteredVarieties.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({v.maturityDays}d)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
        </div>
      </FormSection>

      <FormSection
        title="Cultivation Plan & Targets"
        description="Define schedule window, cultivated footprint (validated against plot capacity), and target harvest yield."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <FormFieldWrapper
            id="cyc-name"
            label="Cultivation Name"
            required
            error={errors.name?.message}
          >
            <Input
              id="cyc-name"
              placeholder="e.g., Kharif Wheat Plot A"
              {...register("name")}
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="cyc-code" label="Cycle Code" required error={errors.code?.message}>
            <Input id="cyc-code" placeholder="CYC-2026-WHT01" {...register("code")} />
          </FormFieldWrapper>
          <FormFieldWrapper id="cyc-season" label="Season Label" error={errors.seasonLabel?.message}>
            <Input id="cyc-season" placeholder="e.g., Spring / Rabi 2026" {...register("seasonLabel")} />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="cyc-start"
            label="Start Date"
            required
            error={errors.startDate?.message}
          >
            <Input id="cyc-start" type="date" {...register("startDate")} />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="cyc-harvest"
            label="Expected Harvest Date"
            required
            error={errors.expectedHarvestDate?.message}
          >
            <Input id="cyc-harvest" type="date" {...register("expectedHarvestDate")} />
          </FormFieldWrapper>
          <FormFieldWrapper id="cyc-status" label="Initial Status" error={errors.status?.message}>
            <Select
              value={selectedStatus}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "status",
                    val as CultivationCyclePayloadInput["status"],
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="cyc-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CULTIVATION_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {formatLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="cyc-area"
            label="Cultivated Area"
            required
            error={errors.cultivatedArea?.value?.message}
          >
            <Input
              id="cyc-area"
              type="number"
              step="0.01"
              min="0.01"
              {...register("cultivatedArea.value", { valueAsNumber: true })}
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="cyc-area-unit" label="Area Unit" error={errors.cultivatedArea?.unit?.message}>
            <Select
              value={areaUnit}
              onValueChange={(val) => {
                if (val === "hectares" || val === "acres") {
                  setValue("cultivatedArea.unit", val, {
                    shouldValidate: true,
                  });
                }
              }}
            >
              <SelectTrigger id="cyc-area-unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hectares">Hectares (ha)</SelectItem>
                <SelectItem value="acres">Acres</SelectItem>
              </SelectContent>
            </Select>
          </FormFieldWrapper>
          <FormFieldWrapper
            id="cyc-manager"
            label="Assigned Manager"
            error={errors.managerMembershipId?.message}
          >
            <Select
              value={selectedManagerId ?? "none"}
              onValueChange={(val) => {
                if (val) {
                  setValue("managerMembershipId", val === "none" ? null : val, {
                    shouldValidate: true,
                  });
                }
              }}
            >
              <SelectTrigger id="cyc-manager">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {managers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} ({m.roleName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="cyc-yield"
            label="Expected Yield"
            required
            error={errors.expectedYield?.quantity?.message}
          >
            <Input
              id="cyc-yield"
              type="number"
              step="0.01"
              min="0"
              {...register("expectedYield.quantity", { valueAsNumber: true })}
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="cyc-yield-unit" label="Yield Unit" error={errors.expectedYield?.unit?.message}>
            <Select
              value={yieldUnit}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "expectedYield.unit",
                    val as CultivationCyclePayloadInput["expectedYield"]["unit"],
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="cyc-yield-unit">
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
        </div>

        <FormFieldWrapper id="cyc-notes" label="Planning Notes" error={errors.notes?.message}>
          <Textarea
            id="cyc-notes"
            rows={2}
            placeholder="Special agronomic preparations, basal fertilization plan, or contract notes..."
            {...register("notes")}
          />
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Configurable Crop Lifecycle Workflow"
        description="Materialize stages from a crop template or tailor a custom stage sequence for this planting."
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {filteredTemplates.length > 0 && !useCustomStages ? (
            <div className="w-full max-w-md">
              <FormFieldWrapper id="cyc-template" label="Lifecycle Template">
                <Select
                  value={selectedTemplateId ?? ""}
                  onValueChange={(val) => {
                    if (val) {
                      setValue("lifecycleTemplateId", val, {
                        shouldValidate: true,
                      });
                    }
                  }}
                >
                  <SelectTrigger id="cyc-template">
                    <SelectValue placeholder="Choose template" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredTemplates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} ({t.stages.length} stages
                        {t.isDefault ? " · Default" : ""})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormFieldWrapper>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {filteredTemplates.length === 0
                ? "This crop has no saved templates yet — define custom stages below."
                : "Customizing stage list specifically for this cultivation cycle."}
            </p>
          )}

          {filteredTemplates.length > 0 && (
            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
              <Checkbox
                checked={useCustomStages}
                onCheckedChange={(checked) =>
                  setUseCustomStages(Boolean(checked))
                }
              />
              Override with custom stages for this cycle
            </label>
          )}
        </div>

        {!useCustomStages && selectedTemplate ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-2">
            {selectedTemplate.stages.map((st) => (
              <div
                key={`${st.order}-${st.stageKey}`}
                className="rounded-md border bg-muted/20 p-2.5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {st.order}. {st.name}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    Day +{st.offsetStartDay}
                  </Badge>
                </div>
                <p className="text-muted-foreground">
                  {st.estimatedDurationDays} days ·{" "}
                  {st.isRequired ? "Required" : "Optional"}
                </p>
                {st.checklistItems.length > 0 && (
                  <p className="inline-flex items-center gap-1 text-muted-foreground">
                    <CheckCircle2 className="size-3 text-primary" />
                    {st.checklistItems.length} checklist items
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            {customStages.map((st, idx) => (
              <div
                key={`${st.stageKey}-${idx}`}
                className="grid gap-2 rounded-md border p-2.5 sm:grid-cols-5 items-end bg-card"
              >
                <FormFieldWrapper id={`cyc-cs-preset-${idx}`} label={`#${idx + 1} Preset`}>
                  <Select
                    value={st.stageKey}
                    onValueChange={(val) => {
                      if (val) {
                        const preset = RECOMMENDED_STAGE_PRESETS.find(
                          (p) => p.stageKey === val
                        );
                        setCustomStages((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  stageKey: val,
                                  name: preset?.label ?? item.name,
                                }
                              : item
                          )
                        );
                      }
                    }}
                  >
                    <SelectTrigger id={`cyc-cs-preset-${idx}`} size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RECOMMENDED_STAGE_PRESETS.map((p) => (
                        <SelectItem key={p.stageKey} value={p.stageKey}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormFieldWrapper>
                <FormFieldWrapper id={`cyc-cs-name-${idx}`} label="Stage Name">
                  <Input
                    id={`cyc-cs-name-${idx}`}
                    value={st.name}
                    onChange={(e) =>
                      setCustomStages((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                  />
                </FormFieldWrapper>
                <FormFieldWrapper id={`cyc-cs-off-${idx}`} label="Offset Day">
                  <Input
                    id={`cyc-cs-off-${idx}`}
                    type="number"
                    min={0}
                    value={st.offsetStartDay}
                    onChange={(e) =>
                      setCustomStages((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                offsetStartDay: Number(e.target.value) || 0,
                              }
                            : item
                        )
                      )
                    }
                  />
                </FormFieldWrapper>
                <FormFieldWrapper id={`cyc-cs-dur-${idx}`} label="Duration (d)">
                  <Input
                    id={`cyc-cs-dur-${idx}`}
                    type="number"
                    min={1}
                    value={st.estimatedDurationDays}
                    onChange={(e) =>
                      setCustomStages((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                estimatedDurationDays: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              }
                            : item
                        )
                      )
                    }
                  />
                </FormFieldWrapper>
                <div className="flex items-center justify-between gap-2 pb-1">
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <Checkbox
                      checked={st.isRequired}
                      onCheckedChange={(checked) =>
                        setCustomStages((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, isRequired: Boolean(checked) }
                              : item
                          )
                        )
                      }
                    />
                    Required
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={customStages.length <= 1}
                    className="text-destructive hover:text-destructive"
                    onClick={() =>
                      setCustomStages((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const last = customStages[customStages.length - 1];
                setCustomStages((prev) => [
                  ...prev,
                  {
                    stageKey: "irrigation",
                    name: "Irrigation",
                    estimatedDurationDays: 7,
                    offsetStartDay: last
                      ? last.offsetStartDay + last.estimatedDurationDays
                      : 0,
                    isRequired: false,
                  },
                ]);
              }}
            >
              <Plus className="size-3.5" />
              Add Custom Stage
            </Button>
          </div>
        )}
      </FormSection>

      <div className="flex items-center justify-end gap-3 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          <CalendarCheck2 className="size-4" />
          {isSubmitting ? "Scheduling..." : "Create Cultivation Cycle"}
        </Button>
      </div>
    </form>
  );
}
