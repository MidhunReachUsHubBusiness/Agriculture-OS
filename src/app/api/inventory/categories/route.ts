import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { inventoryCategoryPayloadSchema } from "@/modules/inventory/schemas/inventory.schema";
import {
  createInventoryCategory,
  listInventoryCategories,
} from "@/modules/inventory/services/inventory.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("inventory.view");
    const categories = await listInventoryCategories(context);
    return apiOk(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("inventory.manage");
    const body = await request.json();
    const parsed = inventoryCategoryPayloadSchema.parse(body);
    const created = await createInventoryCategory(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
