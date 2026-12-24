import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import {
  HARVEST_BATCH_STATUSES,
  HARVEST_PLAN_STATUSES,
  HARVEST_QUALITY_RATINGS,
  PACKAGING_TYPES,
  QUALITY_INSPECTION_OUTCOMES,
  STORAGE_LOCATION_STATUSES,
  STORAGE_LOCATION_TYPES,
  WASTAGE_CAUSES,
} from "../constants/harvest.constants";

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

export const storageLocationPayloadSchema = z.object({
  warehouseId: objectIdSchema,
  name: nonEmptyStringSchema("Location name", 120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  locationType: z.enum(STORAGE_LOCATION_TYPES).default("zone"),
  status: z.enum(STORAGE_LOCATION_STATUSES).default("active"),
  capacityKg: z.coerce.number().finite().min(0).default(0),
  targetTempC: optionalNum(-60, 60),
  targetHumidityPercent: optionalNum(0, 100),
  aisle: optionalText(40),
  row: optionalText(40),
  notes: optionalNotesSchema,
});

export const productGradePayloadSchema = z.object({
  name: nonEmptyStringSchema("Grade name", 100),
  code: z
    .string()
    .trim()
    .min(1)
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  cropId: optionalObjectId,
  rankOrder: z.coerce.number().int().min(1).default(1),
  maxMoisturePercent: optionalNum(0, 100),
  maxDefectPercent: optionalNum(0, 100),
  priceMultiplier: z.coerce.number().finite().min(0).default(1),
  description: optionalText(500),
  isActive: z.boolean().default(true),
});

export const harvestPlanPayloadSchema = z
  .object({
    planCode: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((s) => s.toUpperCase()),
    title: nonEmptyStringSchema("Plan title", 160),
    cultivationCycleId: objectIdSchema,
    scheduledStartDate: z.coerce.date(),
    scheduledEndDate: z.coerce.date(),
    expectedYieldKg: z.coerce.number().finite().min(0),
    estimatedLabourCost: z.coerce.number().finite().min(0).default(0),
    estimatedCrewSize: z.coerce.number().int().min(0).default(0),
    targetWarehouseId: optionalObjectId,
    status: z.enum(HARVEST_PLAN_STATUSES).default("scheduled"),
    supervisorName: optionalText(120),
    notes: optionalNotesSchema,
  })
  .refine((d) => d.scheduledEndDate >= d.scheduledStartDate, {
    message: "End date must be on or after start date",
    path: ["scheduledEndDate"],
  });

export const harvestRecordPayloadSchema = z
  .object({
    recordCode: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((s) => s.toUpperCase()),
    harvestPlanId: optionalObjectId,
    cultivationCycleId: objectIdSchema,
    harvestDate: z.coerce.date(),
    expectedYieldKg: z.coerce.number().finite().min(0).default(0),
    actualYieldKg: z.coerce.number().finite().positive("Actual yield must be > 0"),
    lossQuantityKg: z.coerce.number().finite().min(0).default(0),
    qualityRating: z.enum(HARVEST_QUALITY_RATINGS).default("good"),
    gradeId: optionalObjectId,
    moisturePercent: optionalNum(0, 100),
    labourCost: z.coerce.number().finite().min(0).default(0),
    currency: z.string().trim().length(3).toUpperCase().default("USD"),
    harvestedByName: optionalText(120),
    batchCode: optionalText(60),
    packagingType: z.enum(PACKAGING_TYPES).default("bulk_loose"),
    packagedUnits: z.coerce.number().int().min(0).default(0),
    unitWeightKg: optionalNum(0),
    expiryDate: optionalDate,
    notes: optionalNotesSchema,
  })
  .refine((d) => d.lossQuantityKg <= d.actualYieldKg, {
    message: "Harvest loss cannot exceed actual harvested yield",
    path: ["lossQuantityKg"],
  });

export const receiveHarvestBatchSchema = z.object({
  warehouseId: objectIdSchema,
  storageLocationId: optionalObjectId,
  inventoryItemId: objectIdSchema,
  unitCostEstimate: z.coerce.number().finite().min(0).default(0),
  packagingType: z.enum(PACKAGING_TYPES).optional(),
  packagedUnits: z.coerce.number().int().min(0).optional(),
  unitWeightKg: optionalNum(0),
  expiryDate: optionalDate,
  receivedAt: optionalDate,
  notes: optionalNotesSchema,
});

export const updateBatchPackagingDispatchSchema = z.object({
  action: z.enum(["package", "ready_for_dispatch", "dispatch"]),
  packagingType: z.enum(PACKAGING_TYPES).optional(),
  packagedUnits: z.coerce.number().int().min(0).optional(),
  unitWeightKg: optionalNum(0),
  dispatchReference: optionalText(80),
  notes: optionalNotesSchema,
});

export const qualityInspectionPayloadSchema = z.object({
  inspectionCode: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  harvestBatchId: objectIdSchema,
  gradeId: optionalObjectId,
  inspectedAt: z.coerce.date().optional(),
  inspectorName: nonEmptyStringSchema("Inspector name", 120),
  moisturePercent: optionalNum(0, 100),
  foreignMatterPercent: optionalNum(0, 100),
  defectPercent: optionalNum(0, 100),
  temperatureC: optionalNum(-60, 60),
  outcome: z.enum(QUALITY_INSPECTION_OUTCOMES),
  observations: optionalText(1000),
  correctiveAction: optionalText(600),
});

export const wastageRecordPayloadSchema = z.object({
  wastageCode: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  harvestBatchId: objectIdSchema,
  recordedAt: z.coerce.date().optional(),
  cause: z.enum(WASTAGE_CAUSES),
  quantityKg: z.coerce.number().finite().positive("Wastage quantity must be > 0"),
  estimatedLossValue: z.coerce.number().finite().min(0).optional(),
  disposalMethod: optionalText(140),
  notes: optionalNotesSchema,
});

export const harvestPlanListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(HARVEST_PLAN_STATUSES).optional(),
  cultivationCycleId: objectIdSchema.optional(),
});

export const harvestRecordListQuerySchema = paginationQuerySchema.extend({
  farmId: objectIdSchema.optional(),
  plotId: objectIdSchema.optional(),
  cultivationCycleId: objectIdSchema.optional(),
  cropId: objectIdSchema.optional(),
});

export const harvestBatchListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(HARVEST_BATCH_STATUSES).optional(),
  warehouseId: objectIdSchema.optional(),
  farmId: objectIdSchema.optional(),
  cropId: objectIdSchema.optional(),
  cultivationCycleId: objectIdSchema.optional(),
});

export type StorageLocationPayloadInput = z.infer<
  typeof storageLocationPayloadSchema
>;
export type ProductGradePayloadInput = z.infer<typeof productGradePayloadSchema>;
export type HarvestPlanPayloadInput = z.infer<typeof harvestPlanPayloadSchema>;
export type HarvestRecordPayloadInput = z.infer<
  typeof harvestRecordPayloadSchema
>;
export type ReceiveHarvestBatchInput = z.infer<
  typeof receiveHarvestBatchSchema
>;
export type UpdateBatchPackagingDispatchInput = z.infer<
  typeof updateBatchPackagingDispatchSchema
>;
export type QualityInspectionPayloadInput = z.infer<
  typeof qualityInspectionPayloadSchema
>;
export type WastageRecordPayloadInput = z.infer<
  typeof wastageRecordPayloadSchema
>;
