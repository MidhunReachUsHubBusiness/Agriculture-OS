import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { paginationQuerySchema } from "@/lib/validations/common";
import { listOrganizationAuditLogs } from "@/modules/auth/services/audit.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("audit.view");
    const query = paginationQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listOrganizationAuditLogs(context.organizationId, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}
