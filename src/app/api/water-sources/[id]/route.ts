import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { waterSourcePayloadSchema } from "@/modules/farms/schemas/farm.schema";
import {
  deleteWaterSource,
  updateWaterSource,
} from "@/modules/farms/services/water-source.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.update");
    const { id } = await params;
    const waterSourceId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = waterSourcePayloadSchema.parse(body);
    const updated = await updateWaterSource(context, waterSourceId, parsed);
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
    const context = await requireOrganizationContext("farms.delete");
    const { id } = await params;
    const waterSourceId = objectIdSchema.parse(id);
    await deleteWaterSource(context, waterSourceId);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
