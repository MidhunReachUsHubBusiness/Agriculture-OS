import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { rolePayloadSchema } from "@/modules/organizations/schemas/organization.schema";
import {
  createOrganizationRole,
  listOrganizationRoles,
} from "@/modules/organizations/services/role.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("roles.view");
    const roles = await listOrganizationRoles(context);
    return apiOk(roles);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("roles.manage");
    const body = await request.json();
    const parsed = rolePayloadSchema.parse(body);
    const created = await createOrganizationRole(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
