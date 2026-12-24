import { APP_CONFIG } from "@/constants/app";
import type { PaginationMeta, PaginationParams, SortOrder } from "@/types";

export interface NormalizedPagination {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: SortOrder;
  sortRecord: Record<string, 1 | -1>;
}

/**
 * Normalizes pagination and sorting inputs with safe upper bounds so
 * endpoints never perform unbounded collection scans.
 */
export function normalizePagination(
  input: Partial<PaginationParams> = {},
  allowedSortFields: readonly string[] = ["createdAt", "updatedAt"]
): NormalizedPagination {
  const rawPage = Number(input.page ?? 1);
  const rawLimit = Number(input.limit ?? APP_CONFIG.defaultPageSize);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const boundedLimit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), APP_CONFIG.maxPageSize)
      : APP_CONFIG.defaultPageSize;

  const sortOrder: SortOrder = input.sortOrder === "asc" ? "asc" : "desc";
  const sortBy =
    input.sortBy && allowedSortFields.includes(input.sortBy)
      ? input.sortBy
      : allowedSortFields[0] ?? "createdAt";

  return {
    page,
    limit: boundedLimit,
    skip: (page - 1) * boundedLimit,
    sortBy,
    sortOrder,
    sortRecord: { [sortBy]: sortOrder === "asc" ? 1 : -1 },
  };
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  totalItems: number
): PaginationMeta {
  const safeTotal = Math.max(0, totalItems);
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));

  return {
    page,
    limit,
    totalItems: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}
