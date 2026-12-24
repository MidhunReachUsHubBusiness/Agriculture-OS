import { Schema } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  INTEGRATION_TYPES,
  type IntegrationType,
} from "@/modules/notifications/constants/notifications.constants";

/**
 * Stores ONLY non-secret per-organization integration configuration (e.g., default
 * sender display name, weather location/city, enabled toggle). API keys and tokens
 * MUST live strictly in environment variables (.env.local / secret manager).
 */
export interface IntegrationConfigDocument extends TenantDocumentFields {
  integrationType: IntegrationType;
  providerKey: string;
  displayName: string;
  isEnabled: boolean;
  config: Record<string, unknown>;
  lastTestedAt?: Date | null;
  lastTestStatus?: "ok" | "error" | "not_configured" | null;
  lastTestMessage?: string | null;
}

const integrationConfigSchema = createTenantSchema<IntegrationConfigDocument>(
  {
    integrationType: {
      type: String,
      enum: [...INTEGRATION_TYPES],
      required: true,
    },
    providerKey: { type: String, required: true, trim: true, maxlength: 60 },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    isEnabled: { type: Boolean, default: false },
    config: { type: Schema.Types.Mixed, default: {} },
    lastTestedAt: { type: Date, default: null },
    lastTestStatus: {
      type: String,
      enum: ["ok", "error", "not_configured", null],
      default: null,
    },
    lastTestMessage: { type: String, trim: true, maxlength: 400, default: null },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, integrationType: 1 },
        options: { unique: true, partialFilterExpression: { deletedAt: null } },
      },
    ],
  }
);

export const IntegrationConfigModel =
  getOrCreateModel<IntegrationConfigDocument>(
    "IntegrationConfig",
    integrationConfigSchema
  );
