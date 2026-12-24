import { NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { forgotPasswordSchema } from "@/modules/auth/schemas/auth.schema";
import { requestPasswordReset } from "@/modules/auth/services/auth.service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.parse(body);

    const origin =
      request.headers.get("origin") ??
      getEnv().NEXT_PUBLIC_APP_URL ??
      "http://localhost:3000";
    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const userAgent = request.headers.get("user-agent") ?? null;

    const result = await requestPasswordReset(parsed.email, origin, {
      ipAddress,
      userAgent,
    });

    return apiOk({
      message:
        "If an active account matches that email, password reset instructions have been issued.",
      ...(result.devResetUrl ? { devResetUrl: result.devResetUrl } : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
