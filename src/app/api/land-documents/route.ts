import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  landDocumentListQuerySchema,
  landDocumentPayloadSchema,
} from "@/modules/farms/schemas/farm.schema";
import {
  createLandDocument,
  listLandDocuments,
} from "@/modules/farms/services/land-document.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.view");
    const query = landDocumentListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listLandDocuments(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("farms.create");
    const body = await request.json();
    const parsed = landDocumentPayloadSchema.parse(body);
    const created = await createLandDocument(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
