import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { removeTaskAttachment } from "@/modules/tasks/services/task.service";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; attachmentId: string }> }
) {
  try {
    const context = await requireOrganizationContext("tasks.update");
    const { id, attachmentId } = await params;
    const updated = await removeTaskAttachment(
      context,
      objectIdSchema.parse(id),
      objectIdSchema.parse(attachmentId)
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
