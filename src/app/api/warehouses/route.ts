import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  warehouseListQuerySchema,
  warehousePayloadSchema,
} from "@/modules/inventory/schemas/inventory.schema";
import {
  createWarehouse,
  listWarehouses,
} from "@/modules/warehouses/services/warehouse.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("warehouses.view");
    const query = warehouseListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listWarehouses(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("warehouses.manage");
    const body = await request.json();
    const parsed = warehousePayloadSchema.parse(body);
    const created = await createWarehouse(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
