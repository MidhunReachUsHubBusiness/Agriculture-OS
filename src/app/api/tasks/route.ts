import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  createTaskPayloadSchema,
  taskListQuerySchema,
} from "@/modules/tasks/schemas/task.schema";
import {
  createTask,
  listTasks,
} from "@/modules/tasks/services/task.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("tasks.view");
    const query = taskListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listTasks(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("tasks.create");
    const body = await request.json();
    const parsed = createTaskPayloadSchema.parse(body);
    const created = await createTask(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
