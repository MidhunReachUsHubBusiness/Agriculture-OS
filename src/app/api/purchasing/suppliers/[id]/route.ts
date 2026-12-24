import { NextRequest } from "next/server";
import { requireOrganizationContext } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { objectIdSchema } from "@/lib/validations/common";
import { supplierPayloadSchema } from "@/modules/purchasing/schemas/purchasing.schema";
import {
  deleteSupplier,
  getSupplierById,
  updateSupplier,
} from "@/modules/purchasing/services/purchasing.service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.view");
    const { id } = await params;
    const sup = await getSupplierById(context, objectIdSchema.parse(id));
    return apiOk(sup);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.manage");
    const { id } = await params;
    const body = await request.json();
    const parsed = supplierPayloadSchema.parse(body);
    const updated = await updateSupplier(
      context,
      objectIdSchema.parse(id),
      parsed
    );
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const context = await requireOrganizationContext("purchasing.manage");
    const { id } = await params;
    await deleteSupplier(context, objectIdSchema.parse(id));
    return apiOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
