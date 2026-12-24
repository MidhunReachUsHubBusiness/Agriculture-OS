import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { equipmentPayloadSchema } from "@/modules/machinery/schemas/machinery.schema";
import {
  deleteEquipment,
  getEquipmentById,
  updateEquipment,
} from "@/modules/machinery/services/machinery.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("machinery.view");
    const { id } = await params;
    const eq = await getEquipmentById(context, objectIdSchema.parse(id));
    return apiOk(eq);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("machinery.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = equipmentPayloadSchema.parse(body);
    const updated = await updateEquipment(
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
    const context = await requireOrganizationContext("machinery.manage");
    const { id } = await params;
    await deleteEquipment(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
