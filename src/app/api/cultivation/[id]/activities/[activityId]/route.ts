import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { deleteCultivationActivity } from "@/modules/cultivation/services/cultivation.service";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; activityId: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.manage");
    const { id, activityId } = await params;
    await deleteCultivationActivity(
      context,
      objectIdSchema.parse(id),
      objectIdSchema.parse(activityId)
    );
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
