import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { productGradePayloadSchema } from "@/modules/harvest/schemas/harvest.schema";
import {
  createProductGrade,
  listProductGrades,
} from "@/modules/harvest/services/harvest.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("harvest.view");
    const grades = await listProductGrades(context);
    return apiOk(grades);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("harvest.manage");
    const body = await request.json();
    const parsed = productGradePayloadSchema.parse(body);
    const created = await createProductGrade(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
