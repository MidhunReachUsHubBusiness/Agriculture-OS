import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { salesOrderPayloadSchema } from "@/modules/sales/schemas/sales.schema";
import {
  createSalesOrder,
  listSalesOrders,
} from "@/modules/sales/services/sales.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("sales.view");
    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    return apiOk(await listSalesOrders(context, status));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const parsed = salesOrderPayloadSchema.parse(await request.json());
    return apiCreated(await createSalesOrder(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
