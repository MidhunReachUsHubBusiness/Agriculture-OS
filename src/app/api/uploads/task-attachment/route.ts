import { NextRequest } from "next/server";
import { assertAnyPermission } from "@/lib/auth/permissions";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import {
  uploadTenantAsset,
  validateTaskAttachmentFile,
} from "@/lib/storage/upload.service";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { ValidationError } from "@/lib/utils/errors";
import { recordAuditLog } from "@/modules/auth/services/audit.service";

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext();
    assertAnyPermission(context.permissions, ["tasks.update", "tasks.create"]);

    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      throw new ValidationError(
        "Please select a valid photo (JPEG/PNG/WEBP) or PDF supporting document"
      );
    }

    const buffer = Buffer.from(await entry.arrayBuffer());
    const validated = validateTaskAttachmentFile(buffer, entry.type);
    const uploaded = await uploadTenantAsset(
      context.organizationId,
      "task-attachments",
      validated
    );

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "task_attachment.upload",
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
