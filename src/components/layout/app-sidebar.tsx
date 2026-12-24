"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Building2,
  CalendarDays,
  CalendarRange,
  Check,
  CheckSquare,
  ChevronsUpDown,
  ClipboardList,
  Clock,
  DollarSign,
  Droplets,
  FileText,
  FlaskConical,
  Fuel,
  History,
  Landmark,
  Layers,
  LayoutDashboard,
  Mail,
  Map,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sprout,
  Tags,
  Tractor,
  Truck,
  UserCheck,
  UserCircle,
  Users,
  Warehouse,
  Wheat,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { APP_CONFIG } from "@/constants/app";
import { ERP_NAVIGATION, type ErpNavItem } from "@/constants/navigation";
import { hasPermission } from "@/lib/auth/permissions";
import type { AuthSessionUser } from "@/lib/auth/types";
import { apiFetch } from "@/lib/utils/api-client";
import { cn } from "@/lib/utils";
import type { UserOrganizationSummary } from "@/modules/organizations/services/organization.service";

const NAV_ICON_MAP: Record<ErpNavItem["iconName"], typeof LayoutDashboard> = {
  "layout-dashboard": LayoutDashboard,
  "building-2": Building2,
  users: Users,
  "shield-check": ShieldCheck,
  mail: Mail,
  "file-text": FileText,
  "user-circle": UserCircle,
  map: Map,
  layers: Layers,
  "flask-conical": FlaskConical,
  droplets: Droplets,
  "bar-chart-3": BarChart3,
  sprout: Sprout,
  tags: Tags,
  "calendar-range": CalendarRange,
  "clipboard-list": ClipboardList,
  "check-square": CheckSquare,
  "user-check": UserCheck,
  "calendar-days": CalendarDays,
  history: History,
  warehouse: Warehouse,
  "shopping-cart": ShoppingCart,
  truck: Truck,
  boxes: Boxes,
  "alert-triangle": AlertTriangle,
  package: Package,
  clock: Clock,
  "dollar-sign": DollarSign,
  tractor: Tractor,
  wrench: Wrench,
  fuel: Fuel,
  wheat: Wheat,
  landmark: Landmark,
};

export function AppSidebar({
  sessionUser,
  organizations,
  onNavigate,
  className,
}: {
  sessionUser: AuthSessionUser;
  organizations: UserOrganizationSummary[];
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { update } = useSession();
  const [switchingOrgId, setSwitchingOrgId] = useState<string | null>(null);

  const activeOrganizations = organizations.filter(
    (org) => org.membershipStatus === "active"
  );

  const handleSwitchOrganization = async (organizationId: string) => {
    if (organizationId === sessionUser.activeOrganizationId || switchingOrgId) {
      return;
    }

    setSwitchingOrgId(organizationId);
    try {
      const { data } = await apiFetch<UserOrganizationSummary>(
        "/api/organizations/switch",
        {
          method: "POST",
          body: JSON.stringify({ organizationId }),
        }
      );

      await update({
        activeOrganizationId: data.organizationId,
        activeOrganizationName: data.name,
        activeRoleId: data.roleId,
        activeRoleName: data.roleName,
        permissions: data.permissions,
      });

      toast.success(`Switched workspace to ${data.name}`);
      onNavigate?.();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to switch organization"
      );
    } finally {
      setSwitchingOrgId(null);
    }
  };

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

      <div className="border-b border-sidebar-border px-3 py-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-sidebar-border bg-background/90 px-3 py-2 text-left transition-colors hover:bg-background"
              />
            }
          >
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Active Organization
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                {sessionUser.activeOrganizationName ?? "No Organization Selected"}
              </p>
              {sessionUser.activeRoleName && (
                <p className="truncate text-[11px] text-primary">
                  {sessionUser.activeRoleName}
                </p>
              )}
            </div>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Your Organizations</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {activeOrganizations.length === 0 ? (
              <DropdownMenuItem disabled>
                No active organizations
              </DropdownMenuItem>
            ) : (
              activeOrganizations.map((org) => {
                const isCurrent =
                  org.organizationId === sessionUser.activeOrganizationId;
                return (
                  <DropdownMenuItem
                    key={org.organizationId}
                    disabled={Boolean(switchingOrgId)}
                    onClick={() => handleSwitchOrganization(org.organizationId)}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{org.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {org.roleName}
                      </p>
                    </div>
                    {isCurrent && <Check className="size-3.5 text-primary" />}
                  </DropdownMenuItem>
                );
              })
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              render={<Link href="/organizations/new" onClick={onNavigate} />}
            >
              <Plus className="size-4" />
              <span>Create Organization</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              render={<Link href="/organizations/select" onClick={onNavigate} />}
            >
              <Building2 className="size-4" />
              <span>Manage Workspaces</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {ERP_NAVIGATION.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (!item.requiredPermission) return true;
            if (!sessionUser.activeOrganizationId) return false;
            return hasPermission(sessionUser.permissions, item.requiredPermission);
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label} className="space-y-1.5">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </p>
              <ul className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = NAV_ICON_MAP[item.iconName];
                  const isExactOnly =
                    item.href === "/dashboard" ||
                    item.href === "/farms" ||
                    item.href === "/crops" ||
                    item.href === "/cultivation" ||
                    item.href === "/tasks" ||
                    item.href === "/inventory";
                  const isActive =
                    !item.disabled &&
                    (pathname === item.href ||
                      (!isExactOnly && pathname.startsWith(`${item.href}/`)));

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
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border px-4 py-3 text-xs text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>Phase 3 — Crops & Cultivation</span>
          <span className="font-mono text-[11px]">v{APP_CONFIG.version}</span>
        </div>
      </div>
    </aside>
  );
}
