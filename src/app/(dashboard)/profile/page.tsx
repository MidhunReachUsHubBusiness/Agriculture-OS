import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getOptionalServerSession } from "@/lib/auth/server-session";
import { ProfileSettingsView } from "@/modules/auth/components/profile-settings-view";
import { getUserProfile } from "@/modules/auth/services/auth.service";
import { listUserOrganizations } from "@/modules/organizations/services/organization.service";

export const dynamic = "force-dynamic";

export default async function UserProfilePage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");

  const [profile, memberships] = await Promise.all([
    getUserProfile(sessionUser.id),
    listUserOrganizations(sessionUser.id, sessionUser.activeOrganizationId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Profile & Security"
        description="Manage your personal identity, password, and view your organization memberships."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Profile" },
        ]}
      />
      <ProfileSettingsView profile={profile} memberships={memberships} />
    </div>
  );
}
