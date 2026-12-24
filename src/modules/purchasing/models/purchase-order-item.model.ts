import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface PurchaseOrderItemDocument extends TenantDocumentFields {
  purchaseOrderId: Types.ObjectId;
  itemId: Types.ObjectId;
  skuSnapshot: string;
  itemNameSnapshot: string;
  unitSnapshot: string;
  orderedQuantity: number;
  receivedQuantity: number;
  returnedQuantity: number;
  unitPrice: number;
  lineTotal: number;
  notes?: string | null;
}

const purchaseOrderItemSchema =
  createTenantSchema<PurchaseOrderItemDocument>(
    {
      purchaseOrderId: {
        type: Schema.Types.ObjectId,
        ref: "PurchaseOrder",
        required: true,
        index: true,
      },
      itemId: {
        type: Schema.Types.ObjectId,
        ref: "InventoryItem",
        required: true,
        index: true,
      },
      skuSnapshot: { type: String, required: true, trim: true, maxlength: 60 },
      itemNameSnapshot: {
        type: String,
        required: true,
        trim: true,
        maxlength: 160,
      },
      unitSnapshot: { type: String, required: true, trim: true, maxlength: 30 },
      orderedQuantity: { type: Number, required: true, min: 0.0001 },
      receivedQuantity: { type: Number, min: 0, default: 0 },
      returnedQuantity: { type: Number, min: 0, default: 0 },
      unitPrice: { type: Number, required: true, min: 0 },
      lineTotal: { type: Number, required: true, min: 0 },
      notes: { type: String, trim: true, maxlength: 500, default: null },
    },
    {
      indexes: [
        { fields: { organizationId: 1, purchaseOrderId: 1 } },
        { fields: { organizationId: 1, itemId: 1 } },
      ],
    }
  );

export const PurchaseOrderItemModel =
  getOrCreateModel<PurchaseOrderItemDocument>(
    "PurchaseOrderItem",
    purchaseOrderItemSchema
  );
