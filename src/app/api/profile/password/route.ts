import { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/server-session";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { changePasswordSchema } from "@/modules/auth/schemas/auth.schema";
import { changeUserPassword } from "@/modules/auth/services/auth.service";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);
    await changeUserPassword(
      user.id,
      parsed.currentPassword,
      parsed.newPassword
    );
    return apiOk({ message: "Password updated successfully" });
  } catch (error) {
    return handleApiError(error);
  }
}
