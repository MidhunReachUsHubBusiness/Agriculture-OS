import { NextRequest } from "next/server";
import { apiCreated, handleApiError } from "@/lib/utils/api-response";
import { registerSchema } from "@/modules/auth/schemas/auth.schema";
import { registerUser } from "@/modules/auth/services/auth.service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const userAgent = request.headers.get("user-agent") ?? null;

    const user = await registerUser(parsed, { ipAddress, userAgent });
    return apiCreated(user);
  } catch (error) {
    return handleApiError(error);
  }
}
