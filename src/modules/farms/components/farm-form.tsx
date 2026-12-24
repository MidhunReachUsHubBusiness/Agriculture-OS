"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Save, Upload } from "lucide-react";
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
import type { OrganizationMemberDTO } from "@/modules/organizations/services/membership.service";
import {
  farmPayloadSchema,
  type FarmPayloadInput,
} from "../schemas/farm.schema";
import type { FarmDTO } from "../services/farm.service";

export function FarmForm({
  mode,
  initialFarm,
  managers,
  onSuccess,
}: {
  mode: "create" | "edit";
  initialFarm?: FarmDTO;
  managers: OrganizationMemberDTO[];
  onSuccess?: (farm: FarmDTO) => void;
}) {
  const router = useRouter();
  const [uploadingImage, setUploadingImage] = useState(false);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FarmPayloadInput>({
    resolver: zodResolver(
      farmPayloadSchema
    ) as unknown as Resolver<FarmPayloadInput>,
    defaultValues: initialFarm
      ? {
          name: initialFarm.name,
          code: initialFarm.code,
          farmType: initialFarm.farmType,
          status: initialFarm.status,
          totalArea: initialFarm.totalArea,
          location: {
            addressLine1: initialFarm.location.addressLine1 ?? "",
            addressLine2: initialFarm.location.addressLine2 ?? "",
            city: initialFarm.location.city ?? "",
            state: initialFarm.location.state ?? "",
            postalCode: initialFarm.location.postalCode ?? "",
            country: initialFarm.location.country ?? "",
            climateZone: initialFarm.location.climateZone ?? "",
            coordinates: {
              latitude: initialFarm.location.coordinates?.latitude ?? null,
              longitude: initialFarm.location.coordinates?.longitude ?? null,
            },
          },
          managerMembershipId: initialFarm.managerMembershipId ?? null,
          ownership: {
            type: initialFarm.ownership.type,
            ownerEntityName: initialFarm.ownership.ownerEntityName ?? "",
            leaseProvider: initialFarm.ownership.leaseProvider ?? "",
            leaseReference: initialFarm.ownership.leaseReference ?? "",
            leaseStartDate: initialFarm.ownership.leaseStartDate
              ? (initialFarm.ownership.leaseStartDate.slice(0, 10) as unknown as Date)
              : null,
            leaseEndDate: initialFarm.ownership.leaseEndDate
              ? (initialFarm.ownership.leaseEndDate.slice(0, 10) as unknown as Date)
              : null,
            annualLeaseCost: initialFarm.ownership.annualLeaseCost ?? null,
            currency: initialFarm.ownership.currency ?? "USD",
          },
          coverImage: {
            url: initialFarm.coverImage.url ?? "",
            key: initialFarm.coverImage.key ?? "",
            provider: initialFarm.coverImage.provider ?? null,
          },
          notes: initialFarm.notes ?? "",
        }
      : {
          name: "",
          code: "",
          farmType: "crop",
          status: "active",
          totalArea: { value: 50, unit: "hectares" },
          location: {
            addressLine1: "",
            city: "",
            state: "",
            postalCode: "",
            country: "",
            climateZone: "",
            coordinates: { latitude: null, longitude: null },
          },
          managerMembershipId: null,
          ownership: {
            type: "owned",
            currency: "USD",
          },
          coverImage: { url: "" },
          notes: "",
        },
  });

  const farmType = useWatch({ control, name: "farmType" });
  const status = useWatch({ control, name: "status" });
  const areaUnit = useWatch({ control, name: "totalArea.unit" });
  const managerMembershipId = useWatch({
    control,
    name: "managerMembershipId",
  });
  const ownershipType = useWatch({ control, name: "ownership.type" });

  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiFetch<{
        url: string;
        key: string;
        provider: "s3" | "cloudinary";
      }>("/api/uploads/land-asset", {
        method: "POST",
        body: formData,
      });

      setValue("coverImage.url", data.url);
      setValue("coverImage.key", data.key);
      setValue("coverImage.provider", data.provider);
      toast.success("Farm cover image uploaded");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Image upload failed"
      );
    } finally {
      setUploadingImage(false);
      event.target.value = "";
    }
  };

  const onSubmit = async (values: FarmPayloadInput) => {
    try {
      const endpoint =
        mode === "create"
          ? "/api/farms"
          : `/api/farms/${initialFarm?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const { data } = await apiFetch<FarmDTO>(endpoint, {
        method,
        body: JSON.stringify(values),
      });

      toast.success(
        mode === "create"
          ? `Farm "${data.name}" registered`
          : `Farm "${data.name}" updated`
      );

      if (onSuccess) {
        onSuccess(data);
      } else {
        router.push(`/farms/${data.id}`);
        router.refresh();
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save farm"
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      <FormSection
        title="Farm Identity & Area"
        description="Core estate identifier, farm category, operational status, and land capacity."
      >
        <FormFieldWrapper
          id="farmName"
          label="Farm Name"
          required
          error={errors.name?.message}
        >
          <Input
            id="farmName"
            placeholder="e.g. North Valley Estate"
            {...register("name")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="farmCode"
          label="Farm Code"
          required
          error={errors.code?.message}
        >
          <Input
            id="farmCode"
            placeholder="e.g. NVE-01"
            {...register("code")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="farmType"
          label="Farm Type"
          error={errors.farmType?.message}
        >
          <Select
            value={farmType}
            onValueChange={(val) => {
              if (val) setValue("farmType", val as FarmPayloadInput["farmType"]);
            }}
          >
            <SelectTrigger id="farmType" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="crop">Crop Farm</SelectItem>
              <SelectItem value="horticulture">Horticulture</SelectItem>
              <SelectItem value="greenhouse">Greenhouse</SelectItem>
              <SelectItem value="orchard">Orchard</SelectItem>
              <SelectItem value="mixed">Mixed Operations</SelectItem>
              <SelectItem value="livestock">Livestock / Pasture</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="farmStatus"
          label="Operational Status"
          error={errors.status?.message}
        >
          <Select
            value={status}
            onValueChange={(val) => {
              if (val) setValue("status", val as FarmPayloadInput["status"]);
            }}
          >
            <SelectTrigger id="farmStatus" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="fallow">Fallow</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="totalAreaValue"
          label="Total Land Area"
          required
          error={errors.totalArea?.value?.message}
        >
          <Input
            id="totalAreaValue"
            type="number"
            step="0.01"
            {...register("totalArea.value", { valueAsNumber: true })}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="totalAreaUnit"
          label="Area Unit"
          error={errors.totalArea?.unit?.message}
        >
          <Select
            value={areaUnit}
            onValueChange={(val) => {
              if (val) {
                setValue("totalArea.unit", val as "acres" | "hectares");
              }
            }}
          >
            <SelectTrigger id="totalAreaUnit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hectares">Hectares (ha)</SelectItem>
              <SelectItem value="acres">Acres (ac)</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="managerMembershipId"
          label="Assigned Farm Manager"
          error={errors.managerMembershipId?.message}
          className="sm:col-span-2"
        >
          <Select
            value={managerMembershipId ?? "__none__"}
            onValueChange={(val) => {
              setValue(
                "managerMembershipId",
                !val || val === "__none__" ? null : val
              );
            }}
          >
            <SelectTrigger id="managerMembershipId" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Unassigned</SelectItem>
              {managers
                .filter((m) => m.status === "active")
                .map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} ({m.roleName})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Location & GPS Coordinates"
        description="Physical estate address, climate zone, and optional coordinates."
      >
        <FormFieldWrapper id="addressLine1" label="Address Line 1">
          <Input
            id="addressLine1"
            placeholder="Road / Parcel address"
            {...register("location.addressLine1")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper id="city" label="City / District">
          <Input id="city" {...register("location.city")} />
        </FormFieldWrapper>
        <FormFieldWrapper id="state" label="State / Province">
          <Input id="state" {...register("location.state")} />
        </FormFieldWrapper>
        <FormFieldWrapper id="country" label="Country">
          <Input id="country" {...register("location.country")} />
        </FormFieldWrapper>
        <FormFieldWrapper id="postalCode" label="Postal Code">
          <Input id="postalCode" {...register("location.postalCode")} />
        </FormFieldWrapper>
        <FormFieldWrapper id="climateZone" label="Climate Zone">
          <Input
            id="climateZone"
            placeholder="e.g. Subtropical / USDA Zone 9b"
            {...register("location.climateZone")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="latitude"
          label="GPS Latitude"
          error={errors.location?.coordinates?.latitude?.message}
        >
          <Input
            id="latitude"
            type="number"
            step="any"
            placeholder="e.g. 36.7378"
            {...register("location.coordinates.latitude")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="longitude"
          label="GPS Longitude"
          error={errors.location?.coordinates?.longitude?.message}
        >
          <Input
            id="longitude"
            type="number"
            step="any"
            placeholder="e.g. -119.7871"
            {...register("location.coordinates.longitude")}
          />
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Land Ownership & Lease Details"
        description="Track freehold deeds, lease agreements, and annual lease costs."
      >
        <FormFieldWrapper id="ownershipType" label="Tenure Type">
          <Select
            value={ownershipType}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "ownership.type",
                  val as FarmPayloadInput["ownership"]["type"]
                );
              }
            }}
          >
            <SelectTrigger id="ownershipType" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="owned">Owned</SelectItem>
              <SelectItem value="leased">Leased</SelectItem>
              <SelectItem value="shared">Shared / Joint</SelectItem>
              <SelectItem value="cooperative">Cooperative</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="ownerEntityName" label="Owner / Entity Name">
          <Input
            id="ownerEntityName"
            placeholder="Legal deed holder"
            {...register("ownership.ownerEntityName")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="leaseProvider" label="Landlord / Lease Provider">
          <Input
            id="leaseProvider"
            placeholder="If leased"
            {...register("ownership.leaseProvider")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="leaseReference" label="Lease / Deed Reference">
          <Input
            id="leaseReference"
            placeholder="Contract or parcel ID"
            {...register("ownership.leaseReference")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="leaseStartDate" label="Lease Start Date">
          <Input
            id="leaseStartDate"
            type="date"
            {...register("ownership.leaseStartDate")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="leaseEndDate" label="Lease End Date">
          <Input
            id="leaseEndDate"
            type="date"
            {...register("ownership.leaseEndDate")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="annualLeaseCost" label="Annual Lease Cost">
          <Input
            id="annualLeaseCost"
            type="number"
            step="0.01"
            {...register("ownership.annualLeaseCost")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="coverImageUrl" label="Cover Photo URL">
          <div className="space-y-2">
            <Input
              id="coverImageUrl"
              placeholder="https://..."
              {...register("coverImage.url")}
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline">
              <Upload className="size-3.5" />
              <span>
                {uploadingImage ? "Uploading..." : "Upload Image (S3 / Cloudinary)"}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={uploadingImage}
                onChange={handleImageUpload}
              />
            </label>
          </div>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="farmNotes"
          label="Notes"
          className="sm:col-span-2"
        >
          <Textarea
            id="farmNotes"
            rows={3}
            placeholder="Operational notes, gate access instructions, or zoning remarks"
            {...register("notes")}
          />
        </FormFieldWrapper>
      </FormSection>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          <Save className="size-4" />
          {isSubmitting
            ? "Saving..."
            : mode === "create"
              ? "Register Farm"
              : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
