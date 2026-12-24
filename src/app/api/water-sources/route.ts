import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  waterSourceListQuerySchema,
  waterSourcePayloadSchema,
} from "@/modules/farms/schemas/farm.schema";
import {
  createWaterSource,
  listWaterSources,
} from "@/modules/farms/services/water-source.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.view");
    const query = waterSourceListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listWaterSources(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.create");
    const body = await request.json();
    const parsed = waterSourcePayloadSchema.parse(body);
    const created = await createWaterSource(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
