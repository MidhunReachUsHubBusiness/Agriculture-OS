import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  purchaseOrderListQuerySchema,
  purchaseOrderPayloadSchema,
} from "@/modules/purchasing/schemas/purchasing.schema";
import {
  createPurchaseOrder,
  listPurchaseOrders,
} from "@/modules/purchasing/services/purchasing.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("purchasing.view");
    const query = purchaseOrderListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listPurchaseOrders(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("purchasing.manage");
    const body = await request.json();
    const parsed = purchaseOrderPayloadSchema.parse(body);
    const created = await createPurchaseOrder(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
