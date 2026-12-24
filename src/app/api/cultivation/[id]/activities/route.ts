import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import {
  cultivationActivityListQuerySchema,
  cultivationActivityPayloadSchema,
} from "@/modules/cultivation/schemas/cultivation.schema";
import {
  createCultivationActivity,
  listCultivationActivities,
} from "@/modules/cultivation/services/cultivation.service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.view");
    const { id } = await params;
    const query = cultivationActivityListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listCultivationActivities(context, {
      ...query,
      cultivationCycleId: objectIdSchema.parse(id),
    });
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = cultivationActivityPayloadSchema.parse(body);
    const created = await createCultivationActivity(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
