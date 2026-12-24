import { Schema, type Types } from "mongoose";
import {
  createBaseSchema,
  getOrCreateModel,
  type BaseDocumentFields,
} from "@/lib/db/base-schema";

export type OrganizationBusinessType =
  | "commercial_farm"
  | "agribusiness"
  | "cooperative"
  | "greenhouse"
  | "livestock_mixed"
  | "other";

export interface OrganizationDocument extends BaseDocumentFields {
  name: string;
  slug: string;
  legalName?: string | null;
  businessType: OrganizationBusinessType;
  registrationNumber?: string | null;
  taxId?: string | null;
  description?: string | null;
  contact: {
    email?: string | null;
    phone?: string | null;
    website?: string | null;
  };
  address: {
    line1?: string | null;
    line2?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
  };
  logo: {
    url?: string | null;
    key?: string | null;
    provider?: "s3" | "cloudinary" | "external" | null;
  };
  preferences: {
    currency: string;
    timezone: string;
    areaUnit: "acres" | "hectares";
    weightUnit: "kg" | "tonnes" | "lbs";
    fiscalYearStartMonth: number;
    dateFormat: "YYYY-MM-DD" | "MM/DD/YYYY" | "DD/MM/YYYY";
    allowNegativeInventory?: boolean;
  };
  status: "active" | "archived";
  ownerId: Types.ObjectId;
}

const organizationSchema = createBaseSchema<OrganizationDocument>({
  name: {
    type: String,
    required: [true, "Organization name is required"],
    trim: true,
    maxlength: 140,
  },
  slug: {
    type: String,
    required: [true, "Organization slug is required"],
    trim: true,
    lowercase: true,
    maxlength: 80,
  },
  legalName: {
    type: String,
    trim: true,
    maxlength: 160,
    default: null,
  },
  businessType: {
    type: String,
    enum: [
      "commercial_farm",
      "agribusiness",
      "cooperative",
      "greenhouse",
      "livestock_mixed",
      "other",
    ],
    default: "commercial_farm",
  },
  registrationNumber: {
    type: String,
    trim: true,
    maxlength: 80,
    default: null,
  },
  taxId: {
    type: String,
    trim: true,
    maxlength: 80,
    default: null,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000,
    default: null,
  },
  contact: {
    email: { type: String, trim: true, lowercase: true, default: null },
    phone: { type: String, trim: true, default: null },
    website: { type: String, trim: true, default: null },
  },
  address: {
    line1: { type: String, trim: true, default: null },
    line2: { type: String, trim: true, default: null },
    city: { type: String, trim: true, default: null },
    state: { type: String, trim: true, default: null },
    postalCode: { type: String, trim: true, default: null },
    country: { type: String, trim: true, default: null },
  },
  logo: {
    url: { type: String, trim: true, default: null },
    key: { type: String, trim: true, default: null },
    provider: {
      type: String,
      enum: ["s3", "cloudinary", "external", null],
      default: null,
    },
  },
  preferences: {
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    timezone: { type: String, trim: true, default: "UTC" },
    areaUnit: { type: String, enum: ["acres", "hectares"], default: "hectares" },
    weightUnit: { type: String, enum: ["kg", "tonnes", "lbs"], default: "kg" },
    fiscalYearStartMonth: { type: Number, min: 1, max: 12, default: 1 },
    dateFormat: {
      type: String,
      enum: ["YYYY-MM-DD", "MM/DD/YYYY", "DD/MM/YYYY"],
      default: "YYYY-MM-DD",
    },
    allowNegativeInventory: {
      type: Boolean,
      default: false,
    },
  },
  status: {
    type: String,
    enum: ["active", "archived"],
    default: "active",
    index: true,
  },
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
});

organizationSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } }
);
organizationSchema.index({ ownerId: 1, status: 1 });

export const OrganizationModel = getOrCreateModel<OrganizationDocument>(
  "Organization",
  organizationSchema
);
