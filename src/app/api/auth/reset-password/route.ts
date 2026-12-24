import { NextRequest } from "next/server";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { resetPasswordSchema } from "@/modules/auth/schemas/auth.schema";
import { resetPasswordWithToken } from "@/modules/auth/services/auth.service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.parse(body);

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const userAgent = request.headers.get("user-agent") ?? null;

    await resetPasswordWithToken(parsed.token, parsed.password, {
      ipAddress,
      userAgent,
    });

    return apiOk({
      message: "Your password has been updated. You can now sign in.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
