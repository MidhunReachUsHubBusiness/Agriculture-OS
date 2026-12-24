import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { taskHistoryQuerySchema } from "@/modules/tasks/schemas/task.schema";
import { listTaskHistory } from "@/modules/tasks/services/task.service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.view");
    const { id } = await params;
    const query = taskHistoryQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listTaskHistory(context, {
      ...query,
      taskId: objectIdSchema.parse(id),
    });
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}
