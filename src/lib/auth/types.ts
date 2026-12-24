/**
 * Foundational Role-Based Access Control (RBAC) and session contracts.
 * Auth.js authentication providers and database enforcement are wired in Phase 1.
 */

export const SYSTEM_ROLES = [
  "OWNER",
  "ADMIN",
  "FARM_MANAGER",
  "AGRONOMIST",
  "INVENTORY_CLERK",
  "ACCOUNTANT",
  "VIEWER",
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const PERMISSIONS = [
  "organization:read",
  "organization:manage",
  "users:read",
  "users:manage",
  "farms:read",
  "farms:write",
  "crops:read",
  "crops:write",
  "cultivation:read",
  "cultivation:write",
  "employees:read",
  "employees:write",
  "inventory:read",
  "inventory:write",
  "purchasing:read",
  "purchasing:write",
  "harvest:read",
  "harvest:write",
  "sales:read",
  "sales:write",
  "finance:read",
  "finance:write",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export interface AuthSessionUser {
  id: string;
  email: string;
  name: string;
  organizationId: string;
  organizationName: string;
  role: SystemRole;
  permissions: Permission[];
}
