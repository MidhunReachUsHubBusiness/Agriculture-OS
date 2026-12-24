import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { maintenanceCompletePayloadSchema } from "@/modules/machinery/schemas/machinery.schema";
import { completeMaintenanceRecord } from "@/modules/machinery/services/machinery.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("machinery.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = maintenanceCompletePayloadSchema.parse(body);
    const updated = await completeMaintenanceRecord(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
