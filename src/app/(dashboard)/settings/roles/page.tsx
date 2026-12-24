import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { RolesManagementView } from "@/modules/organizations/components/roles-management-view";
import { listOrganizationRoles } from "@/modules/organizations/services/role.service";

export const dynamic = "force-dynamic";

export default async function RolesManagementPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  if (!hasPermission(sessionUser.permissions, "roles.view")) {
    return (
      <ErrorState
        title="Permission Required"
        description="Your assigned role does not include roles.view permission."
        backHref="/dashboard"
      />
    );
  }

  const context = await requireOrganizationContext("roles.view");
  const roles = await listOrganizationRoles(context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Configure built-in agricultural roles and create custom permission sets."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Roles & Permissions" },
        ]}
      />
      <RolesManagementView
        initialRoles={roles}
        canManage={hasPermission(context.permissions, "roles.manage")}
      />
    </div>
  );
}
