import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { taskStatusUpdateSchema } from "@/modules/tasks/schemas/task.schema";
import { updateTaskStatus } from "@/modules/tasks/services/task.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.update");
    const { id } = await params;
    const body = await request.json();
    const parsed = taskStatusUpdateSchema.parse(body);
    const updated = await updateTaskStatus(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
