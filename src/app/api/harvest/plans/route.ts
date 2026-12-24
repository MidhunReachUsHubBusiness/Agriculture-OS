import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  harvestPlanListQuerySchema,
  harvestPlanPayloadSchema,
} from "@/modules/harvest/schemas/harvest.schema";
import {
  createHarvestPlan,
  listHarvestPlans,
} from "@/modules/harvest/services/harvest.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.view");
    const query = harvestPlanListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listHarvestPlans(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.manage");
    const body = await request.json();
    const parsed = harvestPlanPayloadSchema.parse(body);
    const created = await createHarvestPlan(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
