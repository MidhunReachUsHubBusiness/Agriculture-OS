import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { cropPayloadSchema } from "@/modules/crops/schemas/crop.schema";
import {
  deleteCrop,
  getCropById,
  updateCrop,
} from "@/modules/crops/services/crop.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("crops.view");
    const { id } = await params;
    const crop = await getCropById(context, objectIdSchema.parse(id));
    return apiOk(crop);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("crops.update");
    const { id } = await params;
    const body = await request.json();
    const parsed = cropPayloadSchema.parse(body);
    const updated = await updateCrop(context, objectIdSchema.parse(id), parsed);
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
    await deleteCrop(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
