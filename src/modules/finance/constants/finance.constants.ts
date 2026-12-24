export const FINANCE_ACCOUNT_TYPES = ["cash", "bank"] as const;
export type FinanceAccountType = (typeof FINANCE_ACCOUNT_TYPES)[number];

export const EXPENSE_CATEGORY_GROUPS = [
  "seeds",
  "fertilizers",
  "pesticides",
  "labour",
  "machinery",
  "fuel",
  "irrigation",
  "utilities",
  "transport",
  "land_lease",
  "other",
] as const;

export type ExpenseCategoryGroup = (typeof EXPENSE_CATEGORY_GROUPS)[number];

export const FINANCIAL_TXN_TYPES = [
  "income",
  "expense",
  "supplier_payment",
  "customer_receipt",
  "transfer_in",
  "transfer_out",
] as const;

export type FinancialTxnType = (typeof FINANCIAL_TXN_TYPES)[number];

export const FINANCIAL_SOURCE_TYPES = [
  "manual",
  "sales_payment",
  "supplier_payment",
  "wage_record",
  "maintenance_record",
  "fuel_record",
  "cultivation_activity",
  "transfer",
] as const;

export type FinancialSourceType = (typeof FINANCIAL_SOURCE_TYPES)[number];

export const FINANCIAL_PAYMENT_METHODS = [
  "cash",
  "bank_transfer",
  "check",
  "card",
  "mobile_money",
  "other",
] as const;

export type FinancialPaymentMethod = (typeof FINANCIAL_PAYMENT_METHODS)[number];

export function formatFinanceLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
