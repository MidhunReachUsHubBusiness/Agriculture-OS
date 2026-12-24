import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { harvestBatchListQuerySchema } from "@/modules/harvest/schemas/harvest.schema";
import { listHarvestBatches } from "@/modules/harvest/services/harvest.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.view");
    const query = harvestBatchListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listHarvestBatches(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}
