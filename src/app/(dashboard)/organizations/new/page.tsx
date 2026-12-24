import { PageHeader } from "@/components/layout/page-header";
import { CreateOrganizationForm } from "@/modules/organizations/components/create-organization-form";

export const dynamic = "force-dynamic";

export default function CreateOrganizationPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Organization"
        description="Provision a new multi-tenant agricultural workspace with default roles, preferences, and ownership."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Organizations", href: "/organizations/select" },
          { label: "New" },
        ]}
      />
      <CreateOrganizationForm />
    </div>
  );
}
