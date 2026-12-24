import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  employeeListQuerySchema,
  employeePayloadSchema,
} from "@/modules/workforce/schemas/workforce.schema";
import {
  createEmployee,
  listEmployees,
} from "@/modules/workforce/services/workforce.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("employees.view");
    const query = employeeListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listEmployees(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("employees.manage");
    const body = await request.json();
    const parsed = employeePayloadSchema.parse(body);
    const created = await createEmployee(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
