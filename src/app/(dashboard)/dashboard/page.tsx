import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Building2,
  Calendar,
  CheckSquare,
  Landmark,
  Mail,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sprout,
  Tractor,
  UserCheck,
  Users,
  Wheat,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import {
  DashboardMetrics,
  DashboardMetricsFallback,
} from "./dashboard-metrics";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { hasPermission } from "@/lib/auth/permissions";
import { getOptionalServerSession } from "@/lib/auth/server-session";
import { listUserOrganizations } from "@/modules/organizations/services/organization.service";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) {
    redirect("/login");
  }

  const organizations = await listUserOrganizations(
    sessionUser.id,
    sessionUser.activeOrganizationId
  );

  if (!sessionUser.activeOrganizationId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Welcome, ${sessionUser.name}`}
          description="Create your first organization or select an existing workspace to begin configuring your team and roles."
          breadcrumbs={[{ label: "Dashboard" }]}
          actions={
            <Link
              href="/organizations/new"
              className={buttonVariants({ size: "sm" })}
            >
              <Plus className="size-4" />
              Create Organization
            </Link>
          }
        />

        <EmptyState
          icon={Building2}
          title="No active organization selected"
          description="Every agricultural workflow in AgriCore ERP operates within an isolated organization tenant. Create a new organization or switch into one you have been invited to."
          actionLabel={
            organizations.length > 0
              ? "Select Organization"
              : "Create Organization"
          }
          actionHref={
            organizations.length > 0
              ? "/organizations/select"
              : "/organizations/new"
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={sessionUser.activeOrganizationName ?? "Organization Overview"}
        description="Multi-tenant authentication, organization workspace, membership, and permission foundation."
        badge={sessionUser.activeRoleName ?? "Member"}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dashboard" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/analytics"
              className={buttonVariants({ size: "sm" })}
            >
              Open Analytics &amp; Reports
            </Link>
            <Link
              href="/organizations/select"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Switch Organization
            </Link>
            {hasPermission(sessionUser.permissions, "invitations.manage") && (
              <Link
                href="/settings/invitations"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Invite Team Member
              </Link>
            )}
          </div>
        }
      />

      <Suspense fallback={<DashboardMetricsFallback />}>
        <DashboardMetrics
          sessionUser={sessionUser}
          organizations={organizations}
        />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Granted Permissions ({sessionUser.activeRoleName})
            </CardTitle>
            <CardDescription>
              Server-enforced permissions resolved dynamically from your active
              organization membership.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {sessionUser.permissions.map((perm) => (
              <Badge
                key={perm}
                variant="outline"
                className="font-mono text-[11px]"
              >
                {perm}
              </Badge>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Organization Administration
            </CardTitle>
            <CardDescription>
              Quick access to authorized Phase 1 administration sections.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            {hasPermission(sessionUser.permissions, "farms.view") && (
              <Link
                href="/farms"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <MapPin className="size-4" />
                Farm & Land Dashboard
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "crops.view") && (
              <Link
                href="/crops"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Sprout className="size-4" />
                Crop Catalogue
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "cultivation.view") && (
              <Link
                href="/cultivation"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Calendar className="size-4" />
                Cultivation Dashboard
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "tasks.view") && (
              <>
                <Link
                  href="/tasks"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <CheckSquare className="size-4" />
                  Task Dashboard
                </Link>
                <Link
                  href="/tasks/my"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <UserCheck className="size-4" />
                  My Tasks
                </Link>
              </>
            )}
            {hasPermission(sessionUser.permissions, "inventory.view") && (
              <Link
                href="/inventory"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Package className="size-4" />
                Inventory Dashboard
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "purchasing.view") && (
              <Link
                href="/purchasing/orders"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ShoppingCart className="size-4" />
                Purchase Orders
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "employees.view") && (
              <Link
                href="/workforce"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Users className="size-4" />
                Workforce & Labour
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "machinery.view") && (
              <Link
                href="/machinery"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Tractor className="size-4" />
                Machinery & Fleet
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "harvest.view") && (
              <Link
                href="/harvest"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Wheat className="size-4" />
                Harvest & Batches
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "sales.view") && (
              <Link
                href="/sales"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ShoppingCart className="size-4" />
                Sales & Distribution
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "finance.view") && (
              <Link
                href="/finance"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Landmark className="size-4" />
                Finance & Reports
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "organization.view") && (
              <Link
                href="/settings/organization"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Building2 className="size-4" />
                Organization Settings
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "users.view") && (
              <Link
                href="/settings/users"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Users className="size-4" />
                Users & Memberships
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "roles.view") && (
              <Link
                href="/settings/roles"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ShieldCheck className="size-4" />
                Roles & Permissions
              </Link>
            )}
            {hasPermission(sessionUser.permissions, "invitations.view") && (
              <Link
                href="/settings/invitations"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Mail className="size-4" />
                Invitations
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
