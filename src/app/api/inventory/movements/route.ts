import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  inventoryTransactionListQuerySchema,
  stockMovementPayloadSchema,
} from "@/modules/inventory/schemas/inventory.schema";
import { listInventoryTransactions } from "@/modules/inventory/services/inventory.service";
import { recordStockMovement } from "@/modules/inventory/services/stock-ledger.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("inventory.view");
    const query = inventoryTransactionListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listInventoryTransactions(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("inventory.manage");
    const body = await request.json();
    const parsed = stockMovementPayloadSchema.parse(body);
    const result = await recordStockMovement(context, parsed);
    return apiCreated(result);
  } catch (error) {
    return handleApiError(error);
  }
}
