import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { MembersManagementView } from "@/modules/organizations/components/members-management-view";
import { listOrganizationMembers } from "@/modules/organizations/services/membership.service";
import { listOrganizationRoles } from "@/modules/organizations/services/role.service";

export const dynamic = "force-dynamic";

export default async function UsersManagementPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  if (!hasPermission(sessionUser.permissions, "users.view")) {
    return (
      <ErrorState
        title="Permission Required"
        description="Your assigned role does not include users.view permission."
        backHref="/dashboard"
      />
    );
  }

  const context = await requireOrganizationContext("users.view");
  const [membersResult, roles] = await Promise.all([
    listOrganizationMembers(context, { limit: 100 }),
    hasPermission(context.permissions, "roles.view")
      ? listOrganizationRoles(context)
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users & Memberships"
        description="Manage organization members, assign roles, suspend access, or remove memberships."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Users & Memberships" },
        ]}
      />
      <MembersManagementView
        initialMembers={membersResult.items}
        roles={roles}
        currentUserId={context.userId}
        canManage={hasPermission(context.permissions, "users.manage")}
        canInvite={hasPermission(context.permissions, "invitations.manage")}
      />
    </div>
  );
}
