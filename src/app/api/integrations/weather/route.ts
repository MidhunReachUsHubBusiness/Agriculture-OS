import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { fetchOrgWeatherSnapshot } from "@/modules/integrations/services/integration.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.view");
    const location = request.nextUrl.searchParams.get("location") ?? undefined;
    return apiOk(await fetchOrgWeatherSnapshot(context, location));
  } catch (error) {
    return handleApiError(error);
  }
}
