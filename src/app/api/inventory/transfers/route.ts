import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, handleApiError } from "@/lib/utils/api-response";
import { stockTransferPayloadSchema } from "@/modules/inventory/schemas/inventory.schema";
import { transferInventoryStock } from "@/modules/inventory/services/stock-ledger.service";

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("inventory.manage");
    const body = await request.json();
    const parsed = stockTransferPayloadSchema.parse(body);
    const result = await transferInventoryStock(context, parsed);
    return apiCreated(result);
  } catch (error) {
    return handleApiError(error);
  }
}
