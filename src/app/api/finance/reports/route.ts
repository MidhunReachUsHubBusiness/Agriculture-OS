import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getFinanceReportsSummary } from "@/modules/finance/services/finance.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("finance.view");
    return apiOk(await getFinanceReportsSummary(context));
  } catch (error) {
    return handleApiError(error);
  }
}
