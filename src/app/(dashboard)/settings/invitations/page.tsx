import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { InvitationsManagementView } from "@/modules/organizations/components/invitations-management-view";
import { listOrganizationInvitations } from "@/modules/organizations/services/invitation.service";
import { listOrganizationRoles } from "@/modules/organizations/services/role.service";

export const dynamic = "force-dynamic";

export default async function InvitationsManagementPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  if (!hasPermission(sessionUser.permissions, "invitations.view")) {
    return (
      <ErrorState
        title="Permission Required"
        description="Your assigned role does not include invitations.view permission."
        backHref="/dashboard"
      />
    );
  }

  const context = await requireOrganizationContext("invitations.view");
  const [invitations, roles] = await Promise.all([
    listOrganizationInvitations(context),
    hasPermission(context.permissions, "roles.view")
      ? listOrganizationRoles(context)
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invitation Management"
        description="Invite colleagues by email, assign initial roles, copy invite links, or revoke pending invitations."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Invitations" },
        ]}
      />
      <InvitationsManagementView
        initialInvitations={invitations}
        roles={roles}
        canManage={hasPermission(context.permissions, "invitations.manage")}
      />
    </div>
  );
}
