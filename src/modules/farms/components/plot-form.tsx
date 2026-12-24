"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper, FormSection } from "@/components/shared/form-field";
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
import { apiFetch } from "@/lib/utils/api-client";
import {
  IRRIGATION_TYPES,
  PLOT_STATUSES,
  SOIL_TYPES,
} from "../constants/farm.constants";
import {
  plotPayloadSchema,
  type PlotPayloadInput,
} from "../schemas/farm.schema";
import type { FarmDTO } from "../services/farm.service";
import type { PlotDTO } from "../services/plot.service";

export function PlotForm({
  mode,
  farms,
  defaultFarmId,
  initialPlot,
  onSuccess,
}: {
  mode: "create" | "edit";
  farms: FarmDTO[];
  defaultFarmId?: string;
  initialPlot?: PlotDTO;
  onSuccess?: (plot: PlotDTO) => void;
}) {
  const router = useRouter();

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PlotPayloadInput>({
    resolver: zodResolver(
      plotPayloadSchema
    ) as unknown as Resolver<PlotPayloadInput>,
    defaultValues: initialPlot
      ? {
          farmId: initialPlot.farmId,
          name: initialPlot.name,
          code: initialPlot.code,
          area: initialPlot.area,
          soilType: initialPlot.soilType,
          status: initialPlot.status,
          irrigationType: initialPlot.irrigationType,
          boundaries: {
            description: initialPlot.boundaries.description ?? "",
            shapeType: initialPlot.boundaries.shapeType ?? "polygon",
            coordinates: initialPlot.boundaries.coordinates ?? [],
            elevationMeters: initialPlot.boundaries.elevationMeters ?? null,
            slopePercent: initialPlot.boundaries.slopePercent ?? null,
          },
          gpsCenter: {
            latitude: initialPlot.gpsCenter.latitude ?? null,
            longitude: initialPlot.gpsCenter.longitude ?? null,
          },
          ownership: {
            type: initialPlot.ownership.type,
            landlordName: initialPlot.ownership.landlordName ?? "",
            leaseReference: initialPlot.ownership.leaseReference ?? "",
            leaseStartDate: initialPlot.ownership.leaseStartDate
              ? (initialPlot.ownership.leaseStartDate.slice(0, 10) as unknown as Date)
              : null,
            leaseEndDate: initialPlot.ownership.leaseEndDate
              ? (initialPlot.ownership.leaseEndDate.slice(0, 10) as unknown as Date)
              : null,
            annualLeaseCost: initialPlot.ownership.annualLeaseCost ?? null,
          },
          notes: initialPlot.notes ?? "",
        }
      : {
          farmId: defaultFarmId ?? farms[0]?.id ?? "",
          name: "",
          code: "",
          area: { value: 10, unit: "hectares" },
          soilType: "loam",
          status: "available",
          irrigationType: "drip",
          boundaries: {
            description: "",
            shapeType: "polygon",
            coordinates: [],
            elevationMeters: null,
            slopePercent: null,
          },
          gpsCenter: { latitude: null, longitude: null },
          ownership: { type: "owned" },
          notes: "",
        },
  });

  const farmId = useWatch({ control, name: "farmId" });
  const areaUnit = useWatch({ control, name: "area.unit" });
  const soilType = useWatch({ control, name: "soilType" });
  const status = useWatch({ control, name: "status" });
  const irrigationType = useWatch({ control, name: "irrigationType" });
  const ownershipType = useWatch({ control, name: "ownership.type" });

  const selectedFarm = farms.find((f) => f.id === farmId);

  const onSubmit = async (values: PlotPayloadInput) => {
    try {
      const endpoint =
        mode === "create"
          ? "/api/plots"
          : `/api/plots/${initialPlot?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const { data } = await apiFetch<PlotDTO>(endpoint, {
        method,
        body: JSON.stringify(values),
      });

      toast.success(
        mode === "create"
          ? `Plot "${data.name}" registered`
          : `Plot "${data.name}" updated`
      );

      if (onSuccess) {
        onSuccess(data);
      } else {
        router.push(`/farms/plots/${data.id}`);
        router.refresh();
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save plot"
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      <FormSection
        title="Plot Identity & Farm Allocation"
        description="Every plot must belong to one parent farm and fit within available farm land area."
      >
        <FormFieldWrapper
          id="plotFarmId"
          label="Parent Farm"
          required
          hint={
            selectedFarm
              ? `Remaining farm capacity: ${selectedFarm.remainingHectares} ha of ${selectedFarm.totalAreaHectares} ha`
              : undefined
          }
          error={errors.farmId?.message}
          className="sm:col-span-2"
        >
          <Select
            value={farmId}
            onValueChange={(val) => {
              if (val) setValue("farmId", val);
            }}
          >
            <SelectTrigger id="plotFarmId" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {farms.map((farm) => (
                <SelectItem key={farm.id} value={farm.id}>
                  {farm.name} ({farm.code}) — {farm.remainingHectares} ha free
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="plotName"
          label="Plot Name"
          required
          error={errors.name?.message}
        >
          <Input
            id="plotName"
            placeholder="e.g. North Block A"
            {...register("name")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="plotCode"
          label="Plot Code"
          required
          error={errors.code?.message}
        >
          <Input
            id="plotCode"
            placeholder="e.g. NVE-P01"
            {...register("code")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="plotAreaValue"
          label="Plot Area"
          required
          error={errors.area?.value?.message}
        >
          <Input
            id="plotAreaValue"
            type="number"
            step="0.01"
            {...register("area.value", { valueAsNumber: true })}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="plotAreaUnit" label="Area Unit">
          <Select
            value={areaUnit}
            onValueChange={(val) => {
              if (val) setValue("area.unit", val as "acres" | "hectares");
            }}
          >
            <SelectTrigger id="plotAreaUnit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hectares">Hectares (ha)</SelectItem>
              <SelectItem value="acres">Acres (ac)</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="plotSoilType" label="Soil Classification">
          <Select
            value={soilType}
            onValueChange={(val) => {
              if (val) {
                setValue("soilType", val as PlotPayloadInput["soilType"]);
              }
            }}
          >
            <SelectTrigger id="plotSoilType" className="w-full">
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

        <FormFieldWrapper id="plotStatus" label="Plot Status">
          <Select
            value={status}
            onValueChange={(val) => {
              if (val) setValue("status", val as PlotPayloadInput["status"]);
            }}
          >
            <SelectTrigger id="plotStatus" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLOT_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="irrigationType"
          label="Irrigation System"
          className="sm:col-span-2"
        >
          <Select
            value={irrigationType}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "irrigationType",
                  val as PlotPayloadInput["irrigationType"]
                );
              }
            }}
          >
            <SelectTrigger id="irrigationType" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {IRRIGATION_TYPES.map((ir) => (
                <SelectItem key={ir} value={ir}>
                  {ir.replace("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Boundaries & Optional GPS Coordinates"
        description="Plot geolocation center, elevation, slope, and boundary description."
      >
        <FormFieldWrapper
          id="gpsLat"
          label="Center Latitude"
          error={errors.gpsCenter?.latitude?.message}
        >
          <Input
            id="gpsLat"
            type="number"
            step="any"
            placeholder="e.g. 36.7401"
            {...register("gpsCenter.latitude")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="gpsLng"
          label="Center Longitude"
          error={errors.gpsCenter?.longitude?.message}
        >
          <Input
            id="gpsLng"
            type="number"
            step="any"
            placeholder="e.g. -119.7890"
            {...register("gpsCenter.longitude")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper id="elevationMeters" label="Elevation (meters)">
          <Input
            id="elevationMeters"
            type="number"
            step="0.1"
            {...register("boundaries.elevationMeters")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper id="slopePercent" label="Terrain Slope (%)">
          <Input
            id="slopePercent"
            type="number"
            step="0.1"
            {...register("boundaries.slopePercent")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="boundaryDesc"
          label="Boundary Description"
          className="sm:col-span-2"
        >
          <Textarea
            id="boundaryDesc"
            rows={2}
            placeholder="Describe parcel boundaries, fencing, or bordering landmarks"
            {...register("boundaries.description")}
          />
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Plot Ownership / Lease Tenure"
        description="Track plot-specific ownership or sub-lease terms."
      >
        <FormFieldWrapper id="plotOwnershipType" label="Tenure Type">
          <Select
            value={ownershipType}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "ownership.type",
                  val as PlotPayloadInput["ownership"]["type"]
                );
              }
            }}
          >
            <SelectTrigger id="plotOwnershipType" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="owned">Owned</SelectItem>
              <SelectItem value="leased">Leased</SelectItem>
              <SelectItem value="shared">Shared</SelectItem>
              <SelectItem value="cooperative">Cooperative</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>
        <FormFieldWrapper id="landlordName" label="Landlord / Holder">
          <Input id="landlordName" {...register("ownership.landlordName")} />
        </FormFieldWrapper>
        <FormFieldWrapper id="plotLeaseRef" label="Lease Reference">
          <Input
            id="plotLeaseRef"
            {...register("ownership.leaseReference")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper id="plotLeaseCost" label="Annual Lease Cost">
          <Input
            id="plotLeaseCost"
            type="number"
            step="0.01"
            {...register("ownership.annualLeaseCost")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="plotNotes"
          label="Notes"
          className="sm:col-span-2"
        >
          <Textarea id="plotNotes" rows={2} {...register("notes")} />
        </FormFieldWrapper>
      </FormSection>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          <Save className="size-4" />
          {isSubmitting
            ? "Saving..."
            : mode === "create"
              ? "Register Plot"
              : "Save Plot Changes"}
        </Button>
      </div>
    </form>
  );
}
