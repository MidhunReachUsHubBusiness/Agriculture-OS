import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { FarmForm } from "@/modules/farms/components/farm-form";
import { resolveFarmPageContext } from "@/modules/farms/services/farm-page-guard";
import { listOrganizationMembers } from "@/modules/organizations/services/membership.service";

export const dynamic = "force-dynamic";

export default async function CreateFarmPage() {
  const access = await resolveFarmPageContext("farms.create");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/farms"
      />
    );
  }

  const membersResult = hasPermission(access.context.permissions, "users.view")
    ? await listOrganizationMembers(access.context, { limit: 100 })
    : { items: [] };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Register New Farm"
        description="Add a farm property with area capacity, address, GPS coordinates, manager, and ownership terms."
        breadcrumbs={[
          { label: "Farm Dashboard", href: "/farms" },
          { label: "Farms", href: "/farms/list" },
          { label: "Register Farm" },
        ]}
      />
      <FarmForm mode="create" managers={membersResult.items} />
    </div>
  );
}
