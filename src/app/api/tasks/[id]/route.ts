import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { updateTaskPayloadSchema } from "@/modules/tasks/schemas/task.schema";
import {
  deleteTask,
  getTaskById,
  updateTaskDetails,
} from "@/modules/tasks/services/task.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.view");
    const { id } = await params;
    const task = await getTaskById(context, objectIdSchema.parse(id));
    return apiOk(task);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext();
    const { id } = await params;
    const body = await request.json();
    const parsed = updateTaskPayloadSchema.parse(body);
    const updated = await updateTaskDetails(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.delete");
    const { id } = await params;
    await deleteTask(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
