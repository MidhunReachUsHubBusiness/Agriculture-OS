import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { taskHistoryQuerySchema } from "@/modules/tasks/schemas/task.schema";
import { listTaskHistory } from "@/modules/tasks/services/task.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("tasks.view");
    const query = taskHistoryQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listTaskHistory(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}
