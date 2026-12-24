import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { IntegrationsView } from "@/modules/integrations/components/integrations-view";
import { listIntegrationsForOrg } from "@/modules/integrations/services/integration.service";

export const dynamic = "force-dynamic";

export default async function IntegrationsSettingsPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  if (!hasPermission(sessionUser.permissions, "organization.view")) {
    return (
      <ErrorState
        title="Permission Required"
        description="Your assigned role does not include organization.view permission."
        backHref="/dashboard"
      />
    );
  }

  const context = await requireOrganizationContext("organization.view");
  const integrations = await listIntegrationsForOrg(context);
  const canManage = hasPermission(context.permissions, "organization.manage");

  return (
    <div className="space-y-6">
      <PageHeader
        title="External Integrations"
        description="Configure pluggable notification, weather, and cloud storage providers using environment-managed credentials."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Organization Settings", href: "/settings/organization" },
          { label: "Integrations" },
        ]}
      />
      <IntegrationsView
        initialIntegrations={integrations}
        canManage={canManage}
      />
    </div>
  );
}
