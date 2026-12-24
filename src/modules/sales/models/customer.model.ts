import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  CUSTOMER_CATEGORIES,
  CUSTOMER_STATUSES,
  type CustomerCategory,
  type CustomerStatus,
} from "../constants/sales.constants";

export interface CustomerAddress {
  line1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
}

export interface CustomerDocument extends TenantDocumentFields {
  customerCode: string;
  name: string;
  category: CustomerCategory;
  status: CustomerStatus;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  taxId?: string | null;
  billingAddress: CustomerAddress;
  deliveryAddress: CustomerAddress;
  creditLimit: number;
  paymentTermsDays: number;
  outstandingBalance: number;
  currency: string;
  notes?: string | null;
}

const addressFields = {
  line1: { type: String, trim: true, maxlength: 160, default: null },
  city: { type: String, trim: true, maxlength: 80, default: null },
  state: { type: String, trim: true, maxlength: 80, default: null },
  postalCode: { type: String, trim: true, maxlength: 30, default: null },
  country: { type: String, trim: true, maxlength: 80, default: null },
};

const customerSchema = createTenantSchema<CustomerDocument>(
  {
    customerCode: {
      type: String,
      required: [true, "Customer code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
      maxlength: 160,
    },
    category: {
      type: String,
      enum: [...CUSTOMER_CATEGORIES],
      default: "wholesaler",
      index: true,
    },
    status: {
      type: String,
      enum: [...CUSTOMER_STATUSES],
      default: "active",
      index: true,
    },
    contactName: { type: String, trim: true, maxlength: 120, default: null },
    email: { type: String, trim: true, lowercase: true, maxlength: 160, default: null },
    phone: { type: String, trim: true, maxlength: 40, default: null },
    taxId: { type: String, trim: true, maxlength: 80, default: null },
    billingAddress: addressFields,
    deliveryAddress: addressFields,
    creditLimit: { type: Number, min: 0, default: 0 },
    paymentTermsDays: { type: Number, min: 0, max: 365, default: 30 },
    outstandingBalance: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    notes: { type: String, trim: true, maxlength: 1500, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, customerCode: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
      { fields: { organizationId: 1, category: 1, status: 1 } },
    ],
  }
);

export const CustomerModel = getOrCreateModel<CustomerDocument>(
  "Customer",
  customerSchema
);
