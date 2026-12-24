import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import {
  uploadTenantAsset,
  validateEmployeeDocumentFile,
} from "@/lib/storage/upload.service";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { ValidationError } from "@/lib/utils/errors";
import { recordAuditLog } from "@/modules/auth/services/audit.service";

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("employees.manage");
    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      throw new ValidationError(
        "Please select a valid document (JPEG/PNG/WEBP or PDF)"
      );
    }

    const buffer = Buffer.from(await entry.arrayBuffer());
    const validated = validateEmployeeDocumentFile(buffer, entry.type);
    const uploaded = await uploadTenantAsset(
      context.organizationId,
      "employee-documents",
      validated
    );

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "employee_document.upload",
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
