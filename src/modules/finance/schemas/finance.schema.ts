import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
} from "@/lib/validations/common";
import {
  EXPENSE_CATEGORY_GROUPS,
  FINANCE_ACCOUNT_TYPES,
  FINANCIAL_PAYMENT_METHODS,
  FINANCIAL_SOURCE_TYPES,
  FINANCIAL_TXN_TYPES,
} from "../constants/finance.constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalObjectId = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  objectIdSchema.nullable().optional()
);

export const financeAccountPayloadSchema = z.object({
  accountCode: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  name: nonEmptyStringSchema("Account name", 140),
  accountType: z.enum(FINANCE_ACCOUNT_TYPES),
  bankName: optionalText(120),
  accountNumberMasked: optionalText(40),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  openingBalance: z.coerce.number().finite().default(0),
  isDefault: z.boolean().default(false),
  notes: optionalNotesSchema,
});

export const expenseCategoryPayloadSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  name: nonEmptyStringSchema("Category name", 120),
  group: z.enum(EXPENSE_CATEGORY_GROUPS).default("other"),
  description: optionalText(500),
});

export const financialTransactionPayloadSchema = z.object({
  transactionCode: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((s) => s.toUpperCase()),
  transactionType: z.enum(FINANCIAL_TXN_TYPES),
  amount: z.coerce.number().finite().positive("Amount must be > 0"),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  transactionDate: z.coerce.date().optional(),
  accountId: objectIdSchema,
  expenseCategoryId: optionalObjectId,
  categoryGroup: z.enum(EXPENSE_CATEGORY_GROUPS).optional().nullable(),
  farmId: optionalObjectId,
  plotId: optionalObjectId,
  cultivationCycleId: optionalObjectId,
  supplierId: optionalObjectId,
  customerId: optionalObjectId,
  purchaseOrderId: optionalObjectId,
  invoiceId: optionalObjectId,
  sourceType: z.enum(FINANCIAL_SOURCE_TYPES).default("manual"),
  sourceId: optionalText(120),
  paymentMethod: z.enum(FINANCIAL_PAYMENT_METHODS).default("bank_transfer"),
  reference: optionalText(100),
  description: nonEmptyStringSchema("Description", 300),
  notes: optionalNotesSchema,
});

export const accountTransferPayloadSchema = z
  .object({
    fromAccountId: objectIdSchema,
    toAccountId: objectIdSchema,
    amount: z.coerce.number().finite().positive("Transfer amount must be > 0"),
    transactionDate: z.coerce.date().optional(),
    reference: optionalText(100),
    description: nonEmptyStringSchema("Description", 300),
  })
  .refine((d) => d.fromAccountId !== d.toAccountId, {
    message: "Source and destination accounts must be different",
    path: ["toAccountId"],
  });

export type FinanceAccountPayloadInput = z.infer<
  typeof financeAccountPayloadSchema
>;
export type ExpenseCategoryPayloadInput = z.infer<
  typeof expenseCategoryPayloadSchema
>;
export type FinancialTransactionPayloadInput = z.infer<
  typeof financialTransactionPayloadSchema
>;
export type AccountTransferPayloadInput = z.infer<
  typeof accountTransferPayloadSchema
>;
