import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { lifecycleTemplatePayloadSchema } from "@/modules/crops/schemas/crop.schema";
import {
  createLifecycleTemplate,
  listLifecycleTemplates,
} from "@/modules/crops/services/crop.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("crops.view");
    const rawCropId = request.nextUrl.searchParams.get("cropId");
    const cropId = rawCropId ? objectIdSchema.parse(rawCropId) : undefined;
    const templates = await listLifecycleTemplates(context, cropId);
    return apiOk(templates);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("crops.create");
    const body = await request.json();
    const parsed = lifecycleTemplatePayloadSchema.parse(body);
    const created = await createLifecycleTemplate(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
