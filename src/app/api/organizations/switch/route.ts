import { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { switchOrganizationSchema } from "@/modules/organizations/schemas/organization.schema";
import { switchActiveOrganization } from "@/modules/organizations/services/organization.service";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = switchOrganizationSchema.parse(body);
    const activeSummary = await switchActiveOrganization(
      user.id,
      parsed.organizationId
    );
    return apiOk(activeSummary);
  } catch (error) {
    return handleApiError(error);
  }
}
