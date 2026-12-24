import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { approveSalesOrder } from "@/modules/sales/services/sales.service";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const { id } = await params;
    return apiOk(await approveSalesOrder(context, objectIdSchema.parse(id)));
  } catch (error) {
    return handleApiError(error);
  }
}
