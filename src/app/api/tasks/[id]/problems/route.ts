import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { taskProblemReportSchema } from "@/modules/tasks/schemas/task.schema";
import { reportTaskProblem } from "@/modules/tasks/services/task.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.update");
    const { id } = await params;
    const body = await request.json();
    const parsed = taskProblemReportSchema.parse(body);
    const updated = await reportTaskProblem(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiCreated(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
