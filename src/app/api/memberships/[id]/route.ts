import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { updateMembershipRoleSchema } from "@/modules/organizations/schemas/organization.schema";
import {
  removeMembership,
  updateMembershipRole,
} from "@/modules/organizations/services/membership.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("users.manage");
    const { id } = await params;
    const membershipId = objectIdSchema.parse(id);
    const body = await request.json();
    const parsed = updateMembershipRoleSchema.parse(body);

    const updated = await updateMembershipRole(
      context,
      membershipId,
      parsed.roleId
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
    const context = await requireOrganizationContext("users.manage");
    const { id } = await params;
    const membershipId = objectIdSchema.parse(id);

    await removeMembership(context, membershipId);
    return apiOk({ removed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
