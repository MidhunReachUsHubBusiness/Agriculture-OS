import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  INVENTORY_ITEM_GROUPS,
  INVENTORY_ITEM_STATUSES,
  INVENTORY_UNITS,
  type InventoryItemGroup,
  type InventoryItemStatus,
  type InventoryUnit,
} from "../constants/inventory.constants";

export interface InventoryItemDocument extends TenantDocumentFields {
  name: string;
  sku: string;
  categoryId: Types.ObjectId;
  itemGroup: InventoryItemGroup;
  unit: InventoryUnit;
  description?: string | null;
  minimumStockLevel: number;
  reorderQuantity: number;
  defaultWarehouseId?: Types.ObjectId | null;
  preferredSupplierId?: Types.ObjectId | null;
  standardUnitCost: number;
  averageUnitCost: number;
  currency: string;
  trackBatches: boolean;
  trackExpiry: boolean;
  manufacturer?: string | null;
  activeIngredient?: string | null;
  status: InventoryItemStatus;
  notes?: string | null;
}

const inventoryItemSchema = createTenantSchema<InventoryItemDocument>(
  {
    name: {
      type: String,
      required: [true, "Item name is required"],
      trim: true,
      maxlength: 160,
    },
    sku: {
      type: String,
      required: [true, "SKU is required"],
      trim: true,
      uppercase: true,
      maxlength: 60,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryCategory",
      required: true,
      index: true,
    },
    itemGroup: {
      type: String,
      enum: [...INVENTORY_ITEM_GROUPS],
      required: true,
      index: true,
    },
    unit: {
      type: String,
      enum: [...INVENTORY_UNITS],
      default: "kg",
    },
    description: { type: String, trim: true, maxlength: 1500, default: null },
    minimumStockLevel: { type: Number, min: 0, default: 0 },
    reorderQuantity: { type: Number, min: 0, default: 0 },
    defaultWarehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      default: null,
    },
    preferredSupplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },
    standardUnitCost: { type: Number, min: 0, default: 0 },
    averageUnitCost: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    trackBatches: { type: Boolean, default: true },
    trackExpiry: { type: Boolean, default: false },
    manufacturer: { type: String, trim: true, maxlength: 140, default: null },
    activeIngredient: {
      type: String,
      trim: true,
      maxlength: 160,
      default: null,
    },
    status: {
      type: String,
      enum: [...INVENTORY_ITEM_STATUSES],
      default: "active",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, sku: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, itemGroup: 1, status: 1 } },
      { fields: { organizationId: 1, categoryId: 1, status: 1 } },
    ],
  }
);

export const InventoryItemModel = getOrCreateModel<InventoryItemDocument>(
  "InventoryItem",
  inventoryItemSchema
);
