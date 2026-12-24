import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { reactivateMembership } from "@/modules/organizations/services/membership.service";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("users.manage");
    const { id } = await params;
    const membershipId = objectIdSchema.parse(id);

    await reactivateMembership(context, membershipId);
    return apiOk({ status: "active" });
  } catch (error) {
    return handleApiError(error);
  }
}
