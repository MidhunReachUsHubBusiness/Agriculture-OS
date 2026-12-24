"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Droplets,
  Edit2,
  GitBranch,
  Layers,
  Plus,
  Sprout,
  Thermometer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/utils/api-client";
import type { CultivationCycleDTO } from "@/modules/cultivation/services/cultivation.service";
import { RECOMMENDED_STAGE_PRESETS } from "../constants/crop.constants";
import type { LifecycleStageTemplateItem } from "../models/crop-lifecycle-template.model";
import type {
  CropDTO,
  CropLifecycleTemplateDTO,
  CropVarietyDTO,
} from "../services/crop.service";
import { CropForm } from "./crop-form";
import { CropVarietyForm } from "./crop-varieties-view";

interface DraftStageItem {
  stageKey: string;
  name: string;
  description: string;
  estimatedDurationDays: number;
  offsetStartDay: number;
  isRequired: boolean;
  checklistText: string;
}

function toDraftStages(
  stages?: LifecycleStageTemplateItem[],
  supportsTransplanting?: boolean
): DraftStageItem[] {
  if (stages && stages.length > 0) {
    return stages.map((s) => ({
      stageKey: s.stageKey,
      name: s.name,
      description: s.description ?? "",
      estimatedDurationDays: s.estimatedDurationDays,
      offsetStartDay: s.offsetStartDay,
      isRequired: s.isRequired,
      checklistText: (s.checklistItems ?? []).join("\n"),
    }));
  }

  const base: DraftStageItem[] = [
    {
      stageKey: "land_preparation",
      name: "Land preparation",
      description: "Soil tillage, leveling, and basal preparation",
      estimatedDurationDays: 7,
      offsetStartDay: 0,
      isRequired: true,
      checklistText: "Soil test verified\nSeedbed prepared",
    },
    {
      stageKey: "sowing",
      name: "Sowing",
      description: "Seed placement and basal nutrition",
      estimatedDurationDays: 5,
      offsetStartDay: 7,
      isRequired: true,
      checklistText: "Seed rate calibrated",
    },
  ];
  if (supportsTransplanting) {
    base.push({
      stageKey: "transplanting",
      name: "Transplanting",
      description: "Field establishment from nursery seedlings",
      estimatedDurationDays: 6,
      offsetStartDay: 21,
      isRequired: true,
      checklistText: "Seedlings hardened\nRow spacing verified",
    });
  }
  base.push(
    {
      stageKey: "growing",
      name: "Growing",
      description: "Vegetative and reproductive monitoring",
      estimatedDurationDays: 45,
      offsetStartDay: supportsTransplanting ? 27 : 12,
      isRequired: true,
      checklistText: "Canopy & stand count checked",
    },
    {
      stageKey: "harvest_readiness",
      name: "Harvest readiness",
      description: "Maturity, moisture, and quality verification",
      estimatedDurationDays: 7,
      offsetStartDay: supportsTransplanting ? 72 : 57,
      isRequired: true,
      checklistText: "Target maturity confirmed",
    },
    {
      stageKey: "harvested",
      name: "Harvested",
      description: "Crop harvesting completed",
      estimatedDurationDays: 5,
      offsetStartDay: supportsTransplanting ? 79 : 64,
      isRequired: true,
      checklistText: "Yield weighed",
    }
  );
  return base;
}

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function TemplateBuilderModal({
  open,
  onOpenChange,
  crop,
  initialTemplate,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  crop: CropDTO;
  initialTemplate?: CropLifecycleTemplateDTO;
  onSuccess: () => void;
}) {
  const [name, setName] = useState(initialTemplate?.name ?? "");
  const [description, setDescription] = useState(
    initialTemplate?.description ?? ""
  );
  const [isDefault, setIsDefault] = useState(
    initialTemplate?.isDefault ?? crop.templateCount === 0
  );
  const [stages, setStages] = useState<DraftStageItem[]>(() =>
    toDraftStages(
      initialTemplate?.stages,
      crop.configuration.supportsTransplanting
    )
  );
  const [presetToAdd, setPresetToAdd] = useState<string>(
    RECOMMENDED_STAGE_PRESETS[0].stageKey
  );
  const [saving, setSaving] = useState(false);

  function addPresetStage() {
    const preset = RECOMMENDED_STAGE_PRESETS.find(
      (p) => p.stageKey === presetToAdd
    );
    const lastStage = stages[stages.length - 1];
    const nextOffset = lastStage
      ? lastStage.offsetStartDay + lastStage.estimatedDurationDays
      : 0;
    setStages((prev) => [
      ...prev,
      {
        stageKey: preset?.stageKey ?? "custom_stage",
        name: preset?.label ?? "Custom Stage",
        description: "",
        estimatedDurationDays: 7,
        offsetStartDay: nextOffset,
        isRequired: true,
        checklistText: "",
      },
    ]);
  }

  function moveStage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    setStages((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  function updateStage(
    index: number,
    patch: Partial<DraftStageItem>
  ) {
    setStages((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  async function handleSave() {
    if (!name.trim()) {
      toast.error("Template name is required");
      return;
    }
    if (stages.length === 0) {
      toast.error("Add at least one lifecycle stage");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        cropId: crop.id,
        name: name.trim(),
        description: description.trim() || null,
        isDefault,
        stages: stages.map((st, idx) => ({
          order: idx + 1,
          stageKey: st.stageKey || `stage_${idx + 1}`,
          name: st.name.trim() || `Stage ${idx + 1}`,
          description: st.description.trim() || null,
          estimatedDurationDays: Math.max(
            1,
            Number(st.estimatedDurationDays) || 7
          ),
          offsetStartDay: Math.max(0, Number(st.offsetStartDay) || 0),
          isRequired: st.isRequired,
          checklistItems: st.checklistText
            .split(/\r?\n|,/)
            .map((s) => s.trim())
            .filter(Boolean),
        })),
      };

      if (initialTemplate) {
        await apiFetch(`/api/lifecycle-templates/${initialTemplate.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Lifecycle template updated");
      } else {
        await apiFetch("/api/lifecycle-templates", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Lifecycle template created");
      }
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save lifecycle template"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={
        initialTemplate
          ? "Edit Configurable Lifecycle Template"
          : "Create Configurable Lifecycle Template"
      }
      description={`Define custom workflow stages, planned day offsets, and checklists specifically for ${crop.name}.`}
      size="xl"
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormFieldWrapper id="tpl-name" label="Template Name" required>
            <Input
              id="tpl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Irrigated Transplant Workflow"
            />
          </FormFieldWrapper>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <Checkbox
                checked={isDefault}
                onCheckedChange={(checked) => setIsDefault(Boolean(checked))}
              />
              Set as default template for {crop.name}
            </label>
          </div>
        </div>

        <FormFieldWrapper id="tpl-desc" label="Workflow Description">
          <Textarea
            id="tpl-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe growing conditions, seasonal method, or special stage transitions..."
          />
        </FormFieldWrapper>

        <div className="rounded-lg border p-3 space-y-3 bg-muted/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">
                Configured Workflow Stages ({stages.length})
              </p>
              <p className="text-xs text-muted-foreground">
                Order stages independently per crop — skip unneeded stages or
                add custom agronomic checkpoints.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={presetToAdd}
                onValueChange={(v) => {
                  if (v) setPresetToAdd(v);
                }}
              >
                <SelectTrigger size="sm" className="w-44">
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
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={addPresetStage}
              >
                <Plus className="size-3.5" />
                Add Stage
              </Button>
            </div>
          </div>

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {stages.map((st, idx) => (
              <div
                key={`${st.stageKey}-${idx}`}
                className="rounded-md border bg-card p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">#{idx + 1}</Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {st.stageKey}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === 0}
                      onClick={() => moveStage(idx, -1)}
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === stages.length - 1}
                      onClick={() => moveStage(idx, 1)}
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={stages.length <= 1}
                      onClick={() =>
                        setStages((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <FormFieldWrapper id={`tpl-st-name-${idx}`} label="Stage Title">
                    <Input
                      id={`tpl-st-name-${idx}`}
                      value={st.name}
                      onChange={(e) =>
                        updateStage(idx, { name: e.target.value })
                      }
                    />
                  </FormFieldWrapper>
                  <FormFieldWrapper id={`tpl-st-key-${idx}`} label="Stage Key">
                    <Input
                      id={`tpl-st-key-${idx}`}
                      value={st.stageKey}
                      onChange={(e) =>
                        updateStage(idx, {
                          stageKey: e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9_]+/g, "_"),
                        })
                      }
                    />
                  </FormFieldWrapper>
                  <FormFieldWrapper id={`tpl-st-off-${idx}`} label="Offset Day">
                    <Input
                      id={`tpl-st-off-${idx}`}
                      type="number"
                      min={0}
                      value={st.offsetStartDay}
                      onChange={(e) =>
                        updateStage(idx, {
                          offsetStartDay: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </FormFieldWrapper>
                  <FormFieldWrapper id={`tpl-st-dur-${idx}`} label="Duration (Days)">
                    <Input
                      id={`tpl-st-dur-${idx}`}
                      type="number"
                      min={1}
                      value={st.estimatedDurationDays}
                      onChange={(e) =>
                        updateStage(idx, {
                          estimatedDurationDays: Math.max(
                            1,
                            Number(e.target.value) || 1
                          ),
                        })
                      }
                    />
                  </FormFieldWrapper>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormFieldWrapper id={`tpl-st-desc-${idx}`} label="Stage Notes / Guidelines">
                    <Input
                      id={`tpl-st-desc-${idx}`}
                      value={st.description}
                      onChange={(e) =>
                        updateStage(idx, { description: e.target.value })
                      }
                      placeholder="Key stage objective..."
                    />
                  </FormFieldWrapper>
                  <FormFieldWrapper id={`tpl-st-chk-${idx}`} label="Checklist Items (one per line or comma-separated)">
                    <Input
                      id={`tpl-st-chk-${idx}`}
                      value={st.checklistText}
                      onChange={(e) =>
                        updateStage(idx, { checklistText: e.target.value })
                      }
                      placeholder="e.g., Soil checked, Calibration complete"
                    />
                  </FormFieldWrapper>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <Checkbox
                    checked={st.isRequired}
                    onCheckedChange={(checked) =>
                      updateStage(idx, { isRequired: Boolean(checked) })
                    }
                  />
                  Required stage (cannot be skipped during cultivation execution)
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? "Saving Template..." : "Save Lifecycle Template"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}

export function CropDetailView({
  crop,
  varieties,
  templates,
  recentCycles,
  canUpdate,
  canDelete,
  canCreateVarietiesOrTemplates,
  canPlanCultivation,
}: {
  crop: CropDTO;
  varieties: CropVarietyDTO[];
  templates: CropLifecycleTemplateDTO[];
  recentCycles: CultivationCycleDTO[];
  canUpdate: boolean;
  canDelete: boolean;
  canCreateVarietiesOrTemplates: boolean;
  canPlanCultivation: boolean;
}) {
  const router = useRouter();
  const [editCropOpen, setEditCropOpen] = useState(false);
  const [deleteCropOpen, setDeleteCropOpen] = useState(false);
  const [deletingCrop, setDeletingCrop] = useState(false);

  const [varietyModalOpen, setVarietyModalOpen] = useState(false);
  const [editingVariety, setEditingVariety] = useState<
    CropVarietyDTO | undefined
  >(undefined);
  const [deleteVarietyTarget, setDeleteVarietyTarget] =
    useState<CropVarietyDTO | null>(null);
  const [deletingVariety, setDeletingVariety] = useState(false);

  const [templateModalKey, setTemplateModalKey] = useState(0);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<
    CropLifecycleTemplateDTO | undefined
  >(undefined);
  const [deleteTemplateTarget, setDeleteTemplateTarget] =
    useState<CropLifecycleTemplateDTO | null>(null);
  const [deletingTemplate, setDeletingTemplate] = useState(false);

  async function handleDeleteCrop() {
    setDeletingCrop(true);
    try {
      await apiFetch(`/api/crops/${crop.id}`, { method: "DELETE" });
      toast.success("Crop deleted");
      router.push("/crops");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cannot delete crop");
      setDeleteCropOpen(false);
    } finally {
      setDeletingCrop(false);
    }
  }

  async function handleDeleteVariety() {
    if (!deleteVarietyTarget) return;
    setDeletingVariety(true);
    try {
      await apiFetch(`/api/crop-varieties/${deleteVarietyTarget.id}`, {
        method: "DELETE",
      });
      toast.success("Variety deleted");
      setDeleteVarietyTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete variety"
      );
    } finally {
      setDeletingVariety(false);
    }
  }

  async function handleDeleteTemplate() {
    if (!deleteTemplateTarget) return;
    setDeletingTemplate(true);
    try {
      await apiFetch(`/api/lifecycle-templates/${deleteTemplateTarget.id}`, {
        method: "DELETE",
      });
      toast.success("Lifecycle template deleted");
      setDeleteTemplateTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Cannot delete lifecycle template"
      );
    } finally {
      setDeletingTemplate(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canPlanCultivation && (
          <Link
            href={`/cultivation/new?cropId=${crop.id}`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus className="size-4" />
            Plan Cultivation Cycle
          </Link>
        )}
        {canUpdate && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditCropOpen(true)}
          >
            <Edit2 className="size-4" />
            Edit Crop
          </Button>
        )}
        {canDelete && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteCropOpen(true)}
          >
            <Trash2 className="size-4" />
            Delete Crop
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Default Cycle"
          value={`${crop.configuration.defaultDurationDays}d`}
          subtitle={
            crop.configuration.supportsTransplanting
              ? "Supports transplanting"
              : "Direct field establishment"
          }
          badge={formatLabel(crop.category)}
          icon={Sprout}
        />
        <StatCard
          title="Water Requirement"
          value={formatLabel(crop.configuration.waterRequirementLevel)}
          subtitle={
            crop.configuration.defaultYieldPerHectare != null
              ? `Baseline: ${crop.configuration.defaultYieldPerHectare} ${crop.configuration.yieldUnit}/ha`
              : "Baseline yield not set"
          }
          icon={Droplets}
        />
        <StatCard
          title="Ideal Soil & Climate"
          value={
            crop.configuration.idealPhMin != null &&
            crop.configuration.idealPhMax != null
              ? `pH ${crop.configuration.idealPhMin}–${crop.configuration.idealPhMax}`
              : "pH Flexible"
          }
          subtitle={
            crop.configuration.idealTempMinC != null &&
            crop.configuration.idealTempMaxC != null
              ? `${crop.configuration.idealTempMinC}°C to ${crop.configuration.idealTempMaxC}°C`
              : "Temperature range flexible"
          }
          icon={Thermometer}
        />
        <StatCard
          title="Configured Templates"
          value={templates.length}
          subtitle={`${varieties.length} registered varieties`}
          icon={GitBranch}
        />
      </div>

      <Tabs defaultValue="templates" className="space-y-4">
        <TabsList>
          <TabsTrigger value="templates">
            Lifecycle Templates ({templates.length})
          </TabsTrigger>
          <TabsTrigger value="varieties">
            Varieties ({varieties.length})
          </TabsTrigger>
          <TabsTrigger value="profile">Agronomic Profile</TabsTrigger>
          <TabsTrigger value="cycles">
            Cultivation Cycles ({recentCycles.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold">
                Configurable Crop Lifecycle Templates
              </h3>
              <p className="text-sm text-muted-foreground">
                Different crops follow tailored workflows. Build one or more
                reusable stage sequences for {crop.name}.
              </p>
            </div>
            {canCreateVarietiesOrTemplates && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingTemplate(undefined);
                  setTemplateModalKey((k) => k + 1);
                  setTemplateModalOpen(true);
                }}
              >
                <Plus className="size-4" />
                New Lifecycle Template
              </Button>
            )}
          </div>

          {templates.length === 0 ? (
            <EmptyState
              title="No lifecycle templates defined yet"
              description={`Define a custom lifecycle workflow for ${crop.name} with ordered stages, day offsets, and checklists.`}
            />
          ) : (
            <div className="grid gap-4">
              {templates.map((tpl) => (
                <Card key={tpl.id}>
                  <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-base">{tpl.name}</CardTitle>
                        {tpl.isDefault && (
                          <Badge variant="default">Default</Badge>
                        )}
                      </div>
                      {tpl.description && (
                        <CardDescription className="mt-1">
                          {tpl.description}
                        </CardDescription>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {canUpdate && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingTemplate(tpl);
                            setTemplateModalKey((k) => k + 1);
                            setTemplateModalOpen(true);
                          }}
                        >
                          <Edit2 className="size-3.5" />
                          Edit Stages
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTemplateTarget(tpl)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {tpl.stages.map((stage) => (
                        <div
                          key={`${tpl.id}-${stage.order}-${stage.stageKey}`}
                          className="rounded-lg border p-3 text-sm space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-foreground">
                              {stage.order}. {stage.name}
                            </span>
                            <Badge variant="outline" className="text-[11px]">
                              {stage.isRequired ? "Required" : "Optional"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Day +{stage.offsetStartDay} ·{" "}
                            {stage.estimatedDurationDays} days
                          </p>
                          {stage.description && (
                            <p className="text-xs text-muted-foreground">
                              {stage.description}
                            </p>
                          )}
                          {stage.checklistItems.length > 0 && (
                            <ul className="pt-1 space-y-0.5 text-xs text-muted-foreground">
                              {stage.checklistItems.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-center gap-1.5"
                                >
                                  <CheckCircle2 className="size-3 text-primary shrink-0" />
                                  <span className="truncate">{item}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="varieties" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold">Crop Varieties</h3>
              <p className="text-sm text-muted-foreground">
                Registered cultivars for {crop.name} with specific maturity and
                yield profiles.
              </p>
            </div>
            {canCreateVarietiesOrTemplates && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingVariety(undefined);
                  setVarietyModalOpen(true);
                }}
              >
                <Plus className="size-4" />
                Add Variety
              </Button>
            )}
          </div>

          {varieties.length === 0 ? (
            <EmptyState
              title="No varieties registered"
              description={`Add cultivars for ${crop.name} to track seed rates, maturity days, and disease tolerance.`}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {varieties.map((v) => (
                <Card key={v.id}>
                  <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-base">{v.name}</CardTitle>
                      <CardDescription className="font-mono text-xs">
                        {v.code} · {v.maturityDays} days maturity
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge
                        variant={
                          v.status === "active" ? "default" : "secondary"
                        }
                      >
                        {v.status}
                      </Badge>
                      {canUpdate && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingVariety(v);
                            setVarietyModalOpen(true);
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
                          onClick={() => setDeleteVarietyTarget(v)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground space-y-1">
                    <p>
                      Expected Yield:{" "}
                      <span className="font-medium text-foreground">
                        {v.expectedYieldPerHectare != null
                          ? `${v.expectedYieldPerHectare} ${v.yieldUnit}/ha`
                          : "—"}
                      </span>{" "}
                      · Seed Rate:{" "}
                      <span className="font-medium text-foreground">
                        {v.seedRatePerHectareKg != null
                          ? `${v.seedRatePerHectareKg} kg/ha`
                          : "—"}
                      </span>
                    </p>
                    {v.diseaseResistance && (
                      <p>Resistance: {v.diseaseResistance}</p>
                    )}
                    {v.qualityTraits && <p>Quality: {v.qualityTraits}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Agronomic Specifications
              </CardTitle>
              <CardDescription>
                Baseline configuration applied when initializing cultivation cycles.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Scientific Name</p>
                <p className="font-medium italic">
                  {crop.scientificName ?? "Not specified"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Row / Plant Spacing</p>
                <p className="font-medium">
                  {crop.configuration.spacingRowCm ?? "—"} cm ×{" "}
                  {crop.configuration.spacingPlantCm ?? "—"} cm
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Transplanting Support
                </p>
                <p className="font-medium">
                  {crop.configuration.supportsTransplanting
                    ? "Yes (nursery & transplanting)"
                    : "Direct sowing"}
                </p>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-xs text-muted-foreground mb-1.5">
                  Recommended Soil Types
                </p>
                {crop.configuration.recommendedSoilTypes.length === 0 ? (
                  <p className="text-muted-foreground">Any soil profile</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {crop.configuration.recommendedSoilTypes.map((s) => (
                      <Badge key={s} variant="outline">
                        {formatLabel(s)}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-xs text-muted-foreground mb-1">Description</p>
                <p className="text-foreground">
                  {crop.description ?? "No crop description provided."}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cycles" className="space-y-4">
          {recentCycles.length === 0 ? (
            <EmptyState
              title="No cultivation cycles yet"
              description={`Schedule the first cultivation cycle for ${crop.name}.`}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {recentCycles.map((cycle) => (
                <Card key={cycle.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/cultivation/${cycle.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {cycle.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {cycle.farmName} · {cycle.plotName}
                        </p>
                      </div>
                      <Badge variant="outline" className="capitalize">
                        {formatLabel(cycle.status)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="size-3.5" />
                      {cycle.cultivatedArea.value} {cycle.cultivatedArea.unit} ·{" "}
                      {cycle.stageProgress.completed}/
                      {cycle.stageProgress.total} stages
                    </span>
                    <Link
                      href={`/cultivation/${cycle.id}/timeline`}
                      className="font-medium text-primary hover:underline"
                    >
                      Timeline →
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <FormModal
        open={editCropOpen}
        onOpenChange={setEditCropOpen}
        title={`Edit Crop — ${crop.name}`}
        description="Update crop identity, water profile, temperature/pH bounds, and soil compatibility."
        size="xl"
      >
        <CropForm
          mode="edit"
          initialCrop={crop}
          onCancel={() => setEditCropOpen(false)}
          onSuccess={() => {
            setEditCropOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <FormModal
        open={varietyModalOpen}
        onOpenChange={setVarietyModalOpen}
        title={editingVariety ? "Edit Variety" : `Add Variety for ${crop.name}`}
        size="lg"
      >
        <CropVarietyForm
          crops={[crop]}
          fixedCropId={crop.id}
          initialVariety={editingVariety}
          onCancel={() => setVarietyModalOpen(false)}
          onSuccess={() => {
            setVarietyModalOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      {templateModalOpen && (
        <TemplateBuilderModal
          key={templateModalKey}
          open={templateModalOpen}
          onOpenChange={setTemplateModalOpen}
          crop={crop}
          initialTemplate={editingTemplate}
          onSuccess={() => router.refresh()}
        />
      )}

      <ConfirmDialog
        open={deleteCropOpen}
        onOpenChange={setDeleteCropOpen}
        title="Delete Crop"
        description={`Delete "${crop.name}"? Deletion is automatically blocked if varieties, lifecycle templates, or cultivation cycles reference this crop.`}
        confirmLabel="Delete Crop"
        variant="destructive"
        isLoading={deletingCrop}
        onConfirm={handleDeleteCrop}
      />

      <ConfirmDialog
        open={Boolean(deleteVarietyTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteVarietyTarget(null);
        }}
        title="Delete Variety"
        description={`Delete "${deleteVarietyTarget?.name ?? ""}"? Blocked if linked to any cultivation cycle.`}
        confirmLabel="Delete Variety"
        variant="destructive"
        isLoading={deletingVariety}
        onConfirm={handleDeleteVariety}
      />

      <ConfirmDialog
        open={Boolean(deleteTemplateTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTemplateTarget(null);
        }}
        title="Delete Lifecycle Template"
        description={`Delete "${deleteTemplateTarget?.name ?? ""}"? Blocked if any cultivation cycle uses this template.`}
        confirmLabel="Delete Template"
        variant="destructive"
        isLoading={deletingTemplate}
        onConfirm={handleDeleteTemplate}
      />
    </div>
  );
}
