import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { inventoryBatchListQuerySchema } from "@/modules/inventory/schemas/inventory.schema";
import { listInventoryBatches } from "@/modules/inventory/services/inventory.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("inventory.view");
    const query = inventoryBatchListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listInventoryBatches(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}
