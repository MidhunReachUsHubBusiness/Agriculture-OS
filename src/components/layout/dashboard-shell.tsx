"use client";

import { useState, type ReactNode } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { AuthSessionProvider } from "@/components/providers/auth-session-provider";
import type { AuthSessionUser } from "@/lib/auth/types";
import type { UserOrganizationSummary } from "@/modules/organizations/services/organization.service";
import { AppNavbar } from "./app-navbar";
import { AppSidebar } from "./app-sidebar";
import { MainContainer } from "./main-container";

export function DashboardShell({
  sessionUser,
  organizations,
  children,
}: {
  sessionUser: AuthSessionUser;
  organizations: UserOrganizationSummary[];
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <AuthSessionProvider>
      <div className="flex min-h-screen w-full bg-background">
        <div className="hidden md:block md:shrink-0">
          <div className="sticky top-0 h-screen">
            <AppSidebar sessionUser={sessionUser} organizations={organizations} />
          </div>
        </div>

        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" className="w-64 p-0" showCloseButton={false}>
            <AppSidebar
              sessionUser={sessionUser}
              organizations={organizations}
              onNavigate={() => setMobileMenuOpen(false)}
              className="w-full border-r-0"
            />
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <AppNavbar
            sessionUser={sessionUser}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />
          <MainContainer>{children}</MainContainer>
        </div>
      </div>
    </AuthSessionProvider>
  );
}
