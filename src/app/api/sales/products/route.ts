import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiCreated, apiOk, handleApiError } from "@/lib/utils/api-response";
import { productPayloadSchema } from "@/modules/sales/schemas/sales.schema";
import {
  createProduct,
  listProducts,
} from "@/modules/sales/services/sales.service";

export async function GET() {
  try {
    const context = await requireOrganizationContext("sales.view");
    return apiOk(await listProducts(context));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await requireOrganizationContext("sales.manage");
    const parsed = productPayloadSchema.parse(await request.json());
    return apiCreated(await createProduct(context, parsed));
  } catch (error) {
    return handleApiError(error);
  }
}
