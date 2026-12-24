import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  EXPENSE_CATEGORY_GROUPS,
  type ExpenseCategoryGroup,
} from "../constants/finance.constants";

export interface ExpenseCategoryDocument extends TenantDocumentFields {
  code: string;
  name: string;
  group: ExpenseCategoryGroup;
  description?: string | null;
  isActive: boolean;
}

const expenseCategorySchema = createTenantSchema<ExpenseCategoryDocument>(
  {
    code: {
      type: String,
      required: [true, "Category code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      maxlength: 120,
    },
    group: {
      type: String,
      enum: [...EXPENSE_CATEGORY_GROUPS],
      default: "other",
      index: true,
    },
    description: { type: String, trim: true, maxlength: 500, default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, code: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
    ],
  }
);

export const ExpenseCategoryModel = getOrCreateModel<ExpenseCategoryDocument>(
  "ExpenseCategory",
  expenseCategorySchema
);
