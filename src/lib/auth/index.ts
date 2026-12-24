export {
  SYSTEM_ROLES,
  PERMISSIONS,
  type SystemRole,
  type Permission,
  type AuthSessionUser,
} from "./types";

export {
  ROLE_PERMISSION_MATRIX,
  getPermissionsForRole,
  hasPermission,
  assertPermission,
} from "./permissions";

export {
  buildTenantContext,
  withTenantFilter,
  assertRecordBelongsToTenant,
  type TenantContext,
} from "./tenant-context";
