import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { quotationPayloadSchema } from "@/modules/sales/schemas/sales.schema";
import {
  createQuotation,
  listQuotations,
} from "@/modules/sales/services/sales.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("sales.view");
    return apiOk(await listQuotations(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const parsed = quotationPayloadSchema.parse(await request.json());
    return apiCreated(await createQuotation(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
