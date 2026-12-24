import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { updateOrganizationSchema } from "@/modules/organizations/schemas/organization.schema";
import {
  getActiveOrganizationDetails,
  updateActiveOrganization,
} from "@/modules/organizations/services/organization.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("organization.view");
    const org = await getActiveOrganizationDetails(context);
    return apiOk(org);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("organization.manage");
    const body = await request.json();
    const parsed = updateOrganizationSchema.parse(body);
    const updated = await updateActiveOrganization(context, parsed);
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
