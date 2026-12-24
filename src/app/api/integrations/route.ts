import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { upsertIntegrationPayloadSchema } from "@/modules/notifications/schemas/notifications.schema";
import {
  listIntegrationsForOrg,
  upsertIntegrationConfig,
} from "@/modules/integrations/services/integration.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("organization.view");
    return apiOk(await listIntegrationsForOrg(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("organization.manage");
    const parsed = upsertIntegrationPayloadSchema.parse(await request.json());
    return apiOk(await upsertIntegrationConfig(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
