import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import {
  uploadOrganizationLogo,
  validateOrganizationLogoFile,
} from "@/lib/storage/upload.service";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { ValidationError } from "@/lib/utils/errors";
import { recordAuditLog } from "@/modules/auth/services/audit.service";

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("organization.manage");
    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      throw new ValidationError("Please select a valid image file to upload");
    }

    const arrayBuffer = await entry.arrayBuffer();
    const validated = validateOrganizationLogoFile(
      Buffer.from(arrayBuffer),
      entry.type
    );
    const uploaded = await uploadOrganizationLogo(
      context.organizationId,
      validated
    );

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "organization.logo_upload",
      resourceType: "upload",
      resourceId: uploaded.key,
      metadata: { provider: uploaded.provider, size: validated.size },
    });

    return apiOk(uploaded);
  } catch (error) {
    return handleApiError(error);
  }
}
