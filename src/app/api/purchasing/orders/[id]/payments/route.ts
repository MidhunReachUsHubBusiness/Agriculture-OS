import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { supplierPaymentPayloadSchema } from "@/modules/purchasing/schemas/purchasing.schema";
import { recordSupplierPayment } from "@/modules/purchasing/services/purchasing.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = supplierPaymentPayloadSchema.parse(body);
    const updated = await recordSupplierPayment(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiCreated(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
