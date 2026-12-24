import { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { updateProfileSchema } from "@/modules/auth/schemas/auth.schema";
import {
  getUserProfile,
  updateUserProfile,
} from "@/modules/auth/services/auth.service";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const profile = await getUserProfile(user.id);
    return apiOk(profile);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);
    const updated = await updateUserProfile(user.id, parsed);
    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
