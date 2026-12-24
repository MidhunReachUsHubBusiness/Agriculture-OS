import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";
import type { AuthSessionUser, Permission } from "./types";
import { assertPermission } from "./permissions";

export interface TenantContext {
  userId: string;
  organizationId: string;
  role: AuthSessionUser["role"];
  permissions: readonly Permission[];
}

/**
 * Extracts a strict server-side TenantContext from an authenticated session.
 * Rejects unauthenticated or tenant-less sessions before any DB operation runs.
 */
export function buildTenantContext(
  user: AuthSessionUser | null | undefined,
  requiredPermission?: Permission
): TenantContext {
  if (!user || !user.id) {
    throw new UnauthorizedError("Active authenticated session is required");
  }
  if (!user.organizationId) {
    throw new ForbiddenError("Session is not scoped to a valid organization");
  }

  if (requiredPermission) {
    assertPermission(user.permissions, requiredPermission);
  }

  return {
    userId: user.id,
    organizationId: user.organizationId,
    role: user.role,
    permissions: user.permissions,
  };
}

/**
 * Merges a mandatory `organizationId` and soft-delete exclusion into any
 * Mongoose filter so cross-tenant reads or writes are structurally blocked.
 */
export function withTenantFilter<T extends Record<string, unknown>>(
  organizationId: string,
  filter: T = {} as T,
  options: { includeDeleted?: boolean } = {}
): T & { organizationId: string; deletedAt?: null } {
  if (!organizationId) {
    throw new ForbiddenError("Tenant scope organizationId is required");
  }

  return {
    ...filter,
    organizationId,
    ...(options.includeDeleted ? {} : { deletedAt: null }),
  };
}

/**
 * Verifies an existing record belongs to the caller's organizationId.
 */
export function assertRecordBelongsToTenant(
  recordOrganizationId: string | { toString(): string } | null | undefined,
  expectedOrganizationId: string
): void {
  if (!recordOrganizationId || recordOrganizationId.toString() !== expectedOrganizationId) {
    throw new ForbiddenError("Cross-tenant resource access is prohibited");
  }
}
