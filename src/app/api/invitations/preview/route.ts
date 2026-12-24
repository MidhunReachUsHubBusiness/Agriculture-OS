import { NextRequest } from "next/server";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { ValidationError } from "@/lib/utils/errors";
import { getInvitationPreviewByToken } from "@/modules/organizations/services/invitation.service";

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token");
    if (!token || token.trim().length < 16) {
      throw new ValidationError("A valid invitation token is required");
    }
    const preview = await getInvitationPreviewByToken(token);
    return apiOk(preview);
  } catch (error) {
    return handleApiError(error);
  }
}
