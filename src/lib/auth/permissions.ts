import { ForbiddenError } from "@/lib/utils/errors";
import {
  PERMISSIONS,
  type InitialRoleSlug,
  type Permission,
  type RoleSeedDefinition,
} from "./types";

const ALL_PERMISSIONS: readonly Permission[] = [...PERMISSIONS];

export interface PermissionGroup {
  group: string;
  permissions: {
    key: Permission;
    label: string;
    description: string;
  }[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    group: "Organization & Administration",
    permissions: [
      { key: "organization.view", label: "View Organization", description: "Read organization profile and preferences" },
      { key: "organization.manage", label: "Manage Organization", description: "Update organization settings, branding, and legal info" },
      { key: "users.view", label: "View Members", description: "Inspect organization team members and statuses" },
      { key: "users.manage", label: "Manage Members", description: "Assign roles, suspend, reactivate, or remove members" },
      { key: "roles.view", label: "View Roles", description: "Inspect roles and permission matrices" },
      { key: "roles.manage", label: "Manage Roles", description: "Create, edit, or delete custom organization roles" },
      { key: "invitations.view", label: "View Invitations", description: "Inspect pending and historical user invitations" },
      { key: "invitations.manage", label: "Manage Invitations", description: "Send, resend, and revoke organization invitations" },
      { key: "audit.view", label: "View Audit Logs", description: "Inspect security and administrative audit trails" },
    ],
  },
  {
    group: "Farms & Agronomy",
    permissions: [
      { key: "farms.view", label: "View Farms", description: "View farm properties and land plots" },
      { key: "farms.create", label: "Create Farms", description: "Create new farms and land plots" },
      { key: "farms.update", label: "Update Farms", description: "Edit farm and plot metadata" },
      { key: "farms.delete", label: "Delete Farms", description: "Archive or remove farm records" },
      { key: "crops.view", label: "View Crops", description: "Read crop catalog and agronomic varieties" },
      { key: "crops.create", label: "Create Crops", description: "Add crop definitions and varieties" },
      { key: "crops.update", label: "Update Crops", description: "Edit crop guidelines and parameters" },
      { key: "crops.delete", label: "Delete Crops", description: "Archive or delete crop entries" },
      { key: "cultivation.view", label: "View Cultivation", description: "View planting cycles and field activity logs" },
      { key: "cultivation.manage", label: "Manage Cultivation", description: "Create and manage cultivation cycles and activities" },
      { key: "tasks.view", label: "View Field Tasks", description: "View operational tasks, team schedules, calendars, and activity history" },
      { key: "tasks.create", label: "Create Field Tasks", description: "Create operational tasks linked to farms, plots, and cultivation cycles" },
      { key: "tasks.assign", label: "Assign Field Tasks", description: "Assign and reassign field tasks to team members" },
      { key: "tasks.update", label: "Execute & Update Tasks", description: "Update assigned task progress, completion notes, problem reports, and attachments" },
      { key: "tasks.verify", label: "Verify Completed Work", description: "Review submitted task completions and approve or reject work" },
      { key: "tasks.delete", label: "Delete Field Tasks", description: "Cancel or remove operational field tasks" },
    ],
  },
  {
    group: "Workforce, Inventory & Storage",
    permissions: [
      { key: "employees.view", label: "View Employees", description: "View workforce records, attendance, leaves, and wage logs" },
      { key: "employees.manage", label: "Manage Employees", description: "Manage staff profiles, attendance corrections, leaves, and wages" },
      { key: "machinery.view", label: "View Machinery & Fleet", description: "View tractors, equipment, allocations, maintenance, and fuel logs" },
      { key: "machinery.manage", label: "Manage Machinery & Fleet", description: "Register equipment, assign allocations, and log maintenance or fuel" },
      { key: "inventory.view", label: "View Inventory", description: "View stock items, balances, and reorder alerts" },
      { key: "inventory.manage", label: "Manage Inventory", description: "Create items and record stock adjustments" },
      { key: "harvest.view", label: "View Harvests", description: "View harvest batches and yield records" },
      { key: "harvest.manage", label: "Manage Harvests", description: "Record harvests and quality grading" },
      { key: "warehouses.view", label: "View Warehouses", description: "View storage facilities and batch stock" },
      { key: "warehouses.manage", label: "Manage Warehouses", description: "Manage storage facilities and inter-warehouse transfers" },
    ],
  },
  {
    group: "Procurement, Sales & Finance",
    permissions: [
      { key: "purchasing.view", label: "View Purchasing", description: "View suppliers, purchase orders, and receipts" },
      { key: "purchasing.manage", label: "Manage Purchasing", description: "Create purchase orders and receive goods" },
      { key: "sales.view", label: "View Sales", description: "View customers, sales orders, and invoices" },
      { key: "sales.manage", label: "Manage Sales", description: "Create sales orders, dispatches, and invoices" },
      { key: "finance.view", label: "View Finance", description: "View ledgers, expenses, revenues, and financial reports" },
      { key: "finance.manage", label: "Manage Finance", description: "Record financial transactions, payables, and receivables" },
    ],
  },
];

export const INITIAL_ROLE_DEFINITIONS: readonly RoleSeedDefinition[] = [
  {
    name: "Organization Owner",
    slug: "organization-owner",
    description: "Full administrative, security, operational, and financial control across the organization.",
    isSystem: true,
    isOwnerRole: true,
    permissions: ALL_PERMISSIONS,
  },
  {
    name: "Admin",
    slug: "admin",
    description: "Manages users, roles, invitations, organization settings, and operational workflows.",
    isSystem: true,
    isOwnerRole: false,
    permissions: ALL_PERMISSIONS,
  },
  {
    name: "Farm Manager",
    slug: "farm-manager",
    description: "Oversees farms, land plots, crop planning, cultivation cycles, workforce, and harvests.",
    isSystem: true,
    isOwnerRole: false,
    permissions: [
      "organization.view",
      "users.view",
      "farms.view",
      "farms.create",
      "farms.update",
      "farms.delete",
      "crops.view",
      "crops.create",
      "crops.update",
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
      "purchasing.view",
      "harvest.view",
      "harvest.manage",
      "warehouses.view",
      "warehouses.manage",
    ],
  },
  {
    name: "Agriculture Supervisor",
    slug: "agriculture-supervisor",
    description: "Supervises daily cultivation operations, crop health, field labor, and harvest capture.",
    isSystem: true,
    isOwnerRole: false,
    permissions: [
      "organization.view",
      "farms.view",
      "crops.view",
      "crops.create",
      "crops.update",
      "cultivation.view",
      "cultivation.manage",
      "tasks.view",
      "tasks.create",
      "tasks.assign",
      "tasks.update",
      "tasks.verify",
      "employees.view",
      "inventory.view",
      "harvest.view",
      "harvest.manage",
    ],
  },
  {
    name: "Field Worker",
    slug: "field-worker",
    description: "Executes assigned field tasks, submits progress, uploads proof, and reports field observations.",
    isSystem: true,
    isOwnerRole: false,
    permissions: [
      "organization.view",
      "farms.view",
      "crops.view",
      "cultivation.view",
      "tasks.view",
      "tasks.update",
      "harvest.view",
    ],
  },
  {
    name: "Inventory Manager",
    slug: "inventory-manager",
    description: "Manages agricultural inputs, supplier purchasing, stock movements, and warehouse levels.",
    isSystem: true,
    isOwnerRole: false,
    permissions: [
      "organization.view",
      "farms.view",
      "inventory.view",
      "inventory.manage",
      "purchasing.view",
      "purchasing.manage",
      "warehouses.view",
      "warehouses.manage",
      "harvest.view",
    ],
  },
  {
    name: "Accountant",
    slug: "accountant",
    description: "Manages financial ledgers, AP/AR payments, payroll costing, and audit trail visibility.",
    isSystem: true,
    isOwnerRole: false,
    permissions: [
      "organization.view",
      "employees.view",
      "purchasing.view",
      "sales.view",
      "finance.view",
      "finance.manage",
      "audit.view",
    ],
  },
  {
    name: "Sales Manager",
    slug: "sales-manager",
    description: "Manages customer relationships, sales orders, produce fulfillment, and invoicing.",
    isSystem: true,
    isOwnerRole: false,
    permissions: [
      "organization.view",
      "inventory.view",
      "warehouses.view",
      "harvest.view",
      "sales.view",
      "sales.manage",
      "finance.view",
    ],
  },
  {
    name: "Warehouse Manager",
    slug: "warehouse-manager",
    description: "Manages storage facilities, harvested batch intake, stock transfers, and dispatch readiness.",
    isSystem: true,
    isOwnerRole: false,
    permissions: [
      "organization.view",
      "inventory.view",
      "inventory.manage",
      "harvest.view",
      "harvest.manage",
      "warehouses.view",
      "warehouses.manage",
      "purchasing.view",
      "sales.view",
    ],
  },
];

export const INITIAL_ROLE_MAP: Record<InitialRoleSlug, RoleSeedDefinition> =
  Object.fromEntries(
    INITIAL_ROLE_DEFINITIONS.map((role) => [role.slug, role])
  ) as Record<InitialRoleSlug, RoleSeedDefinition>;

export function getRoleDefinitionBySlug(
  slug: InitialRoleSlug
): RoleSeedDefinition {
  return INITIAL_ROLE_MAP[slug];
}

export function hasPermission(
  permissions: readonly Permission[] | null | undefined,
  required: Permission
): boolean {
  if (!permissions || permissions.length === 0) {
    return false;
  }
  return permissions.includes(required);
}

export function hasAllPermissions(
  permissions: readonly Permission[] | null | undefined,
  required: readonly Permission[]
): boolean {
  return required.every((perm) => hasPermission(permissions, perm));
}

export function assertPermission(
  permissions: readonly Permission[] | null | undefined,
  required: Permission
): void {
  if (!hasPermission(permissions, required)) {
    throw new ForbiddenError(`Missing required permission: ${required}`);
  }
}

export function assertAnyPermission(
  permissions: readonly Permission[] | null | undefined,
  required: readonly Permission[]
): void {
  if (!required.some((perm) => hasPermission(permissions, perm))) {
    throw new ForbiddenError(
      `Missing one of required permissions: ${required.join(", ")}`
    );
  }
}
