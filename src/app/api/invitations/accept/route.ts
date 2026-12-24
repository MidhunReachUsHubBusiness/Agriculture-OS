import { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { acceptInvitationSchema } from "@/modules/organizations/schemas/organization.schema";
import { acceptOrganizationInvitation } from "@/modules/organizations/services/invitation.service";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = acceptInvitationSchema.parse(body);

    const accepted = await acceptOrganizationInvitation(user.id, parsed.token);
    return apiOk(accepted);
  } catch (error) {
    return handleApiError(error);
  }
}
