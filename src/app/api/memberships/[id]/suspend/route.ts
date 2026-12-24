import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { suspendMembershipSchema } from "@/modules/organizations/schemas/organization.schema";
import { suspendMembership } from "@/modules/organizations/services/membership.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("users.manage");
    const { id } = await params;
    const membershipId = objectIdSchema.parse(id);
    const rawBody = await request.text();
    const parsed = suspendMembershipSchema.parse(
      rawBody ? JSON.parse(rawBody) : {}
    );

    await suspendMembership(context, membershipId, parsed.reason);
    return apiOk({ status: "suspended" });
  } catch (error) {
    return handleApiError(error);
  }
}
