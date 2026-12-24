import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { financialTransactionPayloadSchema } from "@/modules/finance/schemas/finance.schema";
import {
  createFinancialTransaction,
  listFinancialTransactions,
} from "@/modules/finance/services/finance.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("finance.view");
    const farmId = request.nextUrl.searchParams.get("farmId") ?? undefined;
    const cultivationCycleId =
      request.nextUrl.searchParams.get("cultivationCycleId") ?? undefined;
    const transactionType =
      request.nextUrl.searchParams.get("transactionType") ?? undefined;
    return apiOk(
      await listFinancialTransactions(context, {
        farmId,
        cultivationCycleId,
        transactionType,
      })
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("finance.manage");
    const parsed = financialTransactionPayloadSchema.parse(await request.json());
    return apiCreated(await createFinancialTransaction(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
