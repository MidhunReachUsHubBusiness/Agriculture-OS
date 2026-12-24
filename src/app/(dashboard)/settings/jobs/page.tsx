import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import {
  getOptionalServerSession,
  requireOrganizationContext,
} from "@/lib/auth/server-session";
import { BackgroundJobsView } from "@/modules/notifications/components/background-jobs-view";
import { listBackgroundJobs } from "@/modules/notifications/services/job-worker.service";

export const dynamic = "force-dynamic";

export default async function ScheduledJobsPage() {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) redirect("/login");
  if (!sessionUser.activeOrganizationId) redirect("/organizations/select");

  if (!hasPermission(sessionUser.permissions, "organization.manage")) {
    return (
      <ErrorState
        title="Permission Required"
        description="Your assigned role does not include organization.manage permission."
        backHref="/dashboard"
      />
    );
  }

  const context = await requireOrganizationContext("organization.manage");
  const jobs = await listBackgroundJobs(context.organizationId, 50);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Scheduled Jobs & Alerts Worker"
        description="Monitor the persistent MongoDB-backed job queue for stock alerts, expiry checks, reminders, and periodic reports."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Organization Settings", href: "/settings/organization" },
          { label: "Scheduled Jobs" },
        ]}
      />
      <BackgroundJobsView initialJobs={jobs} />
    </div>
  );
}
