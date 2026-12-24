import "server-only";
import { APP_CONFIG } from "@/constants/app";
import { checkDatabaseHealth, type DatabaseHealthStatus } from "@/lib/db";
import { isStorageConfigured } from "@/lib/env";

export interface SystemHealthReport {
  status: "ok" | "degraded";
  application: {
    name: string;
    version: string;
    phase: string;
    environment: string;
  };
  database: DatabaseHealthStatus;
  storage: {
    configured: boolean;
  };
  timestamp: string;
}

/**
 * Evaluates platform runtime readiness without exposing secrets or credentials.
 */
export async function getSystemHealth(): Promise<SystemHealthReport> {
  const database = await checkDatabaseHealth();
  const storageConfigured = isStorageConfigured();

  const status: "ok" | "degraded" =
    database.configured && !database.connected ? "degraded" : "ok";

  return {
    status,
    application: {
      name: APP_CONFIG.name,
      version: APP_CONFIG.version,
      phase: APP_CONFIG.phase,
      environment: process.env.NODE_ENV ?? "development",
    },
    database,
    storage: {
      configured: storageConfigured,
    },
    timestamp: new Date().toISOString(),
  };
}
