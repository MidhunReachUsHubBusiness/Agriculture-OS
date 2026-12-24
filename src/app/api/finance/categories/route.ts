import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { expenseCategoryPayloadSchema } from "@/modules/finance/schemas/finance.schema";
import {
  createExpenseCategory,
  listExpenseCategories,
} from "@/modules/finance/services/finance.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("finance.view");
    return apiOk(await listExpenseCategories(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("finance.manage");
    const parsed = expenseCategoryPayloadSchema.parse(await request.json());
    return apiCreated(await createExpenseCategory(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
