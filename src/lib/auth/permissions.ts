import { ForbiddenError } from "@/lib/utils/errors";
import { PERMISSIONS, type Permission, type SystemRole } from "./types";

const ALL_PERMISSIONS = [...PERMISSIONS];

export const ROLE_PERMISSION_MATRIX: Record<SystemRole, readonly Permission[]> = {
  OWNER: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS.filter((p) => p !== "organization:manage"),
  FARM_MANAGER: [
    "organization:read",
    "users:read",
    "farms:read",
    "farms:write",
    "crops:read",
    "crops:write",
    "cultivation:read",
    "cultivation:write",
    "employees:read",
    "employees:write",
    "inventory:read",
    "harvest:read",
    "harvest:write",
  ],
  AGRONOMIST: [
    "organization:read",
    "farms:read",
    "crops:read",
    "crops:write",
    "cultivation:read",
    "cultivation:write",
    "inventory:read",
    "harvest:read",
  ],
  INVENTORY_CLERK: [
    "organization:read",
    "farms:read",
    "inventory:read",
    "inventory:write",
    "purchasing:read",
    "purchasing:write",
    "harvest:read",
    "harvest:write",
    "sales:read",
  ],
  ACCOUNTANT: [
    "organization:read",
    "employees:read",
    "purchasing:read",
    "sales:read",
    "sales:write",
    "finance:read",
    "finance:write",
    "audit:read",
  ],
  VIEWER: [
    "organization:read",
    "farms:read",
    "crops:read",
    "cultivation:read",
    "inventory:read",
    "harvest:read",
    "sales:read",
    "finance:read",
  ],
};

export function getPermissionsForRole(role: SystemRole): Permission[] {
  return [...ROLE_PERMISSION_MATRIX[role]];
}

export function hasPermission(
  roleOrPermissions: SystemRole | readonly Permission[],
  required: Permission
): boolean {
  const effectivePermissions = Array.isArray(roleOrPermissions)
    ? roleOrPermissions
    : ROLE_PERMISSION_MATRIX[roleOrPermissions as SystemRole] ?? [];

  return effectivePermissions.includes(required);
}

export function assertPermission(
  roleOrPermissions: SystemRole | readonly Permission[],
  required: Permission
): void {
  if (!hasPermission(roleOrPermissions, required)) {
    throw new ForbiddenError(`Missing required permission: ${required}`);
  }
}
