import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { accountTransferPayloadSchema } from "@/modules/finance/schemas/finance.schema";
import { transferBetweenAccounts } from "@/modules/finance/services/finance.service";

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("finance.manage");
    const parsed = accountTransferPayloadSchema.parse(await request.json());
    return apiOk(await transferBetweenAccounts(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
