import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { deleteSoilRecord } from "@/modules/farms/services/soil-record.service";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.delete");
    const { id } = await params;
    const recordId = objectIdSchema.parse(id);
    await deleteSoilRecord(context, recordId);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
