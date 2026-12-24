import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { qualityInspectionPayloadSchema } from "@/modules/harvest/schemas/harvest.schema";
import {
  createQualityInspection,
  listQualityInspections,
} from "@/modules/harvest/services/harvest.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.view");
    const batchId = request.nextUrl.searchParams.get("harvestBatchId") ?? undefined;
    const items = await listQualityInspections(context, batchId);
    return apiOk(items);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.manage");
    const body = await request.json();
    const parsed = qualityInspectionPayloadSchema.parse(body);
    const created = await createQualityInspection(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
