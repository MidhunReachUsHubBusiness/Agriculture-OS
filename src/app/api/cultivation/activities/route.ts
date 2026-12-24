import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { cultivationActivityListQuerySchema } from "@/modules/cultivation/schemas/cultivation.schema";
import { listCultivationActivities } from "@/modules/cultivation/services/cultivation.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("cultivation.view");
    const query = cultivationActivityListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listCultivationActivities(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}
