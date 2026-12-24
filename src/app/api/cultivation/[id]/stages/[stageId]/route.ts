import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { cultivationStageUpdateSchema } from "@/modules/cultivation/schemas/cultivation.schema";
import {
  deleteCultivationStage,
  updateCultivationStage,
} from "@/modules/cultivation/services/cultivation.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; stageId: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.manage");
    const { id, stageId } = await params;
    const body = await request.json();
    const parsed = cultivationStageUpdateSchema.parse(body);
    const updated = await updateCultivationStage(
      context,
      objectIdSchema.parse(id),
      objectIdSchema.parse(stageId),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; stageId: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.manage");
    const { id, stageId } = await params;
    await deleteCultivationStage(
      context,
      objectIdSchema.parse(id),
      objectIdSchema.parse(stageId)
    );
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
