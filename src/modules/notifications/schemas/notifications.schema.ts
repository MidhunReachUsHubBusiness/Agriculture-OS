import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
} from "@/lib/validations/common";
import {
  BACKGROUND_JOB_TYPES,
  INTEGRATION_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_PRIORITIES,
} from "../constants/notifications.constants";

export const createNotificationPayloadSchema = z.object({
  recipientUserId: objectIdSchema.optional(),
  category: z.enum(NOTIFICATION_CATEGORIES),
  priority: z.enum(NOTIFICATION_PRIORITIES).default("medium"),
  title: nonEmptyStringSchema("Title", 180),
  message: nonEmptyStringSchema("Message", 1500),
  actionUrl: z.string().trim().max(300).optional().nullable(),
  channels: z.array(z.enum(NOTIFICATION_CHANNELS)).default(["in_app"]),
  dedupeKey: z.string().trim().max(180).optional().nullable(),
});

export const updatePreferencesPayloadSchema = z.object({
  inAppEnabled: z.boolean().default(true),
  emailEnabled: z.boolean().default(false),
  whatsappEnabled: z.boolean().default(false),
  smsEnabled: z.boolean().default(false),
  categoryOverrides: z.record(z.string(), z.boolean()).default({}),
  quietHoursStart: z.string().trim().max(10).optional().nullable(),
  quietHoursEnd: z.string().trim().max(10).optional().nullable(),
});

export const upsertIntegrationPayloadSchema = z.object({
  integrationType: z.enum(INTEGRATION_TYPES),
  providerKey: nonEmptyStringSchema("Provider key", 60),
  displayName: nonEmptyStringSchema("Display name", 120),
  isEnabled: z.boolean().default(false),
  config: z.record(z.string(), z.unknown()).default({}),
});

export const enqueueJobPayloadSchema = z.object({
  jobType: z.enum(BACKGROUND_JOB_TYPES),
  scheduledFor: z.coerce.date().optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  dedupeKey: z.string().trim().max(180).optional().nullable(),
});

export type CreateNotificationPayloadInput = z.infer<
  typeof createNotificationPayloadSchema
>;
export type UpdatePreferencesPayloadInput = z.infer<
  typeof updatePreferencesPayloadSchema
>;
export type UpsertIntegrationPayloadInput = z.infer<
  typeof upsertIntegrationPayloadSchema
>;
export type EnqueueJobPayloadInput = z.infer<typeof enqueueJobPayloadSchema>;
