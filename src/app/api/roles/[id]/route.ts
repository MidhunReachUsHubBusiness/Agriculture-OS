import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { rolePayloadSchema } from "@/modules/organizations/schemas/organization.schema";
import {
  deleteOrganizationRole,
  updateOrganizationRole,
} from "@/modules/organizations/services/role.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("roles.manage");
    const { id } = await params;
    const roleId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = rolePayloadSchema.parse(body);

    const updated = await updateOrganizationRole(context, roleId, parsed);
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
    const context = await requireOrganizationContext("roles.manage");
    const { id } = await params;
    const roleId = objectIdSchema.parse(id);

    await deleteOrganizationRole(context, roleId);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
