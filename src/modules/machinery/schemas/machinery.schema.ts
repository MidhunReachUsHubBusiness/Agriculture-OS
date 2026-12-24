import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import {
  ALLOCATION_STATUSES,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  FUEL_TYPES,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
} from "../constants/machinery.constants";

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

export const equipmentPayloadSchema = z.object({
  equipmentCode: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  name: nonEmptyStringSchema("Equipment name", 160),
  category: z.enum(EQUIPMENT_CATEGORIES).default("tractor"),
  make: optionalText(80),
  modelName: optionalText(80),
  serialNumber: optionalText(100),
  year: optionalNum(1950, 2100),
  registrationNumber: optionalText(60),
  fuelType: z.enum(FUEL_TYPES).default("diesel"),
  assignedFarmId: optionalObjectId,
  status: z.enum(EQUIPMENT_STATUSES).default("available"),
  currentMeterHours: z.coerce.number().finite().min(0).default(0),
  nextServiceDueHours: optionalNum(0),
  nextServiceDueDate: optionalDate,
  purchaseDate: optionalDate,
  purchaseCost: optionalNum(0),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  notes: optionalNotesSchema,
});

export const equipmentAllocationPayloadSchema = z.object({
  allocationCode: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  equipmentId: objectIdSchema,
  farmId: objectIdSchema,
  plotId: optionalObjectId,
  cultivationCycleId: optionalObjectId,
  operatorEmployeeId: optionalObjectId,
  operatorName: optionalText(120),
  taskDescription: nonEmptyStringSchema("Task description", 300),
  allocatedFrom: z.coerce.date(),
  allocatedTo: optionalDate,
  startMeterHours: z.coerce.number().finite().min(0).default(0),
  notes: optionalNotesSchema,
});

export const equipmentAllocationCompleteSchema = z.object({
  returnedAt: optionalDate,
  endMeterHours: z.coerce.number().finite().min(0),
  notes: optionalNotesSchema,
});

export const maintenancePartLineSchema = z.object({
  inventoryItemId: optionalObjectId,
  warehouseId: optionalObjectId,
  batchId: optionalObjectId,
  partName: nonEmptyStringSchema("Part name", 160),
  quantity: z.coerce.number().finite().positive("Part quantity must be > 0"),
  unitCost: z.coerce.number().finite().min(0).default(0),
});

export const maintenanceRecordPayloadSchema = z.object({
  recordNumber: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  equipmentId: objectIdSchema,
  maintenanceType: z.enum(MAINTENANCE_TYPES).default("preventive"),
  initialStatus: z
    .enum(["scheduled", "in_progress", "completed"])
    .default("scheduled"),
  scheduledDate: z.coerce.date(),
  completedDate: optionalDate,
  meterHoursAtService: optionalNum(0),
  nextServiceDueHours: optionalNum(0),
  nextServiceDueDate: optionalDate,
  performedBy: optionalText(140),
  vendorName: optionalText(140),
  laborCost: z.coerce.number().finite().min(0).default(0),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  partsUsed: z.array(maintenancePartLineSchema).default([]),
  issueDescription: nonEmptyStringSchema("Issue / service scope", 600),
  workPerformed: optionalText(1000),
  notes: optionalNotesSchema,
});

export const maintenanceCompletePayloadSchema = z.object({
  completedDate: optionalDate,
  meterHoursAtService: optionalNum(0),
  nextServiceDueHours: optionalNum(0),
  nextServiceDueDate: optionalDate,
  performedBy: optionalText(140),
  laborCost: z.coerce.number().finite().min(0).default(0),
  partsUsed: z.array(maintenancePartLineSchema).default([]),
  workPerformed: nonEmptyStringSchema("Work performed summary", 1000),
  notes: optionalNotesSchema,
});

export const fuelRecordPayloadSchema = z.object({
  fuelCode: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  equipmentId: objectIdSchema,
  farmId: optionalObjectId,
  cultivationCycleId: optionalObjectId,
  operatorEmployeeId: optionalObjectId,
  fueledAt: z.coerce.date(),
  quantityLiters: z.coerce.number().finite().positive("Fuel liters must be > 0"),
  unitCost: z.coerce.number().finite().min(0),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  meterHoursAtFill: z.coerce.number().finite().min(0),
  inventoryItemId: optionalObjectId,
  warehouseId: optionalObjectId,
  supplierOrStation: optionalText(140),
  notes: optionalNotesSchema,
});

export const equipmentListQuerySchema = paginationQuerySchema.extend({
  category: z.enum(EQUIPMENT_CATEGORIES).optional(),
  status: z.enum(EQUIPMENT_STATUSES).optional(),
  assignedFarmId: objectIdSchema.optional(),
});

export const allocationListQuerySchema = paginationQuerySchema.extend({
  equipmentId: objectIdSchema.optional(),
  farmId: objectIdSchema.optional(),
  status: z.enum(ALLOCATION_STATUSES).optional(),
});

export const maintenanceListQuerySchema = paginationQuerySchema.extend({
  equipmentId: objectIdSchema.optional(),
  maintenanceType: z.enum(MAINTENANCE_TYPES).optional(),
  status: z.enum(MAINTENANCE_STATUSES).optional(),
});

export const fuelListQuerySchema = paginationQuerySchema.extend({
  equipmentId: objectIdSchema.optional(),
  farmId: objectIdSchema.optional(),
  cultivationCycleId: objectIdSchema.optional(),
});

export type EquipmentPayloadInput = z.infer<typeof equipmentPayloadSchema>;
export type EquipmentAllocationPayloadInput = z.infer<
  typeof equipmentAllocationPayloadSchema
>;
export type EquipmentAllocationCompleteInput = z.infer<
  typeof equipmentAllocationCompleteSchema
>;
export type MaintenanceRecordPayloadInput = z.infer<
  typeof maintenanceRecordPayloadSchema
>;
export type MaintenanceCompletePayloadInput = z.infer<
  typeof maintenanceCompletePayloadSchema
>;
export type FuelRecordPayloadInput = z.infer<typeof fuelRecordPayloadSchema>;
