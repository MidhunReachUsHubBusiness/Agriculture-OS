export const NOTIFICATION_CATEGORIES = [
  "task_assignment",
  "task_deadline",
  "task_completion",
  "low_inventory",
  "expiring_inventory",
  "purchase_approval",
  "harvest_reminder",
  "irrigation_reminder",
  "payment_reminder",
  "system_alert",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_PRIORITIES = [
  "low",
  "medium",
  "high",
  "critical",
] as const;

export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number];

export const NOTIFICATION_CHANNELS = [
  "in_app",
  "email",
  "whatsapp",
  "sms",
] as const;

export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const DELIVERY_TRACKING_STATUSES = [
  "pending",
  "sent",
  "skipped",
  "failed",
] as const;

export type DeliveryTrackingStatus =
  (typeof DELIVERY_TRACKING_STATUSES)[number];

export const INTEGRATION_TYPES = [
  "email",
  "whatsapp",
  "sms",
  "weather",
  "storage",
] as const;

export type IntegrationType = (typeof INTEGRATION_TYPES)[number];

export const BACKGROUND_JOB_TYPES = [
  "scheduled_reminders",
  "expiry_alerts",
  "low_stock_alerts",
  "payment_reminders",
  "periodic_report",
  "notification_dispatch",
] as const;

export type BackgroundJobType = (typeof BACKGROUND_JOB_TYPES)[number];

export const BACKGROUND_JOB_STATUSES = [
  "queued",
  "running",
  "completed",
  "failed",
  "cancelled",
] as const;

export type BackgroundJobStatus = (typeof BACKGROUND_JOB_STATUSES)[number];

export function formatNotificationLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
