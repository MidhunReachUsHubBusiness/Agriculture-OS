import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { getPurchaseOrderById } from "@/modules/purchasing/services/purchasing.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.view");
    const { id } = await params;
    const po = await getPurchaseOrderById(context, objectIdSchema.parse(id));
    return apiOk(po);
  } catch (error) {
    return handleApiError(error);
  }
}
