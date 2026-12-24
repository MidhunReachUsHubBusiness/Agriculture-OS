import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { employeePayloadSchema } from "@/modules/workforce/schemas/workforce.schema";
import {
  deleteEmployee,
  getEmployeeById,
  updateEmployee,
} from "@/modules/workforce/services/workforce.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("employees.view");
    const { id } = await params;
    const emp = await getEmployeeById(context, objectIdSchema.parse(id));
    return apiOk(emp);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("employees.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = employeePayloadSchema.parse(body);
    const updated = await updateEmployee(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("employees.manage");
    const { id } = await params;
    await deleteEmployee(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
