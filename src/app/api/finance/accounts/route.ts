import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { financeAccountPayloadSchema } from "@/modules/finance/schemas/finance.schema";
import {
  createFinanceAccount,
  listFinanceAccounts,
} from "@/modules/finance/services/finance.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("finance.view");
    return apiOk(await listFinanceAccounts(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("finance.manage");
    const parsed = financeAccountPayloadSchema.parse(await request.json());
    return apiCreated(await createFinanceAccount(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
