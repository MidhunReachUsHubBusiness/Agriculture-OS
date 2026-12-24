"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Bell,
  Building2,
  LogOut,
  Menu,
  Plus,
  Shield,
  UserCircle,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AuthSessionUser } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const UNREAD_CACHE_TTL_MS = 30_000;
const unreadBadgeCache = new Map<string, { count: number; fetchedAt: number }>();

export function AppNavbar({
  sessionUser,
  onOpenMobileMenu,
}: {
  sessionUser: AuthSessionUser;
  onOpenMobileMenu: () => void;
}) {
  const orgId = sessionUser.activeOrganizationId;
  const cached = orgId ? unreadBadgeCache.get(orgId) : undefined;
  const [unreadCount, setUnreadCount] = useState(cached?.count ?? 0);

  useEffect(() => {
    if (!orgId) return;
    const entry = unreadBadgeCache.get(orgId);
    if (entry && Date.now() - entry.fetchedAt < UNREAD_CACHE_TTL_MS) {
      return;
    }

    const controller = new AbortController();
    fetch("/api/notifications?limit=1", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!payload) return;
        const count = Number(payload?.data?.unreadCount ?? 0);
        if (!Number.isNaN(count)) {
          unreadBadgeCache.set(orgId, { count, fetchedAt: Date.now() });
          setUnreadCount(count);
        }
      })
      .catch(() => {
        // Non-blocking navbar badge check (includes AbortError)
      });
    return () => {
      controller.abort();
    };
  }, [orgId]);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b bg-background/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon-sm"
          className="md:hidden"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu className="size-4" />
        </Button>

        <div className="hidden items-center gap-2 sm:flex">
          <Badge
            variant="outline"
            className="gap-1.5 border-primary/25 bg-accent/60 text-accent-foreground"
          >
            <Shield className="size-3 text-primary" />
            <span>
              {sessionUser.activeOrganizationName
                ? sessionUser.activeOrganizationName
                : "No Active Organization"}
            </span>
          </Badge>
          {sessionUser.activeRoleName && (
            <span className="text-xs text-muted-foreground">
              Role: <strong className="font-medium text-foreground">{sessionUser.activeRoleName}</strong>
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          href="/notifications"
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            "relative"
          )}
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Link>

        <Link
          href="/organizations/new"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "hidden sm:inline-flex"
          )}
        >
          <Plus className="size-3.5" />
          <span>New Organization</span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-2 rounded-full pl-1.5 pr-2.5"
                aria-label="User account menu"
              />
            }
          >
            <Avatar className="size-7 border">
              <AvatarFallback className="bg-accent text-xs font-semibold text-primary">
                {getInitials(sessionUser.name)}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-32 truncate text-xs font-medium sm:inline">
              {sessionUser.name}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <div className="space-y-0.5">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {sessionUser.name}
                  </p>
                  <p className="truncate text-[11px] font-normal text-muted-foreground">
                    {sessionUser.email}
                  </p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/profile" />}>
              <UserCircle className="size-4" />
              <span>User Profile & Password</span>
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/organizations/select" />}>
              <Building2 className="size-4" />
              <span>Switch Organization</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="size-4" />
              <span>Sign Out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
