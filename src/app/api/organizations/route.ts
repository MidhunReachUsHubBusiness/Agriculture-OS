import { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { createOrganizationSchema } from "@/modules/organizations/schemas/organization.schema";
import {
  createOrganization,
  listUserOrganizations,
} from "@/modules/organizations/services/organization.service";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const organizations = await listUserOrganizations(
      user.id,
      user.activeOrganizationId
    );
    return apiOk(organizations);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = createOrganizationSchema.parse(body);
    const created = await createOrganization(user.id, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
