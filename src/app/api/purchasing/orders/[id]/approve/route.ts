import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { approvePurchaseOrder } from "@/modules/purchasing/services/purchasing.service";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.manage");
    const { id } = await params;
    const updated = await approvePurchaseOrder(context, objectIdSchema.parse(id));
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
