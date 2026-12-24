/**
 * Granular Permission Catalog and Multi-Organization Session Contracts.
 * Authorization checks evaluate resolved permission sets from the active
 * Membership -> Role assignment rather than relying solely on role names.
 */

export const PERMISSIONS = [
  "organization.view",
  "organization.manage",
  "users.view",
  "users.manage",
  "roles.view",
  "roles.manage",
  "invitations.view",
  "invitations.manage",
  "audit.view",
  "farms.view",
  "farms.create",
  "farms.update",
  "farms.delete",
  "crops.view",
  "crops.create",
  "crops.update",
  "crops.delete",
  "cultivation.view",
  "cultivation.manage",
  "tasks.view",
  "tasks.create",
  "tasks.assign",
  "tasks.update",
  "tasks.verify",
  "tasks.delete",
  "employees.view",
  "employees.manage",
  "machinery.view",
  "machinery.manage",
  "inventory.view",
  "inventory.manage",
  "harvest.view",
  "harvest.manage",
  "warehouses.view",
  "warehouses.manage",
  "purchasing.view",
  "purchasing.manage",
  "sales.view",
  "sales.manage",
  "finance.view",
  "finance.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const INITIAL_ROLE_SLUGS = [
  "organization-owner",
  "admin",
  "farm-manager",
  "agriculture-supervisor",
  "field-worker",
  "inventory-manager",
  "accountant",
  "sales-manager",
  "warehouse-manager",
] as const;

export type InitialRoleSlug = (typeof INITIAL_ROLE_SLUGS)[number];

export interface RoleSeedDefinition {
  name: string;
  slug: InitialRoleSlug;
  description: string;
  isSystem: boolean;
  isOwnerRole: boolean;
  permissions: readonly Permission[];
}

export interface AuthSessionUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  activeOrganizationId: string | null;
  activeOrganizationName: string | null;
  activeRoleId: string | null;
  activeRoleName: string | null;
  permissions: Permission[];
}
