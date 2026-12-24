import { z } from "zod";
import { INVENTORY_ITEM_GROUPS } from "@/modules/inventory/constants/inventory.constants";

const optionalObjectId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 && v !== "all" ? v : undefined))
  .refine((v) => !v || /^[a-fA-F0-9]{24}$/.test(v), {
    message: "Invalid identifier format",
  });

const optionalDateStr = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
    message: "Invalid date format",
  });

export const ANALYTICS_SECTIONS = [
  "crop_production",
  "farm_performance",
  "plot_productivity",
  "cultivation_profitability",
  "inventory_consumption",
  "labour_productivity",
  "harvest_comparison",
  "monthly_sales",
  "monthly_expenses",
  "supplier_performance",
  "customer_performance",
  "warehouse_performance",
] as const;

export type AnalyticsSection = (typeof ANALYTICS_SECTIONS)[number];

export const analyticsFilterSchema = z.object({
  organizationId: optionalObjectId,
  dateFrom: optionalDateStr,
  dateTo: optionalDateStr,
  farmId: optionalObjectId,
  plotId: optionalObjectId,
  cropId: optionalObjectId,
  cultivationCycleId: optionalObjectId,
  productCategory: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 && v !== "all" ? v : undefined))
    .refine(
      (v) =>
        !v ||
        (INVENTORY_ITEM_GROUPS as readonly string[]).includes(v),
      { message: "Invalid product category" }
    ),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type AnalyticsFilterInput = z.infer<typeof analyticsFilterSchema>;

export const analyticsReportQuerySchema = analyticsFilterSchema.extend({
  section: z.enum(ANALYTICS_SECTIONS).default("crop_production"),
});

export const analyticsExportQuerySchema = analyticsReportQuerySchema.extend({
  format: z.enum(["csv", "excel", "pdf"]).default("csv"),
});
