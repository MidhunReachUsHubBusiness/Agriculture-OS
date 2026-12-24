import { z } from "zod";
import { PERMISSIONS } from "@/lib/auth/types";
import {
  emailSchema,
  nonEmptyStringSchema,
  objectIdSchema,
  slugSchema,
} from "@/lib/validations/common";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalUrl = z
  .string()
  .trim()
  .url("Must be a valid URL (including https://)")
  .max(500)
  .optional()
  .nullable()
  .or(z.literal(""));

const optionalEmail = z
  .union([emailSchema, z.literal(""), z.null()])
  .optional();

export const organizationBusinessTypes = [
  "commercial_farm",
  "agribusiness",
  "cooperative",
  "greenhouse",
  "livestock_mixed",
  "other",
] as const;

export const organizationPayloadSchema = z.object({
  name: nonEmptyStringSchema("Organization name", 140),
  slug: slugSchema.optional(),
  legalName: optionalText(160),
  businessType: z.enum(organizationBusinessTypes).default("commercial_farm"),
  registrationNumber: optionalText(80),
  taxId: optionalText(80),
  description: optionalText(1000),
  contact: z
    .object({
      email: optionalEmail,
      phone: optionalText(40),
      website: optionalUrl,
    })
    .default({}),
  address: z
    .object({
      line1: optionalText(160),
      line2: optionalText(160),
      city: optionalText(80),
      state: optionalText(80),
      postalCode: optionalText(30),
      country: optionalText(80),
    })
    .default({}),
  logo: z
    .object({
      url: optionalUrl,
      key: optionalText(300),
      provider: z.enum(["s3", "cloudinary", "external"]).nullable().optional(),
    })
    .default({}),
  preferences: z
    .object({
      currency: z.string().trim().length(3).toUpperCase().default("USD"),
      timezone: z.string().trim().min(1).max(80).default("UTC"),
      areaUnit: z.enum(["acres", "hectares"]).default("hectares"),
      weightUnit: z.enum(["kg", "tonnes", "lbs"]).default("kg"),
      fiscalYearStartMonth: z.coerce.number().int().min(1).max(12).default(1),
      dateFormat: z
        .enum(["YYYY-MM-DD", "MM/DD/YYYY", "DD/MM/YYYY"])
        .default("YYYY-MM-DD"),
      allowNegativeInventory: z.boolean().default(false),
    })
    .default({
      currency: "USD",
      timezone: "UTC",
      areaUnit: "hectares",
      weightUnit: "kg",
      fiscalYearStartMonth: 1,
      dateFormat: "YYYY-MM-DD",
      allowNegativeInventory: false,
    }),
});

export const createOrganizationSchema = organizationPayloadSchema;
export const updateOrganizationSchema = organizationPayloadSchema;

export const switchOrganizationSchema = z.object({
  organizationId: objectIdSchema,
});

export const rolePayloadSchema = z.object({
  name: nonEmptyStringSchema("Role name", 80),
  description: optionalText(400),
  permissions: z
    .array(z.enum(PERMISSIONS))
    .min(1, "Select at least one permission"),
});

export const createInvitationSchema = z.object({
  email: emailSchema,
  roleId: objectIdSchema,
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, "Invalid invitation token"),
});

export const updateMembershipRoleSchema = z.object({
  roleId: objectIdSchema,
});

export const suspendMembershipSchema = z.object({
  reason: optionalText(300),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type RolePayloadInput = z.infer<typeof rolePayloadSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
