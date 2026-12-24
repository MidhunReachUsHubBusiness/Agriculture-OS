import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { taskVerifySchema } from "@/modules/tasks/schemas/task.schema";
import { verifyTask } from "@/modules/tasks/services/task.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.verify");
    const { id } = await params;
    const body = await request.json();
    const parsed = taskVerifySchema.parse(body);
    const updated = await verifyTask(context, objectIdSchema.parse(id), parsed);
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
