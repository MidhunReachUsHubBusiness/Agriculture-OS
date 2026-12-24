import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { attendanceUpdatePayloadSchema } from "@/modules/workforce/schemas/workforce.schema";
import { updateAttendanceRecord } from "@/modules/workforce/services/workforce.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("employees.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = attendanceUpdatePayloadSchema.parse(body);
    const updated = await updateAttendanceRecord(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
