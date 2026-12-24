import { NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { createInvitationSchema } from "@/modules/organizations/schemas/organization.schema";
import {
  createOrganizationInvitation,
  listOrganizationInvitations,
} from "@/modules/organizations/services/invitation.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("invitations.view");
    const invitations = await listOrganizationInvitations(context);
    return apiOk(invitations);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("invitations.manage");
    const body = await request.json();
    const parsed = createInvitationSchema.parse(body);
    const origin =
      request.headers.get("origin") ??
      getEnv().NEXT_PUBLIC_APP_URL ??
      "http://localhost:3000";

    const invitation = await createOrganizationInvitation(context, parsed, origin);
    return apiCreated(invitation);
  } catch (error) {
    return handleApiError(error);
  }
}
