import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { plotUtilizationEntrySchema } from "@/modules/farms/schemas/farm.schema";
import { addPlotUtilizationEntry } from "@/modules/farms/services/plot.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.update");
    const { id } = await params;
    const plotId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = plotUtilizationEntrySchema.parse(body);
    const updated = await addPlotUtilizationEntry(context, plotId, parsed);
    return apiCreated(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
