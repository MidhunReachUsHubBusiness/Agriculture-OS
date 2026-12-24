import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { updateBatchPackagingDispatchSchema } from "@/modules/harvest/schemas/harvest.schema";
import { updateBatchPackagingOrDispatch } from "@/modules/harvest/services/harvest.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("harvest.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = updateBatchPackagingDispatchSchema.parse(body);
    const updated = await updateBatchPackagingOrDispatch(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
