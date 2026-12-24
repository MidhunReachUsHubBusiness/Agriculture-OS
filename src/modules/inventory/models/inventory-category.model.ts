import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  INVENTORY_ITEM_GROUPS,
  INVENTORY_UNITS,
  type InventoryItemGroup,
  type InventoryUnit,
} from "../constants/inventory.constants";

export interface InventoryCategoryDocument extends TenantDocumentFields {
  name: string;
  code: string;
  itemGroup: InventoryItemGroup;
  defaultUnit: InventoryUnit;
  trackBatches: boolean;
  trackExpiry: boolean;
  description?: string | null;
  isActive: boolean;
}

const inventoryCategorySchema =
  createTenantSchema<InventoryCategoryDocument>(
    {
      name: {
        type: String,
        required: [true, "Category name is required"],
        trim: true,
        maxlength: 120,
      },
      code: {
        type: String,
        required: [true, "Category code is required"],
        trim: true,
        uppercase: true,
        maxlength: 40,
      },
      itemGroup: {
        type: String,
        enum: [...INVENTORY_ITEM_GROUPS],
        required: true,
        index: true,
      },
      defaultUnit: {
        type: String,
        enum: [...INVENTORY_UNITS],
        default: "kg",
      },
      trackBatches: { type: Boolean, default: true },
      trackExpiry: { type: Boolean, default: false },
      description: { type: String, trim: true, maxlength: 500, default: null },
      isActive: { type: Boolean, default: true, index: true },
    },
    {
      indexes: [
        {
          fields: { organizationId: 1, code: 1 },
          options: {
            unique: true,
            partialFilterExpression: { deletedAt: null },
          },
        },
        { fields: { organizationId: 1, itemGroup: 1 } },
      ],
    }
  );

export const InventoryCategoryModel =
  getOrCreateModel<InventoryCategoryDocument>(
    "InventoryCategory",
    inventoryCategorySchema
  );
