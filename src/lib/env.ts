import { z } from "zod";
import { ConfigurationError } from "@/lib/utils/errors";

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(1).optional()
);

const optionalUrlString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().url().optional()
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("AgriCore ERP"),
  NEXT_PUBLIC_APP_URL: optionalUrlString.default("http://localhost:3000"),

  // MongoDB Atlas / Mongoose
  MONGODB_URI: optionalNonEmptyString.refine(
    (val) =>
      val === undefined ||
      val.startsWith("mongodb://") ||
      val.startsWith("mongodb+srv://"),
    {
      message: "MONGODB_URI must start with mongodb:// or mongodb+srv://",
    }
  ),
  MONGODB_DB_NAME: z.string().min(1).default("agriculture_erp"),

  // Auth.js
  AUTH_SECRET: optionalNonEmptyString,
  AUTH_URL: optionalUrlString,

  // Object Storage (Cloudinary primary)
  STORAGE_PROVIDER: z.enum(["s3", "cloudinary"]).default("cloudinary"),
  S3_BUCKET: optionalNonEmptyString,
  S3_REGION: optionalNonEmptyString,
  S3_ENDPOINT: optionalUrlString,
  S3_ACCESS_KEY_ID: optionalNonEmptyString,
  S3_SECRET_ACCESS_KEY: optionalNonEmptyString,
  CLOUDINARY_CLOUD_NAME: optionalNonEmptyString,
  CLOUDINARY_API_KEY: optionalNonEmptyString,
  CLOUDINARY_API_SECRET: optionalNonEmptyString,

  // Email Integration
  EMAIL_PROVIDER: z.enum(["disabled", "resend", "smtp"]).default("disabled"),
  EMAIL_FROM: optionalNonEmptyString,
  RESEND_API_KEY: optionalNonEmptyString,
  SMTP_HOST: optionalNonEmptyString,
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: optionalNonEmptyString,
  SMTP_PASS: optionalNonEmptyString,

  // WhatsApp Business API Integration
  WHATSAPP_PROVIDER: z.enum(["disabled", "meta_cloud"]).default("disabled"),
  WHATSAPP_PHONE_NUMBER_ID: optionalNonEmptyString,
  WHATSAPP_ACCESS_TOKEN: optionalNonEmptyString,

  // SMS Integration
  SMS_PROVIDER: z.enum(["disabled", "twilio"]).default("disabled"),
  TWILIO_ACCOUNT_SID: optionalNonEmptyString,
  TWILIO_AUTH_TOKEN: optionalNonEmptyString,
  TWILIO_FROM_NUMBER: optionalNonEmptyString,

  // Weather API Integration
  WEATHER_PROVIDER: z.enum(["disabled", "openweather"]).default("disabled"),
  WEATHER_API_KEY: optionalNonEmptyString,
  WEATHER_BASE_URL: optionalUrlString.default("https://api.openweathermap.org/data/2.5"),

  // Persistent Scheduled Job Worker Secret
  CRON_SECRET: optionalNonEmptyString,
});

export type ServerEnv = z.infer<typeof envSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Parses and caches environment variables using Zod.
 * Optional service credentials (such as MONGODB_URI during initial static builds)
 * are allowed to be unset until those services are actively invoked.
 */
export function getEnv(source: NodeJS.ProcessEnv = process.env): ServerEnv {
  if (source === process.env && cachedEnv && source.NODE_ENV !== "test") {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new ConfigurationError(`Invalid environment configuration: ${formatted}`);
  }

  if (source === process.env && source.NODE_ENV !== "test") {
    cachedEnv = parsed.data;
  }

  return parsed.data;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}

export function isDatabaseConfigured(source: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(getEnv(source).MONGODB_URI);
}

export function requireDatabaseEnv(
  source: NodeJS.ProcessEnv = process.env
): { uri: string; dbName: string } {
  const env = getEnv(source);
  if (!env.MONGODB_URI) {
    throw new ConfigurationError(
      "MONGODB_URI is not configured. Add your MongoDB Atlas connection string to .env.local."
    );
  }
  return {
    uri: env.MONGODB_URI,
    dbName: env.MONGODB_DB_NAME,
  };
}

export function isStorageConfigured(source: NodeJS.ProcessEnv = process.env): boolean {
  const env = getEnv(source);
  if (env.STORAGE_PROVIDER === "cloudinary") {
    return Boolean(
      env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
    );
  }
  return Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
}

export function isEmailConfigured(source: NodeJS.ProcessEnv = process.env): boolean {
  const env = getEnv(source);
  if (env.EMAIL_PROVIDER === "resend") {
    return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
  }
  if (env.EMAIL_PROVIDER === "smtp") {
    return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && env.EMAIL_FROM);
  }
  return false;
}

export function isWhatsAppConfigured(source: NodeJS.ProcessEnv = process.env): boolean {
  const env = getEnv(source);
  return (
    env.WHATSAPP_PROVIDER === "meta_cloud" &&
    Boolean(env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN)
  );
}

export function isSmsConfigured(source: NodeJS.ProcessEnv = process.env): boolean {
  const env = getEnv(source);
  return (
    env.SMS_PROVIDER === "twilio" &&
    Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER)
  );
}

export function isWeatherConfigured(source: NodeJS.ProcessEnv = process.env): boolean {
  const env = getEnv(source);
  return env.WEATHER_PROVIDER === "openweather" && Boolean(env.WEATHER_API_KEY);
}
