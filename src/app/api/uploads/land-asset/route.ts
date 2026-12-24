import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import {
  uploadTenantAsset,
  validateLandAssetFile,
} from "@/lib/storage/upload.service";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { ValidationError } from "@/lib/utils/errors";
import { recordAuditLog } from "@/modules/auth/services/audit.service";

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.create");
    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      throw new ValidationError("Please select a valid image or PDF file to upload");
    }

    const buffer = Buffer.from(await entry.arrayBuffer());
    const validated = validateLandAssetFile(buffer, entry.type);
    const uploaded = await uploadTenantAsset(
      context.organizationId,
      "land-assets",
      validated
    );

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "land_asset.upload",
      resourceType: "upload",
      resourceId: uploaded.key,
      metadata: {
        provider: uploaded.provider,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
      },
    });

    return apiOk({
      ...uploaded,
      originalFilename: entry.name,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
