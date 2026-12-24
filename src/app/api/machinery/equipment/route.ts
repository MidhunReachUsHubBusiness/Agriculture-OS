import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import {
  equipmentListQuerySchema,
  equipmentPayloadSchema,
} from "@/modules/machinery/schemas/machinery.schema";
import {
  createEquipment,
  listEquipment,
} from "@/modules/machinery/services/machinery.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("machinery.view");
    const query = equipmentListQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    const result = await listEquipment(context, query);
    return apiOk(result.items, 200, { pagination: result.meta });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("machinery.manage");
    const body = await request.json();
    const parsed = equipmentPayloadSchema.parse(body);
    const created = await createEquipment(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
