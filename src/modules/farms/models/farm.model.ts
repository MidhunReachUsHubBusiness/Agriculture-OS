import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import type { AreaUnit } from "../utils/area";

export type FarmType =
  | "crop"
  | "horticulture"
  | "greenhouse"
  | "mixed"
  | "orchard"
  | "livestock";

export type FarmStatus = "active" | "inactive" | "fallow" | "archived";

export type LandOwnershipType = "owned" | "leased" | "shared" | "cooperative";

export interface FarmDocument extends TenantDocumentFields {
  name: string;
  code: string;
  farmType: FarmType;
  status: FarmStatus;
  totalArea: {
    value: number;
    unit: AreaUnit;
  };
  totalAreaHectares: number;
  location: {
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    climateZone?: string | null;
    coordinates?: {
      latitude?: number | null;
      longitude?: number | null;
    };
  };
  managerMembershipId?: Types.ObjectId | null;
  managerUserId?: Types.ObjectId | null;
  ownership: {
    type: LandOwnershipType;
    ownerEntityName?: string | null;
    leaseProvider?: string | null;
    leaseReference?: string | null;
    leaseStartDate?: Date | null;
    leaseEndDate?: Date | null;
    annualLeaseCost?: number | null;
    currency?: string | null;
  };
  coverImage: {
    url?: string | null;
    key?: string | null;
    provider?: "s3" | "cloudinary" | "external" | null;
  };
  notes?: string | null;
}

const farmSchema = createTenantSchema<FarmDocument>(
  {
    name: {
      type: String,
      required: [true, "Farm name is required"],
      trim: true,
      maxlength: 140,
    },
    code: {
      type: String,
      required: [true, "Farm code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    farmType: {
      type: String,
      enum: ["crop", "horticulture", "greenhouse", "mixed", "orchard", "livestock"],
      default: "crop",
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive", "fallow", "archived"],
      default: "active",
      index: true,
    },
    totalArea: {
      value: { type: Number, required: true, min: 0.01 },
      unit: { type: String, enum: ["acres", "hectares"], default: "hectares" },
    },
    totalAreaHectares: {
      type: Number,
      required: true,
      min: 0.001,
    },
    location: {
      addressLine1: { type: String, trim: true, default: null },
      addressLine2: { type: String, trim: true, default: null },
      city: { type: String, trim: true, default: null },
      state: { type: String, trim: true, default: null },
      postalCode: { type: String, trim: true, default: null },
      country: { type: String, trim: true, default: null },
      climateZone: { type: String, trim: true, default: null },
      coordinates: {
        latitude: { type: Number, min: -90, max: 90, default: null },
        longitude: { type: Number, min: -180, max: 180, default: null },
      },
    },
    managerMembershipId: {
      type: Schema.Types.ObjectId,
      ref: "Membership",
      default: null,
    },
    managerUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    ownership: {
      type: {
        type: String,
        enum: ["owned", "leased", "shared", "cooperative"],
        default: "owned",
      },
      ownerEntityName: { type: String, trim: true, default: null },
      leaseProvider: { type: String, trim: true, default: null },
      leaseReference: { type: String, trim: true, default: null },
      leaseStartDate: { type: Date, default: null },
      leaseEndDate: { type: Date, default: null },
      annualLeaseCost: { type: Number, min: 0, default: null },
      currency: { type: String, trim: true, uppercase: true, default: "USD" },
    },
    coverImage: {
      url: { type: String, trim: true, default: null },
      key: { type: String, trim: true, default: null },
      provider: {
        type: String,
        enum: ["s3", "cloudinary", "external", null],
        default: null,
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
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
      {
        fields: { organizationId: 1, status: 1, farmType: 1 },
      },
      {
        fields: { organizationId: 1, managerUserId: 1 },
      },
    ],
  }
);

export const FarmModel = getOrCreateModel<FarmDocument>("Farm", farmSchema);
