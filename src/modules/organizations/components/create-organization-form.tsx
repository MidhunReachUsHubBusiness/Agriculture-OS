"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Building2 } from "lucide-react";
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
  createOrganizationSchema,
  organizationBusinessTypes,
  type CreateOrganizationInput,
} from "../schemas/organization.schema";
import type {
  OrganizationDTO,
  UserOrganizationSummary,
} from "../services/organization.service";

const BUSINESS_TYPE_LABELS: Record<
  (typeof organizationBusinessTypes)[number],
  string
> = {
  commercial_farm: "Commercial Farm",
  agribusiness: "Agribusiness Enterprise",
  cooperative: "Agricultural Cooperative",
  greenhouse: "Greenhouse & Horticulture",
  livestock_mixed: "Mixed Crop & Livestock",
  other: "Other Agricultural Entity",
};

export function CreateOrganizationForm() {
  const router = useRouter();
  const { update } = useSession();

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrganizationInput>({
    resolver: zodResolver(
      createOrganizationSchema
    ) as unknown as Resolver<CreateOrganizationInput>,
    defaultValues: {
      name: "",
      legalName: "",
      businessType: "commercial_farm",
      registrationNumber: "",
      taxId: "",
      description: "",
      contact: { email: "", phone: "", website: "" },
      address: {
        line1: "",
        line2: "",
        city: "",
        state: "",
        postalCode: "",
        country: "",
      },
      logo: { url: "" },
      preferences: {
        currency: "USD",
        timezone: "UTC",
        areaUnit: "hectares",
        weightUnit: "kg",
        fiscalYearStartMonth: 1,
        dateFormat: "YYYY-MM-DD",
        allowNegativeInventory: false,
      },
    },
  });

  const businessType = useWatch({ control, name: "businessType" });
  const areaUnit = useWatch({ control, name: "preferences.areaUnit" });
  const weightUnit = useWatch({ control, name: "preferences.weightUnit" });
  const dateFormat = useWatch({ control, name: "preferences.dateFormat" });

  const onSubmit = async (values: CreateOrganizationInput) => {
    try {
      const { data: createdOrg } = await apiFetch<OrganizationDTO>(
        "/api/organizations",
        {
          method: "POST",
          body: JSON.stringify(values),
        }
      );

      const { data: switched } = await apiFetch<UserOrganizationSummary>(
        "/api/organizations/switch",
        {
          method: "POST",
          body: JSON.stringify({ organizationId: createdOrg.id }),
        }
      );

      await update({
        activeOrganizationId: switched.organizationId,
        activeOrganizationName: switched.name,
        activeRoleId: switched.roleId,
        activeRoleName: switched.roleName,
        permissions: switched.permissions,
      });

      toast.success(`Organization "${createdOrg.name}" created`);
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to create organization"
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      <FormSection
        title="Business Identity"
        description="Core agricultural organization details and legal registration."
      >
        <FormFieldWrapper
          id="name"
          label="Organization Name"
          required
          error={errors.name?.message}
        >
          <Input
            id="name"
            placeholder="e.g. Green Valley Estates"
            {...register("name")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="legalName"
          label="Legal Entity Name"
          error={errors.legalName?.message}
        >
          <Input
            id="legalName"
            placeholder="e.g. Green Valley Holdings LLC"
            {...register("legalName")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="businessType"
          label="Business Type"
          required
          error={errors.businessType?.message}
        >
          <Select
            value={businessType}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "businessType",
                  val as CreateOrganizationInput["businessType"]
                );
              }
            }}
          >
            <SelectTrigger id="businessType" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {organizationBusinessTypes.map((type) => (
                <SelectItem key={type} value={type}>
                  {BUSINESS_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="registrationNumber"
          label="Registration Number"
          error={errors.registrationNumber?.message}
        >
          <Input
            id="registrationNumber"
            placeholder="Optional business registration ID"
            {...register("registrationNumber")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="taxId"
          label="Tax ID / VAT"
          error={errors.taxId?.message}
        >
          <Input
            id="taxId"
            placeholder="Optional tax identifier"
            {...register("taxId")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="logoUrl"
          label="Organization Logo URL"
          hint="Optional HTTPS logo URL (or upload an image later in Organization Settings)."
          error={errors.logo?.url?.message}
        >
          <Input
            id="logoUrl"
            placeholder="https://example.com/logo.png"
            {...register("logo.url")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="description"
          label="Business Description"
          error={errors.description?.message}
          className="sm:col-span-2"
        >
          <Textarea
            id="description"
            rows={3}
            placeholder="Brief overview of crops, estates, or agribusiness operations"
            {...register("description")}
          />
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Contact & Address"
        description="Primary corporate contact channels and headquarters location."
      >
        <FormFieldWrapper
          id="contactEmail"
          label="Business Email"
          error={errors.contact?.email?.message}
        >
          <Input
            id="contactEmail"
            type="email"
            placeholder="operations@company.com"
            {...register("contact.email")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="contactPhone"
          label="Business Phone"
          error={errors.contact?.phone?.message}
        >
          <Input
            id="contactPhone"
            placeholder="+1-555-0100"
            {...register("contact.phone")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="website"
          label="Website"
          error={errors.contact?.website?.message}
        >
          <Input
            id="website"
            placeholder="https://company.com"
            {...register("contact.website")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="country"
          label="Country"
          error={errors.address?.country?.message}
        >
          <Input
            id="country"
            placeholder="e.g. United States"
            {...register("address.country")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="line1"
          label="Address Line 1"
          error={errors.address?.line1?.message}
        >
          <Input
            id="line1"
            placeholder="Street address"
            {...register("address.line1")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="city"
          label="City"
          error={errors.address?.city?.message}
        >
          <Input id="city" placeholder="City" {...register("address.city")} />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="state"
          label="State / Region"
          error={errors.address?.state?.message}
        >
          <Input
            id="state"
            placeholder="State or province"
            {...register("address.state")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="postalCode"
          label="Postal Code"
          error={errors.address?.postalCode?.message}
        >
          <Input
            id="postalCode"
            placeholder="Postal / ZIP code"
            {...register("address.postalCode")}
          />
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Operational Preferences"
        description="Default units, currency, and calendar settings for this organization."
      >
        <FormFieldWrapper
          id="currency"
          label="Currency (ISO 3-letter)"
          error={errors.preferences?.currency?.message}
        >
          <Input
            id="currency"
            maxLength={3}
            placeholder="USD"
            {...register("preferences.currency")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="timezone"
          label="Timezone"
          error={errors.preferences?.timezone?.message}
        >
          <Input
            id="timezone"
            placeholder="UTC"
            {...register("preferences.timezone")}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="areaUnit"
          label="Land Area Unit"
          error={errors.preferences?.areaUnit?.message}
        >
          <Select
            value={areaUnit}
            onValueChange={(val) => {
              if (val) {
                setValue("preferences.areaUnit", val as "acres" | "hectares");
              }
            }}
          >
            <SelectTrigger id="areaUnit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hectares">Hectares (ha)</SelectItem>
              <SelectItem value="acres">Acres (ac)</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="weightUnit"
          label="Harvest Weight Unit"
          error={errors.preferences?.weightUnit?.message}
        >
          <Select
            value={weightUnit}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "preferences.weightUnit",
                  val as "kg" | "tonnes" | "lbs"
                );
              }
            }}
          >
            <SelectTrigger id="weightUnit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="kg">Kilograms (kg)</SelectItem>
              <SelectItem value="tonnes">Metric Tonnes (t)</SelectItem>
              <SelectItem value="lbs">Pounds (lbs)</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="fiscalYearStartMonth"
          label="Fiscal Year Start Month (1–12)"
          error={errors.preferences?.fiscalYearStartMonth?.message}
        >
          <Input
            id="fiscalYearStartMonth"
            type="number"
            min={1}
            max={12}
            {...register("preferences.fiscalYearStartMonth", {
              valueAsNumber: true,
            })}
          />
        </FormFieldWrapper>

        <FormFieldWrapper
          id="dateFormat"
          label="Date Format"
          error={errors.preferences?.dateFormat?.message}
        >
          <Select
            value={dateFormat}
            onValueChange={(val) => {
              if (val) {
                setValue(
                  "preferences.dateFormat",
                  val as "YYYY-MM-DD" | "MM/DD/YYYY" | "DD/MM/YYYY"
                );
              }
            }}
          >
            <SelectTrigger id="dateFormat" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
              <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
              <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
            </SelectContent>
          </Select>
        </FormFieldWrapper>
      </FormSection>

      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={isSubmitting}>
          <Building2 className="size-4" />
          {isSubmitting ? "Creating Organization..." : "Create Organization"}
        </Button>
      </div>
    </form>
  );
}
