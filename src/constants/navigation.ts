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
    | "warehouse"
    | "shopping-cart"
    | "truck"
    | "boxes"
    | "alert-triangle"
    | "package"
    | "clock"
    | "dollar-sign"
    | "tractor"
    | "wrench"
    | "fuel"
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
        title: "Analytics & Reports",
        href: "/analytics",
        iconName: "bar-chart-3",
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
    label: "Inventory & Procurement",
    items: [
      {
        title: "Inventory Dashboard",
        href: "/inventory",
        iconName: "package",
        requiredPermission: "inventory.view",
      },
      {
        title: "Item Listing",
        href: "/inventory/items",
        iconName: "tags",
        requiredPermission: "inventory.view",
      },
      {
        title: "Stock Overview",
        href: "/inventory/stock",
        iconName: "boxes",
        requiredPermission: "inventory.view",
      },
      {
        title: "Stock Movements",
        href: "/inventory/movements",
        iconName: "history",
        requiredPermission: "inventory.view",
      },
      {
        title: "Warehouses",
        href: "/inventory/warehouses",
        iconName: "warehouse",
        requiredPermission: "warehouses.view",
      },
      {
        title: "Suppliers",
        href: "/purchasing/suppliers",
        iconName: "truck",
        requiredPermission: "purchasing.view",
      },
      {
        title: "Purchase Orders",
        href: "/purchasing/orders",
        iconName: "shopping-cart",
        requiredPermission: "purchasing.view",
      },
      {
        title: "Goods Receipts",
        href: "/purchasing/receipts",
        iconName: "clipboard-list",
        requiredPermission: "purchasing.view",
      },
      {
        title: "Low-Stock Reports",
        href: "/inventory/reports/low-stock",
        iconName: "alert-triangle",
        requiredPermission: "inventory.view",
      },
      {
        title: "Expiry Reports",
        href: "/inventory/reports/expiry",
        iconName: "bar-chart-3",
        requiredPermission: "inventory.view",
      },
    ],
  },
  {
    label: "Workforce & Labour",
    items: [
      {
        title: "Workforce Dashboard",
        href: "/workforce",
        iconName: "users",
        requiredPermission: "employees.view",
      },
      {
        title: "Employees",
        href: "/workforce/employees",
        iconName: "user-check",
        requiredPermission: "employees.view",
      },
      {
        title: "Attendance & Leaves",
        href: "/workforce/attendance",
        iconName: "clock",
        requiredPermission: "employees.view",
      },
      {
        title: "Labour & Wages",
        href: "/workforce/labour",
        iconName: "dollar-sign",
        requiredPermission: "employees.view",
      },
    ],
  },
  {
    label: "Machinery & Fleet",
    items: [
      {
        title: "Machinery Dashboard",
        href: "/machinery",
        iconName: "tractor",
        requiredPermission: "machinery.view",
      },
      {
        title: "Equipment & Allocations",
        href: "/machinery/equipment",
        iconName: "clipboard-list",
        requiredPermission: "machinery.view",
      },
      {
        title: "Maintenance & Repairs",
        href: "/machinery/maintenance",
        iconName: "wrench",
        requiredPermission: "machinery.view",
      },
      {
        title: "Fuel Consumption",
        href: "/machinery/fuel",
        iconName: "fuel",
        requiredPermission: "machinery.view",
      },
    ],
  },
  {
    label: "Harvest & Post-Harvest",
    items: [
      {
        title: "Harvest Dashboard",
        href: "/harvest",
        iconName: "wheat",
        requiredPermission: "harvest.view",
      },
      {
        title: "Plans & Grades",
        href: "/harvest/plans",
        iconName: "calendar-days",
        requiredPermission: "harvest.view",
      },
      {
        title: "Harvest Records",
        href: "/harvest/records",
        iconName: "clipboard-list",
        requiredPermission: "harvest.view",
      },
      {
        title: "Traceable Batches",
        href: "/harvest/batches",
        iconName: "boxes",
        requiredPermission: "harvest.view",
      },
      {
        title: "Quality & Storage",
        href: "/harvest/quality",
        iconName: "check-square",
        requiredPermission: "harvest.view",
      },
    ],
  },
  {
    label: "Sales & Distribution",
    items: [
      {
        title: "Sales Dashboard",
        href: "/sales",
        iconName: "shopping-cart",
        requiredPermission: "sales.view",
      },
      {
        title: "Customers",
        href: "/sales/customers",
        iconName: "users",
        requiredPermission: "sales.view",
      },
      {
        title: "Products & Pricing",
        href: "/sales/products",
        iconName: "tags",
        requiredPermission: "sales.view",
      },
      {
        title: "Orders & Quotes",
        href: "/sales/orders",
        iconName: "clipboard-list",
        requiredPermission: "sales.view",
      },
      {
        title: "Deliveries & Billing",
        href: "/sales/deliveries",
        iconName: "truck",
        requiredPermission: "sales.view",
      },
    ],
  },
  {
    label: "Finance & Accounting",
    items: [
      {
        title: "Finance Dashboard",
        href: "/finance",
        iconName: "landmark",
        requiredPermission: "finance.view",
      },
      {
        title: "Accounts & Transactions",
        href: "/finance/transactions",
        iconName: "dollar-sign",
        requiredPermission: "finance.view",
      },
      {
        title: "Cultivation Costing",
        href: "/finance/costing",
        iconName: "sprout",
        requiredPermission: "finance.view",
      },
      {
        title: "Financial Reports",
        href: "/finance/reports",
        iconName: "bar-chart-3",
        requiredPermission: "finance.view",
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
      {
        title: "Notifications",
        href: "/notifications",
        iconName: "mail",
      },
      {
        title: "Integrations",
        href: "/settings/integrations",
        iconName: "shield-check",
        requiredPermission: "organization.view",
      },
      {
        title: "Scheduled Jobs",
        href: "/settings/jobs",
        iconName: "clock",
        requiredPermission: "organization.manage",
      },
    ],
  },
];
