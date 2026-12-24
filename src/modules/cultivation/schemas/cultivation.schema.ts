import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import { YIELD_UNITS } from "@/modules/crops/constants/crop.constants";
import { lifecycleStageTemplateItemSchema } from "@/modules/crops/schemas/crop.schema";
import {
  CULTIVATION_ACTIVITY_TYPES,
  CULTIVATION_STAGE_STATUSES,
  CULTIVATION_STATUSES,
  DISEASE_SEVERITIES,
} from "../constants/cultivation.constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalObjectId = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  objectIdSchema.nullable().optional()
);

const optionalDate = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.date().nullable().optional()
);

const optionalNum = (min: number, max = 1_000_000_000) =>
  z.preprocess(
    (v) =>
      v === "" || v === null || v === undefined || Number.isNaN(v)
        ? null
        : Number(v),
    z.number().finite().min(min).max(max).nullable().optional()
  );

export const cultivationCyclePayloadSchema = z
  .object({
    farmId: objectIdSchema,
    plotId: objectIdSchema,
    cropId: objectIdSchema,
    varietyId: optionalObjectId,
    lifecycleTemplateId: optionalObjectId,
    name: nonEmptyStringSchema("Cultivation name", 160),
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((s) => s.toUpperCase()),
    seasonLabel: optionalText(80),
    startDate: z.coerce.date(),
    expectedHarvestDate: z.coerce.date(),
    cultivatedArea: z.object({
      value: z.coerce.number().finite().positive("Cultivated area must be > 0"),
      unit: z.enum(["acres", "hectares"]).default("hectares"),
    }),
    expectedYield: z.object({
      quantity: z.coerce.number().finite().min(0),
      unit: z.enum(YIELD_UNITS).default("tonnes"),
    }),
    actualYield: z
      .object({
        quantity: optionalNum(0),
        unit: z.enum(YIELD_UNITS).default("tonnes"),
      })
      .optional(),
    managerMembershipId: optionalObjectId,
    status: z.enum(CULTIVATION_STATUSES).default("planned"),
    customStages: z.array(lifecycleStageTemplateItemSchema).optional(),
    notes: optionalNotesSchema,
  })
  .refine(
    (data) => data.expectedHarvestDate.getTime() >= data.startDate.getTime(),
    {
      message: "Expected harvest date must be on or after start date",
      path: ["expectedHarvestDate"],
    }
  );

export const cultivationStageCreateSchema = z.object({
  order: z.coerce.number().int().min(1).optional(),
  stageKey: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .transform((s) => s.toLowerCase().replace(/[^a-z0-9_]+/g, "_")),
  name: nonEmptyStringSchema("Stage name", 120),
  description: optionalText(600),
  isRequired: z.boolean().default(true),
  plannedStartDate: optionalDate,
  plannedEndDate: optionalDate,
  checklistItems: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(200),
        completed: z.boolean().default(false),
      })
    )
    .default([]),
  notes: optionalText(1000),
});

export const cultivationStageUpdateSchema = z.object({
  name: nonEmptyStringSchema("Stage name", 120).optional(),
  description: optionalText(600),
  status: z.enum(CULTIVATION_STAGE_STATUSES).optional(),
  order: z.coerce.number().int().min(1).optional(),
  plannedStartDate: optionalDate,
  plannedEndDate: optionalDate,
  actualStartDate: optionalDate,
  actualEndDate: optionalDate,
  checklistItems: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(200),
        completed: z.boolean().default(false),
      })
    )
    .optional(),
  notes: optionalText(1000),
});

export const cultivationActivityPayloadSchema = z.object({
  stageId: optionalObjectId,
  activityType: z.enum(CULTIVATION_ACTIVITY_TYPES),
  title: nonEmptyStringSchema("Activity title", 160),
  performedAt: z.coerce.date(),
  details: z
    .object({
      seedQuantityKg: optionalNum(0),
      plantCount: optionalNum(0),
      spacingNotes: optionalText(200),
      productName: optionalText(140),
      activeIngredient: optionalText(140),
      dosage: optionalNum(0),
      dosageUnit: optionalText(40),
      applicationMethod: optionalText(100),
      targetPestOrDeficiency: optionalText(160),
      waterVolumeLiters: optionalNum(0),
      durationMinutes: optionalNum(0),
      irrigationMethod: optionalText(80),
      averageHeightCm: optionalNum(0),
      plantDensityPerSqm: optionalNum(0),
      healthScore: optionalNum(1, 10),
      severity: z.enum(DISEASE_SEVERITIES).nullable().optional(),
      affectedAreaPercent: optionalNum(0, 100),
      symptoms: optionalText(500),
      correctiveAction: optionalText(500),
    })
    .default({}),
  inventoryConsumption: z
    .object({
      itemId: objectIdSchema,
      warehouseId: objectIdSchema,
      batchId: optionalObjectId,
      quantity: z.coerce
        .number()
        .finite()
        .positive("Consumed quantity must be greater than 0"),
    })
    .nullable()
    .optional(),
  notes: optionalNotesSchema,
});

export const cultivationListQuerySchema = paginationQuerySchema.extend({
  farmId: objectIdSchema.optional(),
  plotId: objectIdSchema.optional(),
  cropId: objectIdSchema.optional(),
  status: z.enum(CULTIVATION_STATUSES).optional(),
});

export const cultivationActivityListQuerySchema = paginationQuerySchema.extend({
  cultivationCycleId: objectIdSchema.optional(),
  farmId: objectIdSchema.optional(),
  cropId: objectIdSchema.optional(),
  activityType: z.enum(CULTIVATION_ACTIVITY_TYPES).optional(),
});

export type CultivationCyclePayloadInput = z.infer<
  typeof cultivationCyclePayloadSchema
>;
export type CultivationStageCreateInput = z.infer<
  typeof cultivationStageCreateSchema
>;
export type CultivationStageUpdateInput = z.infer<
  typeof cultivationStageUpdateSchema
>;
export type CultivationActivityPayloadInput = z.infer<
  typeof cultivationActivityPayloadSchema
>;
