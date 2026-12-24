import {
  getEnv,
  isEmailConfigured,
  isSmsConfigured,
  isStorageConfigured,
  isWeatherConfigured,
  isWhatsAppConfigured,
} from "@/lib/env";
import type { IntegrationType } from "@/modules/notifications/constants/notifications.constants";

export interface IntegrationEnvStatus {
  integrationType: IntegrationType;
  activeProvider: string;
  envConfigured: boolean;
  requiredEnvKeys: string[];
}

export function getAllIntegrationEnvStatuses(): IntegrationEnvStatus[] {
  const env = getEnv();
  return [
    {
      integrationType: "email",
      activeProvider: env.EMAIL_PROVIDER,
      envConfigured: isEmailConfigured(),
      requiredEnvKeys:
        env.EMAIL_PROVIDER === "smtp"
          ? ["EMAIL_PROVIDER", "EMAIL_FROM", "SMTP_HOST", "SMTP_USER", "SMTP_PASS"]
          : ["EMAIL_PROVIDER", "EMAIL_FROM", "RESEND_API_KEY"],
    },
    {
      integrationType: "whatsapp",
      activeProvider: env.WHATSAPP_PROVIDER,
      envConfigured: isWhatsAppConfigured(),
      requiredEnvKeys: [
        "WHATSAPP_PROVIDER",
        "WHATSAPP_PHONE_NUMBER_ID",
        "WHATSAPP_ACCESS_TOKEN",
      ],
    },
    {
      integrationType: "sms",
      activeProvider: env.SMS_PROVIDER,
      envConfigured: isSmsConfigured(),
      requiredEnvKeys: [
        "SMS_PROVIDER",
        "TWILIO_ACCOUNT_SID",
        "TWILIO_AUTH_TOKEN",
        "TWILIO_FROM_NUMBER",
      ],
    },
    {
      integrationType: "weather",
      activeProvider: env.WEATHER_PROVIDER,
      envConfigured: isWeatherConfigured(),
      requiredEnvKeys: ["WEATHER_PROVIDER", "WEATHER_API_KEY"],
    },
    {
      integrationType: "storage",
      activeProvider: env.STORAGE_PROVIDER,
      envConfigured: isStorageConfigured(),
      requiredEnvKeys:
        env.STORAGE_PROVIDER === "cloudinary"
          ? [
              "STORAGE_PROVIDER",
              "CLOUDINARY_CLOUD_NAME",
              "CLOUDINARY_API_KEY",
              "CLOUDINARY_API_SECRET",
            ]
          : [
              "STORAGE_PROVIDER",
              "S3_BUCKET",
              "S3_ACCESS_KEY_ID",
              "S3_SECRET_ACCESS_KEY",
            ],
    },
  ];
}
