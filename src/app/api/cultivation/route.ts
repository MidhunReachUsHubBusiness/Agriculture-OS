import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  cultivationCyclePayloadSchema,
  cultivationListQuerySchema,
} from "@/modules/cultivation/schemas/cultivation.schema";
import {
  createCultivationCycle,
  listCultivationCycles,
} from "@/modules/cultivation/services/cultivation.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("cultivation.view");
    const query = cultivationListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listCultivationCycles(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("cultivation.manage");
    const body = await request.json();
    const parsed = cultivationCyclePayloadSchema.parse(body);
    const created = await createCultivationCycle(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
