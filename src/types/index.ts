/**
 * Shared foundational TypeScript contracts across the Agriculture ERP platform.
 * Domain-specific types live inside `src/modules/<module>/types/`.
 */

export type SortOrder = "asc" | "desc";

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: SortOrder;
  search?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: ApiErrorPayload | null;
  meta?: Record<string, unknown>;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface NavItem {
  title: string;
  href: string;
  iconName:
    | "layout-dashboard"
    | "building-2"
    | "map"
    | "sprout"
    | "calendar-range"
    | "package"
    | "users"
    | "wheat"
    | "shopping-cart"
    | "landmark"
    | "shield-check";
  badge?: string;
  disabled?: boolean;
  description?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Standard tenant-owned base entity shape returned by domain services.
 */
export interface BaseTenantEntity {
  id: string;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
  deletedAt?: string | null;
}
