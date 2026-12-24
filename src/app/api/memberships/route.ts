import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { paginationQuerySchema } from "@/lib/validations/common";
import { listOrganizationMembers } from "@/modules/organizations/services/membership.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("users.view");
    const query = paginationQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listOrganizationMembers(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}
