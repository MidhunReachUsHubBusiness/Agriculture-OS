import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  farmListQuerySchema,
  farmPayloadSchema,
} from "@/modules/farms/schemas/farm.schema";
import { createFarm, listFarms } from "@/modules/farms/services/farm.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.view");
    const query = farmListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listFarms(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.create");
    const body = await request.json();
    const parsed = farmPayloadSchema.parse(body);
    const created = await createFarm(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
