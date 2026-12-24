import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  harvestRecordListQuerySchema,
  harvestRecordPayloadSchema,
} from "@/modules/harvest/schemas/harvest.schema";
import {
  createHarvestRecord,
  listHarvestRecords,
} from "@/modules/harvest/services/harvest.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.view");
    const query = harvestRecordListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listHarvestRecords(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.manage");
    const body = await request.json();
    const parsed = harvestRecordPayloadSchema.parse(body);
    const created = await createHarvestRecord(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
