import type { NavGroup } from "@/types";

/**
 * Primary ERP navigation registry.
 * Phase 0 only exposes active foundational routes to avoid dead links or
 * unimplemented placeholder noise. Business module entries are added as each
 * phase is implemented and verified.
 */
export const ERP_NAVIGATION: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        title: "Overview",
        href: "/dashboard",
        iconName: "layout-dashboard",
        description: "Platform foundation status and module readiness",
      },
    ],
  },
  {
    label: "Upcoming Modules",
    items: [
      {
        title: "Auth & Tenants",
        href: "/dashboard",
        iconName: "shield-check",
        badge: "Phase 1",
        disabled: true,
      },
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
