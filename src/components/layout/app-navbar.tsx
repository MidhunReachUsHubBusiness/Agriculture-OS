"use client";

import Link from "next/link";
import { Building2, LogIn, Menu, Shield } from "lucide-react";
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
import { APP_CONFIG } from "@/constants/app";
import { cn } from "@/lib/utils";

export function AppNavbar({
  onOpenMobileMenu,
}: {
  onOpenMobileMenu: () => void;
}) {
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
          <Badge variant="outline" className="gap-1.5 border-primary/25 bg-accent/60 text-accent-foreground">
            <Shield className="size-3 text-primary" />
            <span>Multi-Tenant Ready</span>
          </Badge>
          <span className="text-xs text-muted-foreground">
            {APP_CONFIG.phase}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          href="/api/health"
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "hidden text-xs sm:inline-flex")}
        >
          System Health
        </Link>

        <Link
          href="/login"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <LogIn className="size-3.5" />
          <span>Sign In</span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="rounded-full"
                aria-label="Workspace account menu"
              />
            }
          >
            <Avatar className="size-8 border">
              <AvatarFallback className="bg-accent text-xs font-semibold text-primary">
                AC
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground">
                    Foundation Workspace
                  </p>
                  <p className="text-[11px] font-normal text-muted-foreground">
                    Auth.js activates in Phase 1
                  </p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/dashboard" />}>
              <Building2 className="size-4" />
              <span>Dashboard Overview</span>
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/login" />}>
              <LogIn className="size-4" />
              <span>Login Preview</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
