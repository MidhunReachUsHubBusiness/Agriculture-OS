import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { getSystemHealth } from "@/services/health.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const report = await getSystemHealth();
    const statusCode = report.status === "ok" ? 200 : 503;
    return apiOk(report, statusCode);
  } catch (error) {
    return handleApiError(error);
  }
}
