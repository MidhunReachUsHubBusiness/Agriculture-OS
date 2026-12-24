import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { lifecycleTemplatePayloadSchema } from "@/modules/crops/schemas/crop.schema";
import {
  deleteLifecycleTemplate,
  updateLifecycleTemplate,
} from "@/modules/crops/services/crop.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("crops.update");
    const { id } = await params;
    const body = await request.json();
    const parsed = lifecycleTemplatePayloadSchema.parse(body);
    const updated = await updateLifecycleTemplate(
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
    const context = await requireOrganizationContext("crops.delete");
    const { id } = await params;
    await deleteLifecycleTemplate(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
