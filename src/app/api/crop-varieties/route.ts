import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  cropVarietyListQuerySchema,
  cropVarietyPayloadSchema,
} from "@/modules/crops/schemas/crop.schema";
import {
  createCropVariety,
  listCropVarieties,
} from "@/modules/crops/services/crop.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("crops.view");
    const query = cropVarietyListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listCropVarieties(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("crops.create");
    const body = await request.json();
    const parsed = cropVarietyPayloadSchema.parse(body);
    const created = await createCropVariety(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
