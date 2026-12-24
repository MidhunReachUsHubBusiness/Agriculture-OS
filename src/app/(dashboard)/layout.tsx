import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getOptionalServerSession } from "@/lib/auth/server-session";
import { listUserOrganizations } from "@/modules/organizations/services/organization.service";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) {
    redirect("/login");
  }

  const organizations = await listUserOrganizations(
    sessionUser.id,
    sessionUser.activeOrganizationId
  );

  return (
    <DashboardShell sessionUser={sessionUser} organizations={organizations}>
      {children}
    </DashboardShell>
  );
}
