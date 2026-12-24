import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { cultivationStageCreateSchema } from "@/modules/cultivation/schemas/cultivation.schema";
import {
  createCultivationStage,
  listCultivationStages,
} from "@/modules/cultivation/services/cultivation.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("cultivation.view");
    const { id } = await params;
    const stages = await listCultivationStages(context, objectIdSchema.parse(id));
    return apiOk(stages);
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
    const parsed = cultivationStageCreateSchema.parse(body);
    const created = await createCultivationStage(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
