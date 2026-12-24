import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  DELIVERY_TRACKING_STATUSES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_PRIORITIES,
  type DeliveryTrackingStatus,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationPriority,
} from "../constants/notifications.constants";

export interface NotificationDeliveryRecord {
  channel: NotificationChannel;
  provider: string;
  status: DeliveryTrackingStatus;
  externalMessageId?: string | null;
  error?: string | null;
  attemptedAt: Date;
}

export interface NotificationDocument extends TenantDocumentFields {
  recipientUserId: Types.ObjectId;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  message: string;
  actionUrl?: string | null;
  isRead: boolean;
  readAt?: Date | null;
  dedupeKey?: string | null;
  channels: NotificationChannel[];
  deliveryRecords: NotificationDeliveryRecord[];
  metadata?: Record<string, unknown>;
}

const notificationSchema = createTenantSchema<NotificationDocument>(
  {
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: [...NOTIFICATION_CATEGORIES],
      required: true,
      index: true,
    },
    priority: {
      type: String,
      enum: [...NOTIFICATION_PRIORITIES],
      default: "medium",
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 1500 },
    actionUrl: { type: String, trim: true, maxlength: 300, default: null },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    dedupeKey: { type: String, trim: true, maxlength: 180, default: null },
    channels: {
      type: [{ type: String, enum: [...NOTIFICATION_CHANNELS] }],
      default: ["in_app"],
    },
    deliveryRecords: {
      type: [
        {
          _id: false,
          channel: {
            type: String,
            enum: [...NOTIFICATION_CHANNELS],
            required: true,
          },
          provider: { type: String, required: true, trim: true, maxlength: 60 },
          status: {
            type: String,
            enum: [...DELIVERY_TRACKING_STATUSES],
            required: true,
          },
          externalMessageId: { type: String, default: null },
          error: { type: String, default: null },
          attemptedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    indexes: [
      { fields: { organizationId: 1, recipientUserId: 1, isRead: 1, createdAt: -1 } },
      {
        fields: { organizationId: 1, recipientUserId: 1, dedupeKey: 1 },
        options: {
          unique: true,
          partialFilterExpression: {
            deletedAt: null,
            dedupeKey: { $type: "string" },
          },
        },
      },
    ],
  }
);

export const NotificationModel = getOrCreateModel<NotificationDocument>(
  "Notification",
  notificationSchema
);
