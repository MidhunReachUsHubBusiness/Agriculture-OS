import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { plotPayloadSchema } from "@/modules/farms/schemas/farm.schema";
import {
  deletePlot,
  getPlotById,
  updatePlot,
} from "@/modules/farms/services/plot.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.view");
    const { id } = await params;
    const plotId = objectIdSchema.parse(id);
    const plot = await getPlotById(context, plotId);
    return apiOk(plot);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.update");
    const { id } = await params;
    const plotId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = plotPayloadSchema.parse(body);
    const updated = await updatePlot(context, plotId, parsed);
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("farms.delete");
    const { id } = await params;
    const plotId = objectIdSchema.parse(id);
    await deletePlot(context, plotId);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
