import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { createDeliveryPayloadSchema } from "@/modules/sales/schemas/sales.schema";
import {
  createDelivery,
  listDeliveries,
} from "@/modules/sales/services/sales.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("sales.view");
    return apiOk(await listDeliveries(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const parsed = createDeliveryPayloadSchema.parse(await request.json());
    return apiCreated(await createDelivery(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
