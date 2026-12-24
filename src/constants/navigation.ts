import type { Permission } from "@/lib/auth/types";

export interface ErpNavItem {
  title: string;
  href: string;
  iconName:
    | "layout-dashboard"
    | "building-2"
    | "users"
    | "shield-check"
    | "mail"
    | "file-text"
    | "user-circle"
    | "map"
    | "sprout"
    | "package"
    | "wheat"
    | "landmark";
  requiredPermission?: Permission;
  badge?: string;
  disabled?: boolean;
}

export interface ErpNavGroup {
  label: string;
  items: ErpNavItem[];
}

export const ERP_NAVIGATION: ErpNavGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        title: "Overview",
        href: "/dashboard",
        iconName: "layout-dashboard",
      },
      {
        title: "Switch Organization",
        href: "/organizations/select",
        iconName: "building-2",
      },
      {
        title: "My Profile",
        href: "/profile",
        iconName: "user-circle",
      },
    ],
  },
  {
    label: "Organization Admin",
    items: [
      {
        title: "Organization Settings",
        href: "/settings/organization",
        iconName: "building-2",
        requiredPermission: "organization.view",
      },
      {
        title: "Users & Memberships",
        href: "/settings/users",
        iconName: "users",
        requiredPermission: "users.view",
      },
      {
        title: "Roles & Permissions",
        href: "/settings/roles",
        iconName: "shield-check",
        requiredPermission: "roles.view",
      },
      {
        title: "Invitations",
        href: "/settings/invitations",
        iconName: "mail",
        requiredPermission: "invitations.view",
      },
      {
        title: "Audit Logs",
        href: "/settings/audit-logs",
        iconName: "file-text",
        requiredPermission: "audit.view",
      },
    ],
  },
  {
    label: "Operations Roadmap",
    items: [
      {
        title: "Farms & Plots",
        href: "/dashboard",
        iconName: "map",
        badge: "Phase 2",
        disabled: true,
      },
      {
        title: "Crops & Cultivation",
        href: "/dashboard",
        iconName: "sprout",
        badge: "Phase 3",
        disabled: true,
      },
      {
        title: "Workforce & Inventory",
        href: "/dashboard",
        iconName: "package",
        badge: "Phase 4",
        disabled: true,
      },
      {
        title: "Procurement & Harvest",
        href: "/dashboard",
        iconName: "wheat",
        badge: "Phase 5",
        disabled: true,
      },
      {
        title: "Sales & Finance",
        href: "/dashboard",
        iconName: "landmark",
        badge: "Phases 6–7",
        disabled: true,
      },
    ],
  },
];
