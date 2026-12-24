export function formatDate(
  value: Date | string | number,
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
  },
  locale = "en-US"
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat(locale, options).format(date);
}

export function formatCurrency(
  amount: number,
  currency = "USD",
  locale = "en-US"
): string {
  if (!Number.isFinite(amount)) {
    return "—";
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(
  value: number,
  maximumFractionDigits = 2,
  locale = "en-US"
): string {
  if (!Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value);
}
