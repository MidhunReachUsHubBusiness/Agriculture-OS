import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  SUPPLIER_CATEGORIES,
  SUPPLIER_PAYMENT_TERMS,
  SUPPLIER_STATUSES,
  type SupplierCategory,
  type SupplierPaymentTerm,
  type SupplierStatus,
} from "@/modules/inventory/constants/inventory.constants";

export interface SupplierDocument extends TenantDocumentFields {
  name: string;
  code: string;
  category: SupplierCategory;
  status: SupplierStatus;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  taxId?: string | null;
  paymentTerms: SupplierPaymentTerm;
  address: {
    line1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
  };
  outstandingBalance: number;
  notes?: string | null;
}

const supplierSchema = createTenantSchema<SupplierDocument>(
  {
    name: {
      type: String,
      required: [true, "Supplier name is required"],
      trim: true,
      maxlength: 160,
    },
    code: {
      type: String,
      required: [true, "Supplier code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    category: {
      type: String,
      enum: [...SUPPLIER_CATEGORIES],
      default: "general",
      index: true,
    },
    status: {
      type: String,
      enum: [...SUPPLIER_STATUSES],
      default: "active",
      index: true,
    },
    contactName: { type: String, trim: true, maxlength: 120, default: null },
    email: { type: String, trim: true, lowercase: true, maxlength: 160, default: null },
    phone: { type: String, trim: true, maxlength: 40, default: null },
    website: { type: String, trim: true, maxlength: 300, default: null },
    taxId: { type: String, trim: true, maxlength: 80, default: null },
    paymentTerms: {
      type: String,
      enum: [...SUPPLIER_PAYMENT_TERMS],
      default: "net_30",
    },
    address: {
      line1: { type: String, trim: true, maxlength: 160, default: null },
      city: { type: String, trim: true, maxlength: 80, default: null },
      state: { type: String, trim: true, maxlength: 80, default: null },
      postalCode: { type: String, trim: true, maxlength: 30, default: null },
      country: { type: String, trim: true, maxlength: 80, default: null },
    },
    outstandingBalance: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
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
      { fields: { organizationId: 1, category: 1, status: 1 } },
    ],
  }
);

export const SupplierModel = getOrCreateModel<SupplierDocument>(
  "Supplier",
  supplierSchema
);
