import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { supplierInvoicePayloadSchema } from "@/modules/purchasing/schemas/purchasing.schema";
import { recordSupplierInvoice } from "@/modules/purchasing/services/purchasing.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = supplierInvoicePayloadSchema.parse(body);
    const updated = await recordSupplierInvoice(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiCreated(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
