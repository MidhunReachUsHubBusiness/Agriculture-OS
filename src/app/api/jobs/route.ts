import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { enqueueJobPayloadSchema } from "@/modules/notifications/schemas/notifications.schema";
import {
  enqueueBackgroundJob,
  listBackgroundJobs,
} from "@/modules/notifications/services/job-worker.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("organization.manage");
    return apiOk(await listBackgroundJobs(context.organizationId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("organization.manage");
    const parsed = enqueueJobPayloadSchema.parse(await request.json());
    const job = await enqueueBackgroundJob({
      organizationId: context.organizationId,
      jobType: parsed.jobType,
      scheduledFor: parsed.scheduledFor,
      payload: parsed.payload,
      dedupeKey: parsed.dedupeKey,
      actorUserId: context.userId,
    });
    return apiCreated(job);
  } catch (error) {
    return handleApiError(error);
  }
}
