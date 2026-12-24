import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { updateDeliveryStatusSchema } from "@/modules/sales/schemas/sales.schema";
import { updateDeliveryStatus } from "@/modules/sales/services/sales.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const { id } = await params;
    const parsed = updateDeliveryStatusSchema.parse(await request.json());
    return apiOk(
      await updateDeliveryStatus(context, objectIdSchema.parse(id), parsed)
    );
  } catch (error) {
    return handleApiError(error);
  }
}
