import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  plotListQuerySchema,
  plotPayloadSchema,
} from "@/modules/farms/schemas/farm.schema";
import {
  createPlot,
  listPlotDirectory,
} from "@/modules/farms/services/plot.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.view");
    const query = plotListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listPlotDirectory(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.create");
    const body = await request.json();
    const parsed = plotPayloadSchema.parse(body);
    const created = await createPlot(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
