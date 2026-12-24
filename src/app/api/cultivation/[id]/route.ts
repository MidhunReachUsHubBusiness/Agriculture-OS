import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { cultivationCyclePayloadSchema } from "@/modules/cultivation/schemas/cultivation.schema";
import {
  deleteCultivationCycle,
  getCultivationCycleById,
  updateCultivationCycle,
} from "@/modules/cultivation/services/cultivation.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.view");
    const { id } = await params;
    const cycle = await getCultivationCycleById(context, objectIdSchema.parse(id));
    return apiOk(cycle);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = cultivationCyclePayloadSchema.parse(body);
    const updated = await updateCultivationCycle(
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
    const context = await requireOrganizationContext("cultivation.manage");
    const { id } = await params;
    await deleteCultivationCycle(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
