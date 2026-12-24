import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { priceListPayloadSchema } from "@/modules/sales/schemas/sales.schema";
import {
  createPriceList,
  listPriceLists,
} from "@/modules/sales/services/sales.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("sales.view");
    return apiOk(await listPriceLists(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const parsed = priceListPayloadSchema.parse(await request.json());
    return apiCreated(await createPriceList(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
