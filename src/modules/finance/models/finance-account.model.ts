import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  FINANCE_ACCOUNT_TYPES,
  type FinanceAccountType,
} from "../constants/finance.constants";

export interface FinanceAccountDocument extends TenantDocumentFields {
  accountCode: string;
  name: string;
  accountType: FinanceAccountType;
  bankName?: string | null;
  accountNumberMasked?: string | null;
  currency: string;
  openingBalance: number;
  currentBalance: number;
  isDefault: boolean;
  isActive: boolean;
  notes?: string | null;
}

const financeAccountSchema = createTenantSchema<FinanceAccountDocument>(
  {
    accountCode: {
      type: String,
      required: [true, "Account code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: [true, "Account name is required"],
      trim: true,
      maxlength: 140,
    },
    accountType: {
      type: String,
      enum: [...FINANCE_ACCOUNT_TYPES],
      required: true,
      index: true,
    },
    bankName: { type: String, trim: true, maxlength: 120, default: null },
    accountNumberMasked: {
      type: String,
      trim: true,
      maxlength: 40,
      default: null,
    },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    openingBalance: { type: Number, default: 0 },
    currentBalance: { type: Number, default: 0 },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, accountCode: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
    ],
  }
);

export const FinanceAccountModel = getOrCreateModel<FinanceAccountDocument>(
  "FinanceAccount",
  financeAccountSchema
);
