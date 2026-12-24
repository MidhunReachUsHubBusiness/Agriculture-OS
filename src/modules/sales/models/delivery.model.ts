import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  DELIVERY_STATUSES,
  type DeliveryStatus,
} from "../constants/sales.constants";

export interface DeliveryDocument extends TenantDocumentFields {
  deliveryNumber: string;
  salesOrderId: Types.ObjectId;
  customerId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  scheduledDate: Date;
  dispatchedAt?: Date | null;
  deliveredAt?: Date | null;
  driverName?: string | null;
  vehicleNumber?: string | null;
  carrierName?: string | null;
  deliveryAddressSummary?: string | null;
  receivedByName?: string | null;
  status: DeliveryStatus;
  notes?: string | null;
}

const deliverySchema = createTenantSchema<DeliveryDocument>(
  {
    deliveryNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    warehouseId: {
      type: Schema.Types.ObjectId,
      ref: "Warehouse",
      required: true,
    },
    scheduledDate: { type: Date, required: true, index: true },
    dispatchedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    driverName: { type: String, trim: true, maxlength: 120, default: null },
    vehicleNumber: { type: String, trim: true, maxlength: 60, default: null },
    carrierName: { type: String, trim: true, maxlength: 120, default: null },
    deliveryAddressSummary: {
      type: String,
      trim: true,
      maxlength: 400,
      default: null,
    },
    receivedByName: { type: String, trim: true, maxlength: 120, default: null },
    status: {
      type: String,
      enum: [...DELIVERY_STATUSES],
      default: "scheduled",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, deliveryNumber: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
      { fields: { organizationId: 1, status: 1, scheduledDate: -1 } },
    ],
  }
);

export const DeliveryModel = getOrCreateModel<DeliveryDocument>(
  "Delivery",
  deliverySchema
);
