import { Types } from "mongoose";
import {
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { NotFoundError } from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { resolveEmailProvider } from "@/modules/integrations/providers/email.provider";
import { resolveSmsProvider } from "@/modules/integrations/providers/sms.provider";
import { resolveWhatsAppProvider } from "@/modules/integrations/providers/whatsapp.provider";
import type {
  NotificationCategory,
  NotificationChannel,
  NotificationPriority,
} from "../constants/notifications.constants";
import {
  NotificationPreferenceModel,
  type NotificationPreferenceDocument,
} from "../models/notification-preference.model";
import {
  NotificationModel,
  type NotificationDeliveryRecord,
  type NotificationDocument,
} from "../models/notification.model";
import type { UpdatePreferencesPayloadInput } from "../schemas/notifications.schema";

export interface NotificationDTO {
  id: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  message: string;
  actionUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  channels: NotificationChannel[];
  deliveryRecords: {
    channel: NotificationChannel;
    provider: string;
    status: string;
    error: string | null;
    attemptedAt: string;
  }[];
  createdAt: string;
}

export interface NotificationPreferencesDTO {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  categoryOverrides: Record<string, boolean>;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

function serializeNotification(doc: NotificationDocument): NotificationDTO {
  return {
    id: String(doc._id),
    category: doc.category,
    priority: doc.priority,
    title: doc.title,
    message: doc.message,
    actionUrl: doc.actionUrl ?? null,
    isRead: doc.isRead,
    readAt: doc.readAt ? doc.readAt.toISOString() : null,
    channels: doc.channels ?? ["in_app"],
    deliveryRecords: (doc.deliveryRecords ?? []).map((r) => ({
      channel: r.channel,
      provider: r.provider,
      status: r.status,
      error: r.error ?? null,
      attemptedAt: r.attemptedAt.toISOString(),
    })),
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function getUserNotificationPreferences(
  organizationId: string,
  userId: string
): Promise<NotificationPreferencesDTO> {
  await connectToDatabase();
  const doc = (await NotificationPreferenceModel.findOne(
    withTenantFilter(organizationId, { userId: new Types.ObjectId(userId) })
  ).lean()) as NotificationPreferenceDocument | null;

  return {
    inAppEnabled: doc?.inAppEnabled ?? true,
    emailEnabled: doc?.emailEnabled ?? false,
    whatsappEnabled: doc?.whatsappEnabled ?? false,
    smsEnabled: doc?.smsEnabled ?? false,
    categoryOverrides: (doc?.categoryOverrides ?? {}) as Record<string, boolean>,
    quietHoursStart: doc?.quietHoursStart ?? null,
    quietHoursEnd: doc?.quietHoursEnd ?? null,
  };
}

export async function updateUserNotificationPreferences(
  context: TenantContext,
  input: UpdatePreferencesPayloadInput
): Promise<NotificationPreferencesDTO> {
  await connectToDatabase();
  await NotificationPreferenceModel.findOneAndUpdate(
    {
      organizationId: new Types.ObjectId(context.organizationId),
      userId: new Types.ObjectId(context.userId),
      deletedAt: null,
    },
    {
      $set: {
        inAppEnabled: input.inAppEnabled,
        emailEnabled: input.emailEnabled,
        whatsappEnabled: input.whatsappEnabled,
        smsEnabled: input.smsEnabled,
        categoryOverrides: input.categoryOverrides,
        quietHoursStart: input.quietHoursStart ?? null,
        quietHoursEnd: input.quietHoursEnd ?? null,
        updatedBy: new Types.ObjectId(context.userId),
      },
      $setOnInsert: {
        organizationId: new Types.ObjectId(context.organizationId),
        userId: new Types.ObjectId(context.userId),
        createdBy: new Types.ObjectId(context.userId),
      },
    },
    { upsert: true, new: true }
  );

  return getUserNotificationPreferences(context.organizationId, context.userId);
}

export async function dispatchNotification(params: {
  organizationId: string;
  recipientUserId: string;
  category: NotificationCategory;
  priority?: NotificationPriority;
  title: string;
  message: string;
  actionUrl?: string | null;
  channels?: NotificationChannel[];
  dedupeKey?: string | null;
  metadata?: Record<string, unknown>;
  actorUserId?: string;
}): Promise<{ created: boolean; notification?: NotificationDTO }> {
  await connectToDatabase();

  if (params.dedupeKey) {
    const existing = await NotificationModel.findOne(
      withTenantFilter(params.organizationId, {
        recipientUserId: new Types.ObjectId(params.recipientUserId),
        dedupeKey: params.dedupeKey,
      })
    ).lean();
    if (existing) {
      return { created: false };
    }
  }

  const prefs = await getUserNotificationPreferences(
    params.organizationId,
    params.recipientUserId
  );
  if (prefs.categoryOverrides[params.category] === false) {
    return { created: false };
  }

  const requestedChannels = new Set<NotificationChannel>(
    params.channels ?? ["in_app"]
  );
  const deliveryRecords: NotificationDeliveryRecord[] = [];
  const now = new Date();

  if (prefs.inAppEnabled && requestedChannels.has("in_app")) {
    deliveryRecords.push({
      channel: "in_app",
      provider: "database",
      status: "sent",
      attemptedAt: now,
    });
  }

  const user = await UserModel.findById(params.recipientUserId)
    .select("email phone")
    .lean();

  if (prefs.emailEnabled && requestedChannels.has("email") && user?.email) {
    const emailRes = await resolveEmailProvider().send({
      to: user.email,
      subject: params.title,
      text: params.message,
    });
    deliveryRecords.push({
      channel: "email",
      provider: emailRes.provider,
      status: emailRes.status,
      externalMessageId: emailRes.externalMessageId ?? null,
      error: emailRes.error ?? null,
      attemptedAt: new Date(),
    });
  }

  const userPhone = (user as { phone?: string | null } | null)?.phone;
  if (prefs.whatsappEnabled && requestedChannels.has("whatsapp") && userPhone) {
    const waRes = await resolveWhatsAppProvider().send({
      toPhone: userPhone,
      body: `${params.title}\n${params.message}`,
    });
    deliveryRecords.push({
      channel: "whatsapp",
      provider: waRes.provider,
      status: waRes.status,
      externalMessageId: waRes.externalMessageId ?? null,
      error: waRes.error ?? null,
      attemptedAt: new Date(),
    });
  }

  if (prefs.smsEnabled && requestedChannels.has("sms") && userPhone) {
    const smsRes = await resolveSmsProvider().send({
      toPhone: userPhone,
      body: `${params.title}: ${params.message}`.slice(0, 160),
    });
    deliveryRecords.push({
      channel: "sms",
      provider: smsRes.provider,
      status: smsRes.status,
      externalMessageId: smsRes.externalMessageId ?? null,
      error: smsRes.error ?? null,
      attemptedAt: new Date(),
    });
  }

  const created = await NotificationModel.create({
    organizationId: new Types.ObjectId(params.organizationId),
    recipientUserId: new Types.ObjectId(params.recipientUserId),
    category: params.category,
    priority: params.priority ?? "medium",
    title: params.title.trim(),
    message: params.message.trim(),
    actionUrl: params.actionUrl || null,
    isRead: false,
    dedupeKey: params.dedupeKey || null,
    channels: Array.from(requestedChannels),
    deliveryRecords,
    metadata: params.metadata ?? {},
    createdBy: params.actorUserId
      ? new Types.ObjectId(params.actorUserId)
      : undefined,
  });

  await recordAuditLog({
    organizationId: params.organizationId,
    actorUserId: params.actorUserId ?? params.recipientUserId,
    action: "notification.dispatch",
    resourceType: "notification",
    resourceId: String(created._id),
    metadata: {
      category: created.category,
      priority: created.priority,
      channels: created.channels,
    },
  });

  return { created: true, notification: serializeNotification(created) };
}

export async function listUserNotifications(
  context: TenantContext,
  options?: { unreadOnly?: boolean; category?: string; limit?: number }
): Promise<{ items: NotificationDTO[]; unreadCount: number }> {
  await connectToDatabase();

  const baseFilter = withTenantFilter(context.organizationId, {
    recipientUserId: new Types.ObjectId(context.userId),
  });
  const listFilter: Record<string, unknown> = { ...baseFilter };
  if (options?.unreadOnly) listFilter.isRead = false;
  if (options?.category) listFilter.category = options.category;

  const [docs, unreadCount] = await Promise.all([
    NotificationModel.find(listFilter)
      .sort({ createdAt: -1 })
      .limit(Math.min(options?.limit ?? 50, 100))
      .lean(),
    NotificationModel.countDocuments({ ...baseFilter, isRead: false }),
  ]);

  return {
    items: (docs as NotificationDocument[]).map(serializeNotification),
    unreadCount,
  };
}

export async function markNotificationRead(
  context: TenantContext,
  notificationId: string
): Promise<NotificationDTO> {
  await connectToDatabase();
  const doc = await NotificationModel.findOne({
    _id: new Types.ObjectId(notificationId),
    deletedAt: null,
  });
  if (!doc) throw new NotFoundError("Notification not found");
  assertRecordBelongsToTenant(doc.organizationId, context.organizationId);

  if (String(doc.recipientUserId) !== context.userId) {
    throw new NotFoundError("Notification not found");
  }

  doc.isRead = true;
  doc.readAt = new Date();
  await doc.save();

  return serializeNotification(doc);
}

export async function markAllNotificationsRead(
  context: TenantContext
): Promise<{ updatedCount: number }> {
  await connectToDatabase();
  const res = await NotificationModel.updateMany(
    withTenantFilter(context.organizationId, {
      recipientUserId: new Types.ObjectId(context.userId),
      isRead: false,
    }),
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { updatedCount: res.modifiedCount ?? 0 };
}
