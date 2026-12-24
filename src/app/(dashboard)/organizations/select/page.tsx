import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getOptionalServerSession } from "@/lib/auth/server-session";
import { OrganizationSelector } from "@/modules/organizations/components/organization-selector";
import { listUserOrganizations } from "@/modules/organizations/services/organization.service";

export const dynamic = "force-dynamic";

export default async function SelectOrganizationPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) {
    redirect("/login");
  }

  const organizations = await listUserOrganizations(
    sessionUser.id,
    sessionUser.activeOrganizationId
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Select & Switch Organization"
        description="Choose an active organization workspace or create a new agricultural organization."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Organizations" },
        ]}
      />
      <OrganizationSelector organizations={organizations} />
    </div>
  );
}
