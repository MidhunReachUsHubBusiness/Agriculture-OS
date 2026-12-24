"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper, FormSection } from "@/components/shared/form-field";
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
import { SOIL_TYPES } from "@/modules/farms/constants/farm.constants";
import {
  CROP_CATEGORIES,
  CROP_STATUSES,
  WATER_REQUIREMENT_LEVELS,
  YIELD_UNITS,
} from "../constants/crop.constants";
import {
  cropPayloadSchema,
  type CropPayloadInput,
} from "../schemas/crop.schema";
import type { CropDTO } from "../services/crop.service";

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function CropForm({
  mode,
  initialCrop,
  onSuccess,
  onCancel,
}: {
  mode: "create" | "edit";
  initialCrop?: CropDTO;
  onSuccess?: (crop: CropDTO) => void;
  onCancel?: () => void;
}) {
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CropPayloadInput>({
    resolver: zodResolver(
      cropPayloadSchema
    ) as unknown as Resolver<CropPayloadInput>,
    defaultValues: initialCrop
      ? {
          name: initialCrop.name,
          code: initialCrop.code,
          scientificName: initialCrop.scientificName ?? "",
          category: initialCrop.category,
          status: initialCrop.status,
          description: initialCrop.description ?? "",
          imageUrl: initialCrop.imageUrl ?? "",
          configuration: {
            defaultDurationDays: initialCrop.configuration.defaultDurationDays,
            idealPhMin: initialCrop.configuration.idealPhMin,
            idealPhMax: initialCrop.configuration.idealPhMax,
            idealTempMinC: initialCrop.configuration.idealTempMinC,
            idealTempMaxC: initialCrop.configuration.idealTempMaxC,
            waterRequirementLevel:
              initialCrop.configuration.waterRequirementLevel,
            spacingRowCm: initialCrop.configuration.spacingRowCm,
            spacingPlantCm: initialCrop.configuration.spacingPlantCm,
            defaultYieldPerHectare:
              initialCrop.configuration.defaultYieldPerHectare,
            yieldUnit: initialCrop.configuration.yieldUnit,
            supportsTransplanting:
              initialCrop.configuration.supportsTransplanting,
            recommendedSoilTypes:
              initialCrop.configuration.recommendedSoilTypes ?? [],
          },
        }
      : {
          name: "",
          code: "",
          scientificName: "",
          category: "cereal",
          status: "active",
          description: "",
          imageUrl: "",
          configuration: {
            defaultDurationDays: 120,
            idealPhMin: null,
            idealPhMax: null,
            idealTempMinC: null,
            idealTempMaxC: null,
            waterRequirementLevel: "moderate",
            spacingRowCm: null,
            spacingPlantCm: null,
            defaultYieldPerHectare: null,
            yieldUnit: "tonnes",
            supportsTransplanting: false,
            recommendedSoilTypes: [],
          },
        },
  });

  const category = useWatch({ control, name: "category" });
  const status = useWatch({ control, name: "status" });
  const waterLevel = useWatch({
    control,
    name: "configuration.waterRequirementLevel",
  });
  const yieldUnit = useWatch({ control, name: "configuration.yieldUnit" });
  const supportsTransplanting = useWatch({
    control,
    name: "configuration.supportsTransplanting",
  });
  const selectedSoilTypes =
    useWatch({
      control,
      name: "configuration.recommendedSoilTypes",
    }) ?? [];

  function toggleSoilType(soil: (typeof SOIL_TYPES)[number]) {
    const exists = selectedSoilTypes.includes(soil);
    const next = exists
      ? selectedSoilTypes.filter((s) => s !== soil)
      : [...selectedSoilTypes, soil];
    setValue("configuration.recommendedSoilTypes", next, {
      shouldValidate: true,
    });
  }

  async function onSubmit(values: CropPayloadInput) {
    try {
      const endpoint =
        mode === "create"
          ? "/api/crops"
          : `/api/crops/${initialCrop?.id ?? ""}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await apiFetch<CropDTO>(endpoint, {
        method,
        body: JSON.stringify(values),
      });
      toast.success(
        mode === "create" ? "Crop registered successfully" : "Crop updated"
      );
      onSuccess?.(res.data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save crop"
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <FormSection
        title="Crop Identity & Classification"
        description="Core crop catalogue profile and botanical classification."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormFieldWrapper id="crop-name" label="Crop Name" required error={errors.name?.message}>
            <Input
              id="crop-name"
              placeholder="e.g., Winter Wheat"
              {...register("name")}
            />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-code"
            label="Crop Code"
            required
            hint="Unique uppercase identifier (e.g., WHT-WNT)"
            error={errors.code?.message}
          >
            <Input id="crop-code" placeholder="WHT-01" {...register("code")} />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-scientific"
            label="Scientific Name"
            error={errors.scientificName?.message}
          >
            <Input
              id="crop-scientific"
              placeholder="e.g., Triticum aestivum"
              {...register("scientificName")}
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="crop-category" label="Category" required error={errors.category?.message}>
            <Select
              value={category}
              onValueChange={(val) => {
                if (val) {
                  setValue("category", val as CropPayloadInput["category"], {
                    shouldValidate: true,
                  });
                }
              }}
            >
              <SelectTrigger id="crop-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CROP_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {formatLabel(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
          <FormFieldWrapper id="crop-status" label="Status" error={errors.status?.message}>
            <Select
              value={status}
              onValueChange={(val) => {
                if (val) {
                  setValue("status", val as CropPayloadInput["status"], {
                    shouldValidate: true,
                  });
                }
              }}
            >
              <SelectTrigger id="crop-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CROP_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {formatLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
          <FormFieldWrapper id="crop-image" label="Image URL (optional)" error={errors.imageUrl?.message}>
            <Input id="crop-image" placeholder="https://..." {...register("imageUrl")} />
          </FormFieldWrapper>
        </div>
        <FormFieldWrapper id="crop-desc" label="Description" error={errors.description?.message}>
          <Textarea
            id="crop-desc"
            rows={3}
            placeholder="Agronomic characteristics, market usage, and growing remarks..."
            {...register("description")}
          />
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Crop-Specific Configuration"
        description="Default agronomic guidelines used when planning cultivation cycles."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <FormFieldWrapper
            id="crop-duration"
            label="Default Cycle Duration (Days)"
            required
            error={errors.configuration?.defaultDurationDays?.message}
          >
            <Input
              id="crop-duration"
              type="number"
              min={1}
              {...register("configuration.defaultDurationDays", {
                valueAsNumber: true,
              })}
            />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-water"
            label="Water Requirement"
            error={errors.configuration?.waterRequirementLevel?.message}
          >
            <Select
              value={waterLevel}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "configuration.waterRequirementLevel",
                    val as CropPayloadInput["configuration"]["waterRequirementLevel"],
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="crop-water">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WATER_REQUIREMENT_LEVELS.map((lvl) => (
                  <SelectItem key={lvl} value={lvl}>
                    {formatLabel(lvl)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-yield-unit"
            label="Default Yield Unit"
            error={errors.configuration?.yieldUnit?.message}
          >
            <Select
              value={yieldUnit}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "configuration.yieldUnit",
                    val as CropPayloadInput["configuration"]["yieldUnit"],
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="crop-yield-unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {YIELD_UNITS.map((u) => (
                  <SelectItem key={u} value={u}>
                    {formatLabel(u)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="crop-yield-default"
            label="Baseline Yield / ha"
            error={errors.configuration?.defaultYieldPerHectare?.message}
          >
            <Input
              id="crop-yield-default"
              type="number"
              step="0.01"
              placeholder="e.g., 7.5"
              {...register("configuration.defaultYieldPerHectare")}
            />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-ph-min"
            label="Ideal Min pH"
            error={errors.configuration?.idealPhMin?.message}
          >
            <Input
              id="crop-ph-min"
              type="number"
              step="0.1"
              min={0}
              max={14}
              placeholder="6.0"
              {...register("configuration.idealPhMin")}
            />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-ph-max"
            label="Ideal Max pH"
            error={errors.configuration?.idealPhMax?.message}
          >
            <Input
              id="crop-ph-max"
              type="number"
              step="0.1"
              min={0}
              max={14}
              placeholder="7.5"
              {...register("configuration.idealPhMax")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="crop-temp-min"
            label="Min Temp (°C)"
            error={errors.configuration?.idealTempMinC?.message}
          >
            <Input
              id="crop-temp-min"
              type="number"
              step="0.5"
              placeholder="10"
              {...register("configuration.idealTempMinC")}
            />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-temp-max"
            label="Max Temp (°C)"
            error={errors.configuration?.idealTempMaxC?.message}
          >
            <Input
              id="crop-temp-max"
              type="number"
              step="0.5"
              placeholder="28"
              {...register("configuration.idealTempMaxC")}
            />
          </FormFieldWrapper>
          <FormFieldWrapper
            id="crop-row-spacing"
            label="Row Spacing (cm)"
            error={errors.configuration?.spacingRowCm?.message}
          >
            <Input
              id="crop-row-spacing"
              type="number"
              step="1"
              placeholder="75"
              {...register("configuration.spacingRowCm")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="crop-plant-spacing"
            label="Plant Spacing (cm)"
            error={errors.configuration?.spacingPlantCm?.message}
          >
            <Input
              id="crop-plant-spacing"
              type="number"
              step="1"
              placeholder="30"
              {...register("configuration.spacingPlantCm")}
            />
          </FormFieldWrapper>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Checkbox
            id="supports-transplanting"
            checked={Boolean(supportsTransplanting)}
            onCheckedChange={(checked) =>
              setValue(
                "configuration.supportsTransplanting",
                Boolean(checked),
                { shouldValidate: true }
              )
            }
          />
          <label
            htmlFor="supports-transplanting"
            className="text-sm font-medium text-foreground cursor-pointer"
          >
            Supports nursery raising & transplanting lifecycle stage
          </label>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">
            Recommended Soil Types
          </p>
          <div className="flex flex-wrap gap-2">
            {SOIL_TYPES.map((soil) => {
              const active = selectedSoilTypes.includes(soil);
              return (
                <button
                  key={soil}
                  type="button"
                  onClick={() => toggleSoilType(soil)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {formatLabel(soil)}
                </button>
              );
            })}
          </div>
        </div>
      </FormSection>

      <div className="flex items-center justify-end gap-3 border-t pt-4">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          <Save className="size-4" />
          {isSubmitting
            ? "Saving..."
            : mode === "create"
              ? "Register Crop"
              : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
