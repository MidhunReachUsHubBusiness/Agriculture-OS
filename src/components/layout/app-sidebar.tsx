"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarRange,
  Landmark,
  LayoutDashboard,
  Map,
  Package,
  ShieldCheck,
  ShoppingCart,
  Sprout,
  Users,
  Wheat,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { APP_CONFIG } from "@/constants/app";
import { ERP_NAVIGATION } from "@/constants/navigation";
import type { NavItem } from "@/types";
import { cn } from "@/lib/utils";

const NAV_ICON_MAP: Record<NavItem["iconName"], typeof LayoutDashboard> = {
  "layout-dashboard": LayoutDashboard,
  "building-2": Building2,
  map: Map,
  sprout: Sprout,
  "calendar-range": CalendarRange,
  package: Package,
  users: Users,
  wheat: Wheat,
  "shopping-cart": ShoppingCart,
  landmark: Landmark,
  "shield-check": ShieldCheck,
};

export function AppSidebar({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        "flex h-full w-64 flex-col border-r bg-sidebar text-sidebar-foreground",
        className
      )}
    >
      <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-4">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
          <Sprout className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">
            {APP_CONFIG.name}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            Enterprise Platform
          </p>
        </div>
      </div>

      <div className="border-b border-sidebar-border px-4 py-3">
        <div className="rounded-lg border border-sidebar-border bg-background/80 px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Tenant Context
          </p>
          <p className="mt-0.5 truncate text-xs font-medium text-foreground">
            Foundation Shell (Phase 0)
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {ERP_NAVIGATION.map((group) => (
          <div key={group.label} className="space-y-1.5">
            <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = NAV_ICON_MAP[item.iconName];
                const isActive = !item.disabled && pathname === item.href;

                if (item.disabled) {
                  return (
                    <li key={item.title}>
                      <div
                        aria-disabled="true"
                        className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-muted-foreground/75"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className="size-4 shrink-0 opacity-70" />
                          <span className="truncate">{item.title}</span>
                        </span>
                        {item.badge && (
                          <Badge
                            variant="outline"
                            className="h-5 px-1.5 text-[10px] font-normal text-muted-foreground"
                          >
                            {item.badge}
                          </Badge>
                        )}
                      </div>
                    </li>
                  );
                }

                return (
                  <li key={item.title}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="size-4 shrink-0 text-primary" />
                        <span className="truncate">{item.title}</span>
                      </span>
                      {item.badge && (
                        <Badge variant="secondary" className="text-[10px]">
                          {item.badge}
                        </Badge>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border px-4 py-3 text-xs text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>{APP_CONFIG.phase}</span>
          <span className="font-mono text-[11px]">v{APP_CONFIG.version}</span>
        </div>
      </div>
    </aside>
  );
}
