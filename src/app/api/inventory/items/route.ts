import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  inventoryItemListQuerySchema,
  inventoryItemPayloadSchema,
} from "@/modules/inventory/schemas/inventory.schema";
import {
  createInventoryItem,
  listInventoryItems,
} from "@/modules/inventory/services/inventory.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("inventory.view");
    const query = inventoryItemListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listInventoryItems(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("inventory.manage");
    const body = await request.json();
    const parsed = inventoryItemPayloadSchema.parse(body);
    const created = await createInventoryItem(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
