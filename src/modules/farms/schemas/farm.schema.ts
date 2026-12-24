import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import {
  IRRIGATION_TYPES,
  LAND_DOCUMENT_CATEGORIES,
  PLOT_STATUSES,
  SOIL_TYPES,
  WATER_SOURCE_STATUSES,
  WATER_SOURCE_TYPES,
} from "../constants/farm.constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalUrl = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .max(1000)
  .optional()
  .nullable()
  .or(z.literal(""));

const optionalNumberInRange = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined || Number.isNaN(v) ? null : Number(v)),
    z
      .number()
      .finite(`${label} must be finite`)
      .min(min, `${label} must be >= ${min}`)
      .max(max, `${label} must be <= ${max}`)
      .nullable()
      .optional()
  );

const optionalPositiveNumber = (label: string) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined || Number.isNaN(v) ? null : Number(v)),
    z.number().finite().min(0, `${label} cannot be negative`).nullable().optional()
  );

const optionalDate = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.date().nullable().optional()
);

const optionalObjectId = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  objectIdSchema.nullable().optional()
);

export const farmPayloadSchema = z.object({
  name: nonEmptyStringSchema("Farm name", 140),
  code: z
    .string()
    .trim()
    .min(2, "Farm code must be at least 2 characters")
    .max(40, "Farm code must be at most 40 characters")
    .regex(/^[A-Za-z0-9_-]+$/, "Farm code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  farmType: z
    .enum(["crop", "horticulture", "greenhouse", "mixed", "orchard", "livestock"])
    .default("crop"),
  status: z.enum(["active", "inactive", "fallow", "archived"]).default("active"),
  totalArea: z.object({
    value: z.coerce.number().finite().positive("Total area must be greater than 0"),
    unit: z.enum(["acres", "hectares"]).default("hectares"),
  }),
  location: z
    .object({
      addressLine1: optionalText(160),
      addressLine2: optionalText(160),
      city: optionalText(80),
      state: optionalText(80),
      postalCode: optionalText(30),
      country: optionalText(80),
      climateZone: optionalText(80),
      coordinates: z
        .object({
          latitude: optionalNumberInRange(-90, 90, "Latitude"),
          longitude: optionalNumberInRange(-180, 180, "Longitude"),
        })
        .optional()
        .default({}),
    })
    .default({ coordinates: {} }),
  managerMembershipId: optionalObjectId,
  ownership: z
    .object({
      type: z
        .enum(["owned", "leased", "shared", "cooperative"])
        .default("owned"),
      ownerEntityName: optionalText(140),
      leaseProvider: optionalText(140),
      leaseReference: optionalText(80),
      leaseStartDate: optionalDate,
      leaseEndDate: optionalDate,
      annualLeaseCost: optionalPositiveNumber("Annual lease cost"),
      currency: z.string().trim().length(3).toUpperCase().default("USD"),
    })
    .default({ type: "owned", currency: "USD" }),
  coverImage: z
    .object({
      url: optionalUrl,
      key: optionalText(300),
      provider: z.enum(["s3", "cloudinary", "external"]).nullable().optional(),
    })
    .default({}),
  notes: optionalNotesSchema,
});

export const plotPayloadSchema = z.object({
  farmId: objectIdSchema,
  name: nonEmptyStringSchema("Plot name", 140),
  code: z
    .string()
    .trim()
    .min(2, "Plot code must be at least 2 characters")
    .max(40, "Plot code must be at most 40 characters")
    .regex(/^[A-Za-z0-9_-]+$/, "Plot code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  area: z.object({
    value: z.coerce.number().finite().positive("Plot area must be greater than 0"),
    unit: z.enum(["acres", "hectares"]).default("hectares"),
  }),
  soilType: z.enum(SOIL_TYPES).default("loam"),
  status: z.enum(PLOT_STATUSES).default("available"),
  irrigationType: z.enum(IRRIGATION_TYPES).default("rainfed"),
  boundaries: z
    .object({
      description: optionalText(1000),
      shapeType: z.enum(["polygon", "rectangle", "custom"]).default("polygon"),
      coordinates: z
        .array(
          z.object({
            lat: z.coerce.number().min(-90).max(90),
            lng: z.coerce.number().min(-180).max(180),
          })
        )
        .default([]),
      elevationMeters: optionalNumberInRange(-500, 9000, "Elevation"),
      slopePercent: optionalNumberInRange(0, 100, "Slope"),
    })
    .default({ shapeType: "polygon", coordinates: [] }),
  gpsCenter: z
    .object({
      latitude: optionalNumberInRange(-90, 90, "Latitude"),
      longitude: optionalNumberInRange(-180, 180, "Longitude"),
    })
    .default({}),
  ownership: z
    .object({
      type: z
        .enum(["owned", "leased", "shared", "cooperative"])
        .default("owned"),
      landlordName: optionalText(140),
      leaseReference: optionalText(80),
      leaseStartDate: optionalDate,
      leaseEndDate: optionalDate,
      annualLeaseCost: optionalPositiveNumber("Annual lease cost"),
    })
    .default({ type: "owned" }),
  notes: optionalNotesSchema,
});

export const plotUtilizationEntrySchema = z.object({
  periodLabel: nonEmptyStringSchema("Period label", 80),
  usageType: z.enum([
    "cultivation",
    "fallow",
    "soil_restoration",
    "pasture",
    "preparation",
  ]),
  cropOrActivity: nonEmptyStringSchema("Crop or activity", 160),
  startedAt: z.coerce.date(),
  endedAt: optionalDate,
  yieldSummary: optionalText(200),
  notes: optionalText(1000),
});

export const soilRecordPayloadSchema = z.object({
  farmId: objectIdSchema,
  plotId: optionalObjectId,
  testedAt: z.coerce.date(),
  sampleCode: optionalText(60),
  labName: optionalText(140),
  sampleDepthCm: optionalNumberInRange(1, 500, "Sample depth"),
  soilType: z.enum(SOIL_TYPES).default("loam"),
  phLevel: z.coerce.number().finite().min(0).max(14),
  organicMatterPercent: optionalNumberInRange(0, 100, "Organic matter %"),
  fertility: z.object({
    nitrogenPpm: optionalPositiveNumber("Nitrogen"),
    phosphorusPpm: optionalPositiveNumber("Phosphorus"),
    potassiumPpm: optionalPositiveNumber("Potassium"),
    cec: optionalPositiveNumber("CEC"),
    ecDsM: optionalPositiveNumber("EC"),
    moisturePercent: optionalNumberInRange(0, 100, "Moisture %"),
    fertilityRating: z.enum(["low", "moderate", "optimal", "high"]).default("moderate"),
  }),
  recommendations: optionalNotesSchema,
  notes: optionalNotesSchema,
});

export const waterSourcePayloadSchema = z.object({
  farmId: objectIdSchema,
  plotIds: z.array(objectIdSchema).default([]),
  name: nonEmptyStringSchema("Water source name", 140),
  sourceType: z.enum(WATER_SOURCE_TYPES),
  status: z.enum(WATER_SOURCE_STATUSES).default("operational"),
  capacity: z
    .object({
      value: optionalPositiveNumber("Capacity"),
      unit: z.enum(["liters", "cubic_meters", "gallons"]).default("cubic_meters"),
    })
    .default({ unit: "cubic_meters" }),
  flowRate: z
    .object({
      value: optionalPositiveNumber("Flow rate"),
      unit: z.enum(["lpm", "m3_per_hour", "gpm"]).default("lpm"),
    })
    .default({ unit: "lpm" }),
  waterQuality: z
    .object({
      ph: optionalNumberInRange(0, 14, "Water pH"),
      tdsPpm: optionalPositiveNumber("TDS (ppm)"),
      salinityStatus: z
        .enum(["fresh", "slightly_saline", "moderately_saline", "unsuitable"])
        .default("fresh"),
      lastTestedAt: optionalDate,
    })
    .default({ salinityStatus: "fresh" }),
  gpsLocation: z
    .object({
      latitude: optionalNumberInRange(-90, 90, "Latitude"),
      longitude: optionalNumberInRange(-180, 180, "Longitude"),
    })
    .default({}),
  permitNumber: optionalText(80),
  notes: optionalNotesSchema,
});

export const landDocumentPayloadSchema = z.object({
  farmId: objectIdSchema,
  plotId: optionalObjectId,
  title: nonEmptyStringSchema("Document title", 160),
  category: z.enum(LAND_DOCUMENT_CATEGORIES).default("other"),
  file: z.object({
    url: z.string().trim().url("A valid document/image URL is required").max(1000),
    key: optionalText(300),
    provider: z.enum(["s3", "cloudinary", "external"]).default("external"),
    mimeType: optionalText(120),
    sizeBytes: optionalPositiveNumber("File size"),
    originalFilename: optionalText(255),
  }),
  issuedAt: optionalDate,
  expiresAt: optionalDate,
  notes: optionalNotesSchema,
});

export const farmListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["active", "inactive", "fallow", "archived"]).optional(),
  farmType: z
    .enum(["crop", "horticulture", "greenhouse", "mixed", "orchard", "livestock"])
    .optional(),
});

export const plotListQuerySchema = paginationQuerySchema.extend({
  farmId: objectIdSchema.optional(),
  status: z.enum(PLOT_STATUSES).optional(),
  soilType: z.enum(SOIL_TYPES).optional(),
});

export const soilRecordListQuerySchema = paginationQuerySchema.extend({
  farmId: objectIdSchema.optional(),
  plotId: objectIdSchema.optional(),
  fertilityRating: z.enum(["low", "moderate", "optimal", "high"]).optional(),
});

export const waterSourceListQuerySchema = paginationQuerySchema.extend({
  farmId: objectIdSchema.optional(),
  sourceType: z.enum(WATER_SOURCE_TYPES).optional(),
  status: z.enum(WATER_SOURCE_STATUSES).optional(),
});

export const landDocumentListQuerySchema = paginationQuerySchema.extend({
  farmId: objectIdSchema.optional(),
  plotId: objectIdSchema.optional(),
  category: z.enum(LAND_DOCUMENT_CATEGORIES).optional(),
});

export type FarmPayloadInput = z.infer<typeof farmPayloadSchema>;
export type PlotPayloadInput = z.infer<typeof plotPayloadSchema>;
export type PlotUtilizationEntryInput = z.infer<typeof plotUtilizationEntrySchema>;
export type SoilRecordPayloadInput = z.infer<typeof soilRecordPayloadSchema>;
export type WaterSourcePayloadInput = z.infer<typeof waterSourcePayloadSchema>;
export type LandDocumentPayloadInput = z.infer<typeof landDocumentPayloadSchema>;
