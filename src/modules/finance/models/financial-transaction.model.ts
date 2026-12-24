import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  EXPENSE_CATEGORY_GROUPS,
  FINANCIAL_PAYMENT_METHODS,
  FINANCIAL_SOURCE_TYPES,
  FINANCIAL_TXN_TYPES,
  type ExpenseCategoryGroup,
  type FinancialPaymentMethod,
  type FinancialSourceType,
  type FinancialTxnType,
} from "../constants/finance.constants";

export interface FinancialTransactionDocument extends TenantDocumentFields {
  transactionCode: string;
  transactionType: FinancialTxnType;
  direction: "inflow" | "outflow";
  amount: number;
  currency: string;
  transactionDate: Date;
  accountId: Types.ObjectId;
  expenseCategoryId?: Types.ObjectId | null;
  categoryGroup?: ExpenseCategoryGroup | null;
  farmId?: Types.ObjectId | null;
  plotId?: Types.ObjectId | null;
  cultivationCycleId?: Types.ObjectId | null;
  supplierId?: Types.ObjectId | null;
  customerId?: Types.ObjectId | null;
  purchaseOrderId?: Types.ObjectId | null;
  invoiceId?: Types.ObjectId | null;
  // Deduplication lineage: prevents double-recording from Purchasing/Sales
  sourceType: FinancialSourceType;
  sourceId?: string | null;
  paymentMethod: FinancialPaymentMethod;
  reference?: string | null;
  description: string;
  recordedByName: string;
  notes?: string | null;
}

const financialTransactionSchema =
  createTenantSchema<FinancialTransactionDocument>(
    {
      transactionCode: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        maxlength: 60,
      },
      transactionType: {
        type: String,
        enum: [...FINANCIAL_TXN_TYPES],
        required: true,
        index: true,
      },
      direction: {
        type: String,
        enum: ["inflow", "outflow"],
        required: true,
        index: true,
      },
      amount: { type: Number, required: true, min: 0.01 },
      currency: { type: String, trim: true, uppercase: true, default: "USD" },
      transactionDate: {
        type: Date,
        required: true,
        default: Date.now,
        index: true,
      },
      accountId: {
        type: Schema.Types.ObjectId,
        ref: "FinanceAccount",
        required: true,
        index: true,
      },
      expenseCategoryId: {
        type: Schema.Types.ObjectId,
        ref: "ExpenseCategory",
        default: null,
      },
      categoryGroup: {
        type: String,
        enum: [...EXPENSE_CATEGORY_GROUPS, null],
        default: null,
      },
      farmId: {
        type: Schema.Types.ObjectId,
        ref: "Farm",
        default: null,
        index: true,
      },
      plotId: {
        type: Schema.Types.ObjectId,
        ref: "Plot",
        default: null,
        index: true,
      },
      cultivationCycleId: {
        type: Schema.Types.ObjectId,
        ref: "CultivationCycle",
        default: null,
        index: true,
      },
      supplierId: {
        type: Schema.Types.ObjectId,
        ref: "Supplier",
        default: null,
      },
      customerId: {
        type: Schema.Types.ObjectId,
        ref: "Customer",
        default: null,
      },
      purchaseOrderId: {
        type: Schema.Types.ObjectId,
        ref: "PurchaseOrder",
        default: null,
      },
      invoiceId: {
        type: Schema.Types.ObjectId,
        ref: "Invoice",
        default: null,
      },
      sourceType: {
        type: String,
        enum: [...FINANCIAL_SOURCE_TYPES],
        default: "manual",
        index: true,
      },
      sourceId: { type: String, trim: true, maxlength: 120, default: null },
      paymentMethod: {
        type: String,
        enum: [...FINANCIAL_PAYMENT_METHODS],
        default: "bank_transfer",
      },
      reference: { type: String, trim: true, maxlength: 100, default: null },
      description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 300,
      },
      recordedByName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120,
      },
      notes: { type: String, trim: true, maxlength: 1000, default: null },
    },
    {
      indexes: [
        {
          fields: { organizationId: 1, transactionCode: 1 },
          options: {
            unique: true,
            partialFilterExpression: { deletedAt: null },
          },
        },
        {
          fields: { organizationId: 1, sourceType: 1, sourceId: 1 },
          options: {
            unique: true,
            partialFilterExpression: {
              deletedAt: null,
              sourceId: { $type: "string" },
            },
          },
        },
        { fields: { organizationId: 1, transactionDate: -1 } },
        { fields: { organizationId: 1, farmId: 1, transactionDate: -1 } },
        {
          fields: { organizationId: 1, cultivationCycleId: 1, transactionDate: -1 },
        },
      ],
    }
  );

export const FinancialTransactionModel =
  getOrCreateModel<FinancialTransactionDocument>(
    "FinancialTransaction",
    financialTransactionSchema
  );
