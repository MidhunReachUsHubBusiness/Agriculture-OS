import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { revokeOrganizationInvitation } from "@/modules/organizations/services/invitation.service";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("invitations.manage");
    const { id } = await params;
    const invitationId = objectIdSchema.parse(id);

    await revokeOrganizationInvitation(context, invitationId);
    return apiOk({ revoked: true });
  } catch (error) {
    return handleApiError(error);
  }
}
