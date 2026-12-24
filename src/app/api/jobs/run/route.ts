import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { getEnv } from "@/lib/env";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { runDueBackgroundJobs } from "@/modules/notifications/services/job-worker.service";

/**
 * Triggers execution of due queued background jobs.
 * Supports either:
 * 1. External scheduler via `Authorization: Bearer <CRON_SECRET>`
 * 2. Authenticated org admin (`organization.manage`) running jobs for their tenant
 */
export async function POST(request: NextRequest) {
  try {
    const cronSecret = getEnv().CRON_SECRET;
    const authHeader = request.headers.get("authorization");

    if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
      const result = await runDueBackgroundJobs({
        workerId: "cron-http-worker",
        maxJobs: 50,
      });
      return apiOk(result);
    }

    const context = await requireOrganizationContext("organization.manage");
    const result = await runDueBackgroundJobs({
      organizationId: context.organizationId,
      workerId: `admin-${context.userId}`,
      maxJobs: 20,
    });
    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
