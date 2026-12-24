import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { taskAssignSchema } from "@/modules/tasks/schemas/task.schema";
import { assignTask } from "@/modules/tasks/services/task.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.assign");
    const { id } = await params;
    const body = await request.json();
    const parsed = taskAssignSchema.parse(body);
    const updated = await assignTask(context, objectIdSchema.parse(id), parsed);
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
