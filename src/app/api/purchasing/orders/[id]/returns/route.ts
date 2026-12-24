import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { purchaseReturnPayloadSchema } from "@/modules/purchasing/schemas/purchasing.schema";
import { recordPurchaseReturn } from "@/modules/purchasing/services/purchasing.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = purchaseReturnPayloadSchema.parse(body);
    const updated = await recordPurchaseReturn(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiCreated(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
