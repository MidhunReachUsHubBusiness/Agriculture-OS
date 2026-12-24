import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { listOrganizationAuditLogs } from "@/modules/auth/services/audit.service";
import { AuditLogsView } from "@/modules/organizations/components/audit-logs-view";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  if (!hasPermission(sessionUser.permissions, "audit.view")) {
    return (
      <ErrorState
        title="Permission Required"
        description="Your assigned role does not include audit.view permission."
        backHref="/dashboard"
      />
    );
  }

  const context = await requireOrganizationContext("audit.view");
  const result = await listOrganizationAuditLogs(context.organizationId, {
    limit: 100,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Audit Logs"
        description="Immutable security and administrative event trail scoped strictly to this organization."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Audit Logs" },
        ]}
      />
      <AuditLogsView logs={result.items} />
    </div>
  );
}
