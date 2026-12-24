import { Types } from "mongoose";
import {
  assertPermission,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import type { IntegrationType } from "@/modules/notifications/constants/notifications.constants";
import type { UpsertIntegrationPayloadInput } from "@/modules/notifications/schemas/notifications.schema";
import {
  IntegrationConfigModel,
  type IntegrationConfigDocument,
} from "../models/integration-config.model";
import { getAllIntegrationEnvStatuses } from "../providers";
import {
  resolveWeatherProvider,
  type WeatherSnapshot,
} from "../providers/weather.provider";

export interface IntegrationStatusDTO {
  integrationType: IntegrationType;
  activeProvider: string;
  envConfigured: boolean;
  requiredEnvKeys: string[];
  isEnabled: boolean;
  displayName: string;
  config: Record<string, unknown>;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastTestMessage: string | null;
}

const DEFAULT_NAMES: Record<IntegrationType, string> = {
  email: "Email Notifications",
  whatsapp: "WhatsApp Business API",
  sms: "SMS Alerts Provider",
  weather: "Weather Forecast API",
  storage: "Cloud Object Storage",
};

export async function listIntegrationsForOrg(
  context: TenantContext
): Promise<IntegrationStatusDTO[]> {
  assertPermission(context.permissions, "organization.view");
  await connectToDatabase();

  const envStatuses = getAllIntegrationEnvStatuses();
  const savedDocs = (await IntegrationConfigModel.find(
    withTenantFilter(context.organizationId)
  ).lean()) as IntegrationConfigDocument[];
  const savedMap = new Map(savedDocs.map((d) => [d.integrationType, d]));

  return envStatuses.map((env) => {
    const saved = savedMap.get(env.integrationType);
    return {
      integrationType: env.integrationType,
      activeProvider: env.activeProvider,
      envConfigured: env.envConfigured,
      requiredEnvKeys: env.requiredEnvKeys,
      isEnabled: saved?.isEnabled ?? false,
      displayName: saved?.displayName ?? DEFAULT_NAMES[env.integrationType],
      config: (saved?.config ?? {}) as Record<string, unknown>,
      lastTestedAt: saved?.lastTestedAt
        ? saved.lastTestedAt.toISOString()
        : null,
      lastTestStatus: saved?.lastTestStatus ?? null,
      lastTestMessage: saved?.lastTestMessage ?? null,
    };
  });
}

export async function upsertIntegrationConfig(
  context: TenantContext,
  input: UpsertIntegrationPayloadInput
): Promise<IntegrationStatusDTO> {
  assertPermission(context.permissions, "organization.manage");
  await connectToDatabase();

  // Strip any accidentally submitted secret fields so credentials remain env-only
  const sanitizedConfig: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input.config ?? {})) {
    if (/secret|token|password|api.?key/i.test(key)) continue;
    sanitizedConfig[key] = val;
  }

  await IntegrationConfigModel.findOneAndUpdate(
    {
      organizationId: new Types.ObjectId(context.organizationId),
      integrationType: input.integrationType,
      deletedAt: null,
    },
    {
      $set: {
        providerKey: input.providerKey,
        displayName: input.displayName,
        isEnabled: input.isEnabled,
        config: sanitizedConfig,
        updatedBy: new Types.ObjectId(context.userId),
      },
      $setOnInsert: {
        organizationId: new Types.ObjectId(context.organizationId),
        integrationType: input.integrationType,
        createdBy: new Types.ObjectId(context.userId),
      },
    },
    { upsert: true, new: true }
  );

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "integration.update",
    resourceType: "integration",
    resourceId: input.integrationType,
    metadata: { providerKey: input.providerKey, isEnabled: input.isEnabled },
  });

  const all = await listIntegrationsForOrg(context);
  return all.find((i) => i.integrationType === input.integrationType)!;
}

export async function fetchOrgWeatherSnapshot(
  context: TenantContext,
  overrideLocation?: string
): Promise<WeatherSnapshot> {
  assertPermission(context.permissions, "farms.view");
  await connectToDatabase();

  const saved = (await IntegrationConfigModel.findOne(
    withTenantFilter(context.organizationId, {
      integrationType: "weather" as const,
    })
  ).lean()) as IntegrationConfigDocument | null;

  const location =
    overrideLocation?.trim() ||
    (typeof saved?.config?.defaultLocation === "string"
      ? saved.config.defaultLocation
      : "Fresno,US");

  const snapshot = await resolveWeatherProvider().fetchCurrent(location);
  return snapshot;
}
