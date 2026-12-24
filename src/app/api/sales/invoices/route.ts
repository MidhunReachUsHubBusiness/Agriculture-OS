import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { createInvoicePayloadSchema } from "@/modules/sales/schemas/sales.schema";
import {
  createInvoice,
  listInvoices,
} from "@/modules/sales/services/sales.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("sales.view");
    return apiOk(await listInvoices(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const parsed = createInvoicePayloadSchema.parse(await request.json());
    return apiCreated(await createInvoice(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
