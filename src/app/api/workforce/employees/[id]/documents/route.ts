import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { employeeDocumentPayloadSchema } from "@/modules/workforce/schemas/workforce.schema";
import {
  addEmployeeDocument,
  removeEmployeeDocument,
} from "@/modules/workforce/services/workforce.service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("employees.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = employeeDocumentPayloadSchema.parse(body);
    const updated = await addEmployeeDocument(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiCreated(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("employees.manage");
    const { id } = await params;
    const documentId = objectIdSchema.parse(
      request.nextUrl.searchParams.get("documentId")
    );
    const updated = await removeEmployeeDocument(
      context,
      objectIdSchema.parse(id),
      documentId
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
