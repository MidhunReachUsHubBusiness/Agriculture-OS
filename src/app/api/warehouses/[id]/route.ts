import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { warehousePayloadSchema } from "@/modules/inventory/schemas/inventory.schema";
import {
  deleteWarehouse,
  getWarehouseById,
  updateWarehouse,
} from "@/modules/warehouses/services/warehouse.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("warehouses.view");
    const { id } = await params;
    const wh = await getWarehouseById(context, objectIdSchema.parse(id));
    return apiOk(wh);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("warehouses.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = warehousePayloadSchema.parse(body);
    const updated = await updateWarehouse(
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
    const context = await requireOrganizationContext("warehouses.manage");
    const { id } = await params;
    await deleteWarehouse(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
