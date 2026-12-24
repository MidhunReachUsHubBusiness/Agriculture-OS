import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { getOptionalServerSession, requireOrganizationContext } from "@/lib/auth/server-session";
import { OrganizationSettingsView } from "@/modules/organizations/components/organization-settings-view";
import { getActiveOrganizationDetails } from "@/modules/organizations/services/organization.service";

export const dynamic = "force-dynamic";

export default async function OrganizationSettingsPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  if (!hasPermission(sessionUser.permissions, "organization.view")) {
    return (
      <ErrorState
        title="Permission Required"
        description="Your assigned role does not grant organization.view access."
        backHref="/dashboard"
      />
    );
  }

  const context = await requireOrganizationContext("organization.view");
  const organization = await getActiveOrganizationDetails(context);
  const canManage = hasPermission(context.permissions, "organization.manage");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Settings"
        description="Configure business details, contact channels, address, logo, and operational units."
        badge={organization.slug}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Organization Settings" },
        ]}
      />
      <OrganizationSettingsView
        organization={organization}
        canManage={canManage}
      />
    </div>
  );
}
