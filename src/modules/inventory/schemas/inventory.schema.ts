import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import {
  INVENTORY_BATCH_STATUSES,
  INVENTORY_ITEM_GROUPS,
  INVENTORY_ITEM_STATUSES,
  INVENTORY_TRANSACTION_TYPES,
  INVENTORY_UNITS,
  WAREHOUSE_STATUSES,
  WAREHOUSE_TYPES,
} from "../constants/inventory.constants";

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

export const warehousePayloadSchema = z.object({
  name: nonEmptyStringSchema("Warehouse name", 140),
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  type: z.enum(WAREHOUSE_TYPES).default("main"),
  status: z.enum(WAREHOUSE_STATUSES).default("active"),
  farmId: optionalObjectId,
  address: optionalText(300),
  capacity: z
    .object({
      value: optionalNum(0),
      unit: optionalText(40),
    })
    .default({}),
  temperatureControlled: z.boolean().default(false),
  targetTempC: optionalNum(-60, 60),
  managerName: optionalText(120),
  contactPhone: optionalText(40),
  notes: optionalNotesSchema,
});

export const inventoryCategoryPayloadSchema = z.object({
  name: nonEmptyStringSchema("Category name", 120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  itemGroup: z.enum(INVENTORY_ITEM_GROUPS),
  defaultUnit: z.enum(INVENTORY_UNITS).default("kg"),
  trackBatches: z.boolean().default(true),
  trackExpiry: z.boolean().default(false),
  description: optionalText(500),
  isActive: z.boolean().default(true),
});

export const inventoryItemPayloadSchema = z.object({
  name: nonEmptyStringSchema("Item name", 160),
  sku: z
    .string()
    .trim()
    .min(2, "SKU must be at least 2 characters")
    .max(60)
    .regex(/^[A-Za-z0-9_-]+$/, "SKU may contain letters, numbers, - and _")
    .transform((s) => s.toUpperCase()),
  categoryId: objectIdSchema,
  unit: z.enum(INVENTORY_UNITS).default("kg"),
  description: optionalText(1500),
  minimumStockLevel: z.coerce.number().finite().min(0).default(0),
  reorderQuantity: z.coerce.number().finite().min(0).default(0),
  defaultWarehouseId: optionalObjectId,
  preferredSupplierId: optionalObjectId,
  standardUnitCost: z.coerce.number().finite().min(0).default(0),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  trackBatches: z.boolean().default(true),
  trackExpiry: z.boolean().default(false),
  manufacturer: optionalText(140),
  activeIngredient: optionalText(160),
  status: z.enum(INVENTORY_ITEM_STATUSES).default("active"),
  notes: optionalNotesSchema,
});

export const stockMovementPayloadSchema = z
  .object({
    movementKind: z.enum([
      "stock_in",
      "stock_out",
      "adjustment_in",
      "adjustment_out",
    ]),
    itemId: objectIdSchema,
    warehouseId: objectIdSchema,
    batchId: optionalObjectId,
    batchNumber: optionalText(80),
    lotNumber: optionalText(80),
    expiryDate: optionalDate,
    manufacturingDate: optionalDate,
    quantity: z.coerce.number().finite().positive("Quantity must be greater than 0"),
    unitCost: optionalNum(0),
    cultivationCycleId: optionalObjectId,
    reason: optionalText(300),
    notes: optionalNotesSchema,
    performedAt: optionalDate,
  })
  .refine(
    (data) =>
      !data.batchNumber ||
      /^[A-Za-z0-9_.-]+$/.test(data.batchNumber.trim()),
    {
      message: "Batch number may contain letters, numbers, ., - and _",
      path: ["batchNumber"],
    }
  );

export const stockTransferPayloadSchema = z
  .object({
    itemId: objectIdSchema,
    sourceWarehouseId: objectIdSchema,
    targetWarehouseId: objectIdSchema,
    batchId: optionalObjectId,
    quantity: z.coerce.number().finite().positive("Transfer quantity must be > 0"),
    reason: optionalText(300),
    notes: optionalNotesSchema,
  })
  .refine((d) => d.sourceWarehouseId !== d.targetWarehouseId, {
    message: "Source and destination warehouses must be different",
    path: ["targetWarehouseId"],
  });

export const warehouseListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(WAREHOUSE_STATUSES).optional(),
  type: z.enum(WAREHOUSE_TYPES).optional(),
  farmId: objectIdSchema.optional(),
});

export const inventoryItemListQuerySchema = paginationQuerySchema.extend({
  categoryId: objectIdSchema.optional(),
  itemGroup: z.enum(INVENTORY_ITEM_GROUPS).optional(),
  status: z.enum(INVENTORY_ITEM_STATUSES).optional(),
  lowStockOnly: z
    .preprocess((v) => v === "true" || v === true, z.boolean())
    .optional(),
});

export const inventoryBatchListQuerySchema = paginationQuerySchema.extend({
  itemId: objectIdSchema.optional(),
  warehouseId: objectIdSchema.optional(),
  status: z.enum(INVENTORY_BATCH_STATUSES).optional(),
  expiringWithinDays: optionalNum(0, 3650),
  includeDepleted: z
    .preprocess((v) => v === "true" || v === true, z.boolean())
    .optional(),
});

export const inventoryTransactionListQuerySchema = paginationQuerySchema.extend({
  itemId: objectIdSchema.optional(),
  warehouseId: objectIdSchema.optional(),
  transactionType: z.enum(INVENTORY_TRANSACTION_TYPES).optional(),
  cultivationCycleId: objectIdSchema.optional(),
});

export type WarehousePayloadInput = z.infer<typeof warehousePayloadSchema>;
export type InventoryCategoryPayloadInput = z.infer<
  typeof inventoryCategoryPayloadSchema
>;
export type InventoryItemPayloadInput = z.infer<
  typeof inventoryItemPayloadSchema
>;
export type StockMovementPayloadInput = z.infer<
  typeof stockMovementPayloadSchema
>;
export type StockTransferPayloadInput = z.infer<
  typeof stockTransferPayloadSchema
>;
