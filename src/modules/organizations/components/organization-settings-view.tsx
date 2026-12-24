"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Building2, Save, Upload } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/utils/api-client";
import {
  organizationBusinessTypes,
  updateOrganizationSchema,
  type UpdateOrganizationInput,
} from "../schemas/organization.schema";
import type { OrganizationDTO } from "../services/organization.service";

export function OrganizationSettingsView({
  organization,
  canManage,
}: {
  organization: OrganizationDTO;
  canManage: boolean;
}) {
  const router = useRouter();
  const { update } = useSession();
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateOrganizationInput>({
    resolver: zodResolver(
      updateOrganizationSchema
    ) as unknown as Resolver<UpdateOrganizationInput>,
    defaultValues: {
      name: organization.name,
      slug: organization.slug,
      legalName: organization.legalName ?? "",
      businessType: organization.businessType,
      registrationNumber: organization.registrationNumber ?? "",
      taxId: organization.taxId ?? "",
      description: organization.description ?? "",
      contact: {
        email: organization.contact.email ?? "",
        phone: organization.contact.phone ?? "",
        website: organization.contact.website ?? "",
      },
      address: {
        line1: organization.address.line1 ?? "",
        line2: organization.address.line2 ?? "",
        city: organization.address.city ?? "",
        state: organization.address.state ?? "",
        postalCode: organization.address.postalCode ?? "",
        country: organization.address.country ?? "",
      },
      logo: {
        url: organization.logo.url ?? "",
        key: organization.logo.key ?? "",
        provider: organization.logo.provider ?? null,
      },
      preferences: {
        ...organization.preferences,
        allowNegativeInventory:
          organization.preferences.allowNegativeInventory ?? false,
      },
    },
  });

  const logoUrl = useWatch({ control, name: "logo.url" });
  const businessType = useWatch({ control, name: "businessType" });
  const areaUnit = useWatch({ control, name: "preferences.areaUnit" });
  const weightUnit = useWatch({ control, name: "preferences.weightUnit" });
  const dateFormat = useWatch({ control, name: "preferences.dateFormat" });
  const allowNegativeInventory = useWatch({
    control,
    name: "preferences.allowNegativeInventory",
  });

  const handleLogoUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const { data } = await apiFetch<{
        url: string;
        key: string;
        provider: "s3" | "cloudinary";
      }>("/api/uploads/logo", {
        method: "POST",
        body: formData,
      });

      setValue("logo.url", data.url, { shouldDirty: true });
      setValue("logo.key", data.key, { shouldDirty: true });
      setValue("logo.provider", data.provider, { shouldDirty: true });
      toast.success("Logo uploaded. Save settings to persist changes.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Logo upload failed"
      );
    } finally {
      setUploadingLogo(false);
      event.target.value = "";
    }
  };

  const onSubmit = async (values: UpdateOrganizationInput) => {
    if (!canManage) return;

    try {
      const { data } = await apiFetch<OrganizationDTO>(
        "/api/organizations/current",
        {
          method: "PATCH",
          body: JSON.stringify(values),
        }
      );

      await update({
        activeOrganizationId: data.id,
        activeOrganizationName: data.name,
      });

      toast.success("Organization settings saved");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save organization settings"
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {!canManage && (
        <div className="rounded-lg border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
          You have read-only access (<Badge variant="outline">organization.view</Badge>).
          Updating settings requires the <code>organization.manage</code> permission.
        </div>
      )}

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList>
          <TabsTrigger value="general">Business Info</TabsTrigger>
          <TabsTrigger value="contact">Contact & Address</TabsTrigger>
          <TabsTrigger value="preferences">Branding & Preferences</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <FormSection
            title="Organization & Legal Profile"
            description="Core identity, business classification, and tax details."
          >
            <FormFieldWrapper
              id="name"
              label="Organization Name"
              required
              error={errors.name?.message}
            >
              <Input id="name" disabled={!canManage} {...register("name")} />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="slug"
              label="Organization Slug"
              required
              error={errors.slug?.message}
            >
              <Input id="slug" disabled={!canManage} {...register("slug")} />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="legalName"
              label="Legal Name"
              error={errors.legalName?.message}
            >
              <Input
                id="legalName"
                disabled={!canManage}
                {...register("legalName")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="businessType"
              label="Business Type"
              error={errors.businessType?.message}
            >
              <Select
                disabled={!canManage}
                value={businessType}
                onValueChange={(val) => {
                  if (val) {
                    setValue(
                      "businessType",
                      val as UpdateOrganizationInput["businessType"]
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
                      {type.replace("_", " ")}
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
                disabled={!canManage}
                {...register("registrationNumber")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="taxId"
              label="Tax ID / VAT"
              error={errors.taxId?.message}
            >
              <Input id="taxId" disabled={!canManage} {...register("taxId")} />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="description"
              label="Description"
              error={errors.description?.message}
              className="sm:col-span-2"
            >
              <Textarea
                id="description"
                rows={3}
                disabled={!canManage}
                {...register("description")}
              />
            </FormFieldWrapper>
          </FormSection>
        </TabsContent>

        <TabsContent value="contact">
          <FormSection
            title="Contact Details & Business Address"
            description="Official contact channels and physical office location."
          >
            <FormFieldWrapper
              id="contactEmail"
              label="Business Email"
              error={errors.contact?.email?.message}
            >
              <Input
                id="contactEmail"
                type="email"
                disabled={!canManage}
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
                disabled={!canManage}
                {...register("contact.phone")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="website"
              label="Website"
              error={errors.contact?.website?.message}
              className="sm:col-span-2"
            >
              <Input
                id="website"
                disabled={!canManage}
                {...register("contact.website")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="line1"
              label="Address Line 1"
              error={errors.address?.line1?.message}
            >
              <Input
                id="line1"
                disabled={!canManage}
                {...register("address.line1")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="line2"
              label="Address Line 2"
              error={errors.address?.line2?.message}
            >
              <Input
                id="line2"
                disabled={!canManage}
                {...register("address.line2")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="city"
              label="City"
              error={errors.address?.city?.message}
            >
              <Input
                id="city"
                disabled={!canManage}
                {...register("address.city")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="state"
              label="State / Province"
              error={errors.address?.state?.message}
            >
              <Input
                id="state"
                disabled={!canManage}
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
                disabled={!canManage}
                {...register("address.postalCode")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="country"
              label="Country"
              error={errors.address?.country?.message}
            >
              <Input
                id="country"
                disabled={!canManage}
                {...register("address.country")}
              />
            </FormFieldWrapper>
          </FormSection>
        </TabsContent>

        <TabsContent value="preferences" className="space-y-4">
          <FormSection
            title="Organization Logo"
            description="Upload a PNG/JPEG/WEBP logo (up to 2 MB via S3/Cloudinary) or configure an HTTPS logo URL."
          >
            <div className="flex items-center gap-4 sm:col-span-2">
              <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt={`${organization.name} logo`}
                    width={64}
                    height={64}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover"
                  />
                ) : (
                  <Building2 className="size-7 text-muted-foreground" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <FormFieldWrapper
                  id="logoUrl"
                  label="Logo URL"
                  error={errors.logo?.url?.message}
                >
                  <Input
                    id="logoUrl"
                    disabled={!canManage}
                    placeholder="https://..."
                    {...register("logo.url")}
                  />
                </FormFieldWrapper>

                {canManage && (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted">
                    <Upload className="size-3.5" />
                    <span>
                      {uploadingLogo
                        ? "Uploading..."
                        : "Upload File (S3 / Cloudinary)"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={uploadingLogo}
                      onChange={handleLogoUpload}
                    />
                  </label>
                )}
              </div>
            </div>
          </FormSection>

          <FormSection
            title="Regional & Measurement Preferences"
            description="Standardized units used across operational reports and finance."
          >
            <FormFieldWrapper
              id="currency"
              label="Currency"
              error={errors.preferences?.currency?.message}
            >
              <Input
                id="currency"
                maxLength={3}
                disabled={!canManage}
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
                disabled={!canManage}
                {...register("preferences.timezone")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="areaUnit"
              label="Area Unit"
              error={errors.preferences?.areaUnit?.message}
            >
              <Select
                disabled={!canManage}
                value={areaUnit}
                onValueChange={(val) => {
                  if (val) {
                    setValue(
                      "preferences.areaUnit",
                      val as "acres" | "hectares"
                    );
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
              label="Weight Unit"
              error={errors.preferences?.weightUnit?.message}
            >
              <Select
                disabled={!canManage}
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
                disabled={!canManage}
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
                disabled={!canManage}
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

            <div className="sm:col-span-2 flex items-center gap-2.5 rounded-lg border p-3 bg-muted/20">
              <Checkbox
                id="allowNegativeInventory"
                disabled={!canManage}
                checked={Boolean(allowNegativeInventory)}
                onCheckedChange={(checked) =>
                  setValue(
                    "preferences.allowNegativeInventory",
                    Boolean(checked)
                  )
                }
              />
              <label
                htmlFor="allowNegativeInventory"
                className="text-sm text-foreground cursor-pointer"
              >
                Allow negative stock balances during stock-out / cultivation consumption (override default strict stock prevention)
              </label>
            </div>
          </FormSection>
        </TabsContent>
      </Tabs>

      {canManage && (
        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            <Save className="size-4" />
            {isSubmitting ? "Saving..." : "Save Organization Settings"}
          </Button>
        </div>
      )}
    </form>
  );
}
