import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { deleteLandDocument } from "@/modules/farms/services/land-document.service";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.delete");
    const { id } = await params;
    const documentId = objectIdSchema.parse(id);
    await deleteLandDocument(context, documentId);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
