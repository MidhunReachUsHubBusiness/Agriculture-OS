import { z } from "zod";
import { APP_CONFIG } from "@/constants/app";

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Reusable Zod primitives shared across business module validation schemas.
 */
export const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, "Must be a valid 24-character ObjectId");

export const slugSchema = z
  .string()
  .trim()
  .min(2, "Slug must be at least 2 characters")
  .max(64, "Slug must be at most 64 characters")
  .regex(SLUG_REGEX, "Slug must contain lowercase letters, numbers, and hyphens only");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address")
  .max(254, "Email address is too long");

export const nonEmptyStringSchema = (label: string, max = 160) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

export const optionalNotesSchema = z
  .string()
  .trim()
  .max(2000, "Notes must be at most 2000 characters")
  .optional();

export const positiveNumberSchema = (label: string) =>
  z.coerce
    .number()
    .finite(`${label} must be a finite number`)
    .positive(`${label} must be greater than zero`);

export const nonNegativeNumberSchema = (label: string) =>
  z.coerce
    .number()
    .finite(`${label} must be a finite number`)
    .min(0, `${label} cannot be negative`);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(APP_CONFIG.maxPageSize)
    .default(APP_CONFIG.defaultPageSize),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().trim().max(120).optional(),
});

export const dateRangeSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine(
    (data) => !data.from || !data.to || data.from.getTime() <= data.to.getTime(),
    {
      message: "Start date must be on or before end date",
      path: ["to"],
    }
  );

export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;
