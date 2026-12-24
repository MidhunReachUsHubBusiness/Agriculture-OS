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
    | "layers"
    | "flask-conical"
    | "droplets"
    | "bar-chart-3"
    | "sprout"
    | "tags"
    | "calendar-range"
    | "clipboard-list"
    | "check-square"
    | "user-check"
    | "calendar-days"
    | "history"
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
    label: "Farm & Land Management",
    items: [
      {
        title: "Farm Dashboard",
        href: "/farms",
        iconName: "map",
        requiredPermission: "farms.view",
      },
      {
        title: "Farms",
        href: "/farms/list",
        iconName: "building-2",
        requiredPermission: "farms.view",
      },
      {
        title: "Plots",
        href: "/farms/plots",
        iconName: "layers",
        requiredPermission: "farms.view",
      },
      {
        title: "Soil Records",
        href: "/farms/soil-records",
        iconName: "flask-conical",
        requiredPermission: "farms.view",
      },
      {
        title: "Water Sources",
        href: "/farms/water-sources",
        iconName: "droplets",
        requiredPermission: "farms.view",
      },
      {
        title: "Farm Reports",
        href: "/farms/reports",
        iconName: "bar-chart-3",
        requiredPermission: "farms.view",
      },
    ],
  },
  {
    label: "Crops & Cultivation",
    items: [
      {
        title: "Crop Catalogue",
        href: "/crops",
        iconName: "sprout",
        requiredPermission: "crops.view",
      },
      {
        title: "Crop Varieties",
        href: "/crops/varieties",
        iconName: "tags",
        requiredPermission: "crops.view",
      },
      {
        title: "Cultivation Dashboard",
        href: "/cultivation",
        iconName: "calendar-range",
        requiredPermission: "cultivation.view",
      },
      {
        title: "Activity History",
        href: "/cultivation/activities",
        iconName: "clipboard-list",
        requiredPermission: "cultivation.view",
      },
      {
        title: "Crop Reports",
        href: "/crops/reports",
        iconName: "bar-chart-3",
        requiredPermission: "crops.view",
      },
    ],
  },
  {
    label: "Field Operations",
    items: [
      {
        title: "Task Dashboard",
        href: "/tasks",
        iconName: "check-square",
        requiredPermission: "tasks.view",
      },
      {
        title: "My Tasks",
        href: "/tasks/my",
        iconName: "user-check",
        requiredPermission: "tasks.view",
      },
      {
        title: "Task Listing",
        href: "/tasks/list",
        iconName: "clipboard-list",
        requiredPermission: "tasks.view",
      },
      {
        title: "Team Management",
        href: "/tasks/team",
        iconName: "users",
        requiredPermission: "tasks.assign",
      },
      {
        title: "Task Calendar",
        href: "/tasks/calendar",
        iconName: "calendar-days",
        requiredPermission: "tasks.view",
      },
      {
        title: "Field Activity Records",
        href: "/tasks/activities",
        iconName: "sprout",
        requiredPermission: "tasks.view",
      },
      {
        title: "Activity Timeline",
        href: "/tasks/timeline",
        iconName: "history",
        requiredPermission: "tasks.view",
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
        title: "Workforce & Inventory",
        href: "/dashboard",
        iconName: "package",
        badge: "Next Phase",
        disabled: true,
      },
      {
        title: "Procurement & Harvest",
        href: "/dashboard",
        iconName: "wheat",
        badge: "Planned",
        disabled: true,
      },
      {
        title: "Sales & Finance",
        href: "/dashboard",
        iconName: "landmark",
        badge: "Planned",
        disabled: true,
      },
    ],
  },
];
