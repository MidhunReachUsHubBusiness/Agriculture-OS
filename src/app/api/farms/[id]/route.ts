import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { farmPayloadSchema } from "@/modules/farms/schemas/farm.schema";
import {
  deleteFarm,
  getFarmById,
  updateFarm,
} from "@/modules/farms/services/farm.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.view");
    const { id } = await params;
    const farmId = objectIdSchema.parse(id);
    const farm = await getFarmById(context, farmId);
    return apiOk(farm);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.update");
    const { id } = await params;
    const farmId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = farmPayloadSchema.parse(body);
    const updated = await updateFarm(context, farmId, parsed);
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
    const farmId = objectIdSchema.parse(id);
    await deleteFarm(context, farmId);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
