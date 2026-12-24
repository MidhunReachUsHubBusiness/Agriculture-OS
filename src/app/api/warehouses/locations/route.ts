import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { storageLocationPayloadSchema } from "@/modules/harvest/schemas/harvest.schema";
import {
  createStorageLocation,
  listStorageLocations,
} from "@/modules/warehouses/services/storage-location.service";

export async function GET(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("warehouses.view");
    const warehouseId = request.nextUrl.searchParams.get("warehouseId") ?? undefined;
    const items = await listStorageLocations(context, warehouseId);
    return apiOk(items);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("warehouses.manage");
    const body = await request.json();
    const parsed = storageLocationPayloadSchema.parse(body);
    const created = await createStorageLocation(context, parsed);
    return apiCreated(created);
  } catch (error) {
    return handleApiError(error);
  }
}
