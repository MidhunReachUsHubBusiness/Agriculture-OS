import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { inventoryItemPayloadSchema } from "@/modules/inventory/schemas/inventory.schema";
import {
  deleteInventoryItem,
  getInventoryItemById,
  updateInventoryItem,
} from "@/modules/inventory/services/inventory.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("inventory.view");
    const { id } = await params;
    const item = await getInventoryItemById(context, objectIdSchema.parse(id));
    return apiOk(item);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("inventory.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = inventoryItemPayloadSchema.parse(body);
    const updated = await updateInventoryItem(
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
    const context = await requireOrganizationContext("inventory.manage");
    const { id } = await params;
    await deleteInventoryItem(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
