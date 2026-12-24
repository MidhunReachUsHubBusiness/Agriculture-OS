import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import { SOIL_TYPES } from "@/modules/farms/constants/farm.constants";
import {
  CROP_CATEGORIES,
  CROP_STATUSES,
  WATER_REQUIREMENT_LEVELS,
  YIELD_UNITS,
} from "../constants/crop.constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalNum = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) =>
      v === "" || v === null || v === undefined || Number.isNaN(v)
        ? null
        : Number(v),
    z
      .number()
      .finite()
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`)
      .nullable()
      .optional()
  );

export const cropPayloadSchema = z.object({
  name: nonEmptyStringSchema("Crop name", 120),
  code: z
    .string()
    .trim()
    .min(2, "Crop code must be at least 2 characters")
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  scientificName: optionalText(140),
  category: z.enum(CROP_CATEGORIES).default("cereal"),
  status: z.enum(CROP_STATUSES).default("active"),
  description: optionalNotesSchema,
  configuration: z
    .object({
      defaultDurationDays: z.coerce.number().int().min(1).max(3650).default(120),
      idealPhMin: optionalNum(0, 14, "Min pH"),
      idealPhMax: optionalNum(0, 14, "Max pH"),
      idealTempMinC: optionalNum(-40, 60, "Min temperature"),
      idealTempMaxC: optionalNum(-40, 60, "Max temperature"),
      waterRequirementLevel: z.enum(WATER_REQUIREMENT_LEVELS).default("moderate"),
      spacingRowCm: optionalNum(0, 5000, "Row spacing"),
      spacingPlantCm: optionalNum(0, 5000, "Plant spacing"),
      defaultYieldPerHectare: optionalNum(0, 500000, "Default yield"),
      yieldUnit: z.enum(YIELD_UNITS).default("tonnes"),
      supportsTransplanting: z.boolean().default(false),
      recommendedSoilTypes: z.array(z.enum(SOIL_TYPES)).default([]),
    })
    .refine(
      (cfg) =>
        cfg.idealPhMin == null ||
        cfg.idealPhMax == null ||
        cfg.idealPhMin <= cfg.idealPhMax,
      { message: "Min pH cannot exceed Max pH", path: ["idealPhMax"] }
    )
    .refine(
      (cfg) =>
        cfg.idealTempMinC == null ||
        cfg.idealTempMaxC == null ||
        cfg.idealTempMinC <= cfg.idealTempMaxC,
      { message: "Min temperature cannot exceed Max temperature", path: ["idealTempMaxC"] }
    ),
  imageUrl: z
    .string()
    .trim()
    .url("Must be a valid image URL")
    .max(1000)
    .optional()
    .nullable()
    .or(z.literal("")),
});

export const cropVarietyPayloadSchema = z.object({
  cropId: objectIdSchema,
  name: nonEmptyStringSchema("Variety name", 140),
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  maturityDays: z.coerce.number().int().min(1).max(3650),
  expectedYieldPerHectare: optionalNum(0, 500000, "Expected yield"),
  yieldUnit: z.enum(YIELD_UNITS).default("tonnes"),
  seedRatePerHectareKg: optionalNum(0, 50000, "Seed rate"),
  diseaseResistance: optionalText(400),
  qualityTraits: optionalText(400),
  status: z.enum(["active", "discontinued"]).default("active"),
  notes: optionalNotesSchema,
});

export const lifecycleStageTemplateItemSchema = z.object({
  order: z.coerce.number().int().min(1),
  stageKey: z
    .string()
    .trim()
    .min(1, "Stage key is required")
    .max(80)
    .transform((s) => s.toLowerCase().replace(/[^a-z0-9_]+/g, "_")),
  name: nonEmptyStringSchema("Stage name", 120),
  description: optionalText(500),
  estimatedDurationDays: z.coerce.number().int().min(1).max(1000).default(7),
  offsetStartDay: z.coerce.number().int().min(0).max(3650).default(0),
  isRequired: z.boolean().default(true),
  checklistItems: z.array(z.string().trim().min(1).max(200)).default([]),
});

export const lifecycleTemplatePayloadSchema = z.object({
  cropId: objectIdSchema,
  name: nonEmptyStringSchema("Template name", 140),
  description: optionalText(1000),
  isDefault: z.boolean().default(false),
  stages: z
    .array(lifecycleStageTemplateItemSchema)
    .min(1, "At least one configurable stage is required"),
});

export const cropListQuerySchema = paginationQuerySchema.extend({
  category: z.enum(CROP_CATEGORIES).optional(),
  status: z.enum(CROP_STATUSES).optional(),
});

export const cropVarietyListQuerySchema = paginationQuerySchema.extend({
  cropId: objectIdSchema.optional(),
  status: z.enum(["active", "discontinued"]).optional(),
});

export type CropPayloadInput = z.infer<typeof cropPayloadSchema>;
export type CropVarietyPayloadInput = z.infer<typeof cropVarietyPayloadSchema>;
export type LifecycleTemplatePayloadInput = z.infer<
  typeof lifecycleTemplatePayloadSchema
>;
